#!/usr/bin/env python3
"""Turns two open fonts into the pixel typefaces "classic" and "round" (needs Pillow).

usage: tools/make-typefaces.py <Inter-ExtraBold.otf> <Inter-Black.otf> <Nunito[wght].ttf>
Fonts: Inter and Nunito, both SIL Open Font License 1.1.

File format, little endian: per glyph u16 offset (in rectangles), u16 count, u8 width, u8 unused;
then all rectangles as u8 x, y, w, h. The glyph order must match GROUPS and WORDS in typeface.js.
"""
import struct
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

# name: (width, height) of a digit, as in config.js
CLOCK, COMPACT, DATE, TEMPERATURE, LABEL = (56, 80), (30, 53), (24, 42), (16, 27), (11, 17)
WORDS = ["SO", "MO", "DI", "MI", "DO", "FR", "SA", "SU", "TU", "WE", "TH"]
WORD_LENGTH, WORD_THICKNESS = 42, 24
OVERSAMPLE = 8
BOLDER = {DATE: 10, TEMPERATURE: 14}


def draw(text, font, extra=0):
    """extra: thickens the strokes beyond the heaviest weight of the font."""
    left, top, right, bottom = font.getbbox(text, stroke_width=extra)
    image = Image.new("L", (right - left, bottom - top), 0)
    ImageDraw.Draw(image).text((-left, -top), text, fill=255, font=font, stroke_width=extra)
    return image.crop(image.getbbox())     # without side bearings, so that digits can end flush


def fit(image, width, height):
    return image.resize((width, height), Image.BOX).point(lambda v: 255 if v >= 128 else 0)


def digits(font, size, extra=0):
    """Every digit gets the full height; its width follows the font, up to the given width."""
    images = [draw(str(n), font, extra) for n in range(10)]
    widest = max(image.width / image.height for image in images)
    limit = size[0] / size[1]
    squeeze = limit / widest
    return [fit(image, max(3, min(size[0], round(image.width / image.height * squeeze * size[1]))), size[1])
            for image in images]


def word(text, font):
    """The two letters are stretched together to the exact length, then turned to read upwards."""
    gap = 3
    letters = [draw(ch, font) for ch in text]
    natural = sum(image.width for image in letters)
    result = Image.new("L", (WORD_LENGTH, WORD_THICKNESS), 0)
    first = round((WORD_LENGTH - gap) * letters[0].width / natural)
    if "I" in text:     # a stretched I would turn into a block
        narrow = 6
        first = narrow if text[0] == "I" else WORD_LENGTH - gap - narrow
    result.paste(fit(letters[0], first, WORD_THICKNESS), (0, 0))
    result.paste(fit(letters[1], WORD_LENGTH - gap - first, WORD_THICKNESS), (first + gap, 0))
    return result.transpose(Image.ROTATE_90)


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


def write(path, hours, minutes, date, small):
    glyphs = []
    for font, size in ((hours, CLOCK), (minutes, CLOCK), (hours, COMPACT), (minutes, COMPACT),
                       (date, DATE), (small, TEMPERATURE), (small, LABEL)):
        glyphs += digits(font, size, BOLDER.get(size, 0))
    glyphs += [word(text, small) for text in WORDS]

    index, data, known = b"", b"", {}
    for image in glyphs:
        rects = b"".join(struct.pack("4B", *r) for r in rectangles(image))
        if rects not in known:
            known[rects] = len(data) // 4
            data += rects
        index += struct.pack("<HHBB", known[rects], len(rects) // 4, image.width, 0)
    path.write_bytes(index + data)
    print(path.name, len(index + data), "bytes, largest glyph", max(len(rectangles(g)) for g in glyphs), "rectangles")


def main():
    inter, inter_black, nunito = sys.argv[1:4]
    size = 80 * OVERSAMPLE

    def round_font(weight):
        font = ImageFont.truetype(nunito, size)
        font.set_variation_by_axes([weight])
        return font

    assets = Path(__file__).resolve().parent.parent / "src/embeddedjs/assets"
    bold = ImageFont.truetype(inter, size)
    black = ImageFont.truetype(inter_black, size)
    write(assets / "classic.bin", bold, bold, black, black)
    write(assets / "round.bin", round_font(500), round_font(1000), round_font(1000), round_font(1000))


main()
