#!/usr/bin/env python3
"""Turns two open fonts into the pixel typefaces "classic" and "round" (needs Pillow).

usage: tools/make-typefaces.py <Archivo[wdth,wght].ttf> <Nunito[wght].ttf>
Fonts: Archivo and Nunito, both SIL Open Font License 1.1.

File format, little endian: per glyph u16 offset (in rectangles), u16 count, u8 width, u8 height;
then all rectangles as u8 x, y, w, h. The glyph order must match that in typeface.js.
"""
import struct
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

# name: (width, height) of a digit, as in config.js
CLOCK, COMPACT, DATE, TEMPERATURE, LABEL = (56, 80), (30, 53), (24, 42), (16, 27), (11, 17)
USUAL, WIDE, NARROW = "ABCDEFGHIJKLMNOPQRSTUVWXZŚÅÖ", "DGMQTV", "EOT"
WORD_THICKNESS = 24
OVERSAMPLE = 8
BOLDER = {DATE: 10, TEMPERATURE: 14}


class Fixed:
    """A font in one weight. Digits that do not fit are stretched."""
    bolder = BOLDER

    def __init__(self, path, weight):
        self.font = load(path, weight)

    def digits(self, ratio, extra):
        return [draw(str(n), self.font, extra) for n in range(10)]


class Adjustable:
    """A font with a width axis. Takes every digit in the width that fits, so nothing is stretched."""
    bolder = {}         # its narrow digits would clog up

    def __init__(self, path, weight):
        self.path, self.weight = path, weight
        self.font = load(path, weight, 100)

    def digits(self, ratio, extra):
        found = [self.search(str(n), ratio) for n in range(10)]
        usual = median(width for n, (_, width) in enumerate(found) if n != 1)
        images = [image for image, _ in found]
        images[1] = draw("1", load(self.path, self.weight, usual))
        return images

    def search(self, digit, ratio):
        low, high = 62, 125     # the range of the axis
        for _ in range(8):
            width = (low + high) / 2
            image = draw(digit, load(self.path, self.weight, width))
            if image.width / image.height < ratio:
                low = width
            else:
                high = width
        return image, width


def load(path, *axes):
    font = ImageFont.truetype(path, 80 * OVERSAMPLE)
    font.set_variation_by_axes(list(axes))
    return font


def median(values):
    values = sorted(values)
    return values[len(values) // 2]


def draw(text, font, extra=0):
    """extra: thickens the strokes beyond the heaviest weight of the font."""
    left, top, right, bottom = font.getbbox(text, stroke_width=extra)
    image = Image.new("L", (right - left, bottom - top), 0)
    ImageDraw.Draw(image).text((-left, -top), text, fill=255, font=font, stroke_width=extra)
    return image.crop(image.getbbox())     # without side bearings, so that digits can end flush


def fit(image, width, height):
    return image.resize((width, height), Image.BOX).point(lambda v: 255 if v >= 128 else 0)


def digits(font, size):
    """All digits get the full height and the full width. Only the 1 stays narrower, as the font has it."""
    ratio = size[0] / size[1]
    images = font.digits(ratio, font.bolder.get(size, 0))
    usual = median(image.width / image.height for n, image in enumerate(images) if n != 1)
    one = min(size[0], round(images[1].width / images[1].height * ratio / usual * size[1]))
    return [fit(image, one if n == 1 else size[0], size[1]) for n, image in enumerate(images)]


ACCENT = 7          # room above the letter, drawn by hand because the accents of the fonts clog up
ACCENTED = {
    "Ś": ("S", ["...######", "..######.", ".######..", "#####....", "####....."]),
    "Å": ("A", ["..#####..", ".#######.", ".##...##.", ".##...##.", ".##...##.", ".#######."]),
    "Ö": ("O", [".####...####."] * 5),
}


def letter(ch, font, width):
    """Turned to read upwards. An accent stays within the height of the other letters."""
    base, accent = ACCENTED.get(ch, (ch, []))
    top = ACCENT if accent else 0
    image = Image.new("L", (width, WORD_THICKNESS), 0)
    image.paste(fit(draw(base, font.font), width, WORD_THICKNESS - top), (0, top))
    for y, line in enumerate(accent):
        for x, pixel in enumerate(line):
            if pixel == "#":
                image.putpixel(((width - len(line)) // 2 + x, y), 255)
    return image.transpose(Image.ROTATE_90)


def letters(font):
    special = {"I": 6, "M": 20, "W": 23}
    return ([letter(ch, font, special.get(ch, 19)) for ch in USUAL]
            + [letter(ch, font, 33) for ch in WIDE] + [letter(ch, font, 16) for ch in NARROW])


def rectangles(image):
    """Runs of pixels, merged with the row above where they match."""
    open_runs, done = {}, []
    for y in range(image.height + 1):
        runs, start = set(), None
        for x in range(image.width + 1):
            on = y < image.height and x < image.width and image.getpixel((x, y))
            if on and start is None:
                start = x
            elif not on and start is not None:
                runs.add((start, x - start))
                start = None
        for run in [run for run in open_runs if run not in runs]:
            top = open_runs.pop(run)
            done.append((run[0], top, run[1], y - top))
        for run in runs:
            open_runs.setdefault(run, y)
    return sorted(done, key=lambda r: (r[1], r[0]))


def write(path, clock, small):
    glyphs = []
    for font, size in ((clock, CLOCK), (clock, COMPACT), (small, DATE), (small, TEMPERATURE), (small, LABEL)):
        glyphs += digits(font, size)
    glyphs += letters(small)

    index, data, known = b"", b"", {}
    for image in glyphs:
        rects = b"".join(struct.pack("4B", *r) for r in rectangles(image))
        if rects not in known:
            known[rects] = len(data) // 4
            data += rects
        index += struct.pack("<HHBB", known[rects], len(rects) // 4, image.width, image.height)
    path.write_bytes(index + data)
    print(path.name, len(index + data), "bytes, largest glyph", max(len(rectangles(g)) for g in glyphs), "rectangles")


def main():
    archivo, nunito = sys.argv[1:3]
    assets = Path(__file__).resolve().parent.parent / "src/embeddedjs/assets"
    write(assets / "classic.bin", Adjustable(archivo, 800), Adjustable(archivo, 900))
    write(assets / "round.bin", Fixed(nunito, 850), Fixed(nunito, 900))


main()
