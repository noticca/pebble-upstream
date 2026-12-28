#!/usr/bin/env python3
"""Draws Upstream's own weather icons in two sizes and the mushroom, and writes them as colored rectangles (needs Pillow).

usage: tools/make-weather-icons.py [preview.png]

File format, little endian: per icon u16 offset (in rectangles), u16 count, u8 width, u8 height;
then all rectangles, 4 bytes each: x, y, w | (color & 3) << 6, h | (color >> 2) << 6. They are painted over
each other in order, which takes far fewer rectangles than cutting them out.
Order: ORDER in the large size, then in the small size, then the mushroom.

The whole Alloy app must stay below 64 kB, beyond that the watch hangs at launch.
"""
import math
import struct
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ORDER = "spcrRnNm?LM"        # condition letters as in src/pkjs/index.js, L = clear night, M = cloudy night
HALO, OUTLINE, WEATHER, CLOUD, GRAY, STORM, WATER, MOON, WARNING, STEM = range(10)
MARGIN = 4                   # outline and halo, 2 pixels each
OVER = 8

# K outline, R cap, W dots, S stem
MUSHROOM = """
....KKKKKKK....
..KKRRRRRRRKK..
.KRWWWRRRRRRRK.
.KRWWWRRRRWWRK.
KRRWWWRRRWWWWRK
KRRRRRRRRWWWWRK
KWWRRRWWRRWWRRK
KWWRRRWWRRRRRRK
.KKKKKKKKKKKKK.
....KSSSSSK....
....KSSSSSK....
...KSSSSSSSK...
...KKKKKKKKK...
""".split()


class Icon:
    def __init__(self, width, height):
        self.size = (width + 2 * MARGIN, height + 2 * MARGIN)
        self.layers = []
        self.shape = Image.new("L", self.size, 0)

    def part(self, color, draw, outline=True, cut=None):
        """draw(d, p) paints the part at OVER times the size, p converts coordinates."""
        def paint(function):
            big = Image.new("L", [n * OVER for n in self.size], 0)
            function(ImageDraw.Draw(big), lambda *v: tuple((n + MARGIN) * OVER for n in v))
            return big
        big = paint(draw)
        if cut:
            big = ImageChops.subtract(big, paint(cut))
        mask = big.resize(self.size, Image.BOX).point(lambda v: 255 if v >= 128 else 0)
        edge = grow(mask, 2) if outline else mask
        # a gap in the halo color keeps parts apart
        self.layers.append((HALO, grow(edge, 1 if outline else 2)))
        if outline:
            self.layers.append((OUTLINE, edge))
        self.layers.append((color, mask))
        self.shape = ImageChops.lighter(self.shape, edge)

    def rectangles(self):
        # Merge neighboring layers of one color, for example three drops
        layers = [(HALO, grow(self.shape, 2))]
        for color, mask in self.layers:
            if layers[-1][0] == color:
                layers[-1] = (color, ImageChops.lighter(layers[-1][1], mask))
            else:
                layers.append((color, mask))
        # Leave out what later layers do not need: halo inside the halo
        result, painted = [], Image.new("L", self.size, 255)
        for color, mask in layers:
            if color == HALO and result:
                before = Image.new("L", self.size, 0)
                before.paste(mask, mask=painted.point(lambda v: 255 if v != HALO else 0))
                mask = before
            result += [(*rect, color) for rect in rectangles(mask)]
            painted.paste(color, mask=mask)
        self.image = painted
        return result


def grow(mask, radius):
    result = mask
    for dx in range(-radius, radius + 1):
        for dy in range(-radius, radius + 1):
            if dx * dx + dy * dy <= radius * radius + 1:
                result = ImageChops.lighter(result, ImageChops.offset(mask, dx, dy))
    return result


def sun(x, y, r):
    def draw(d, p):
        points = []
        for i in range(16):
            length = r if i % 2 == 0 else r * 0.62
            points.append(p(x + length * math.sin(i * math.pi / 8), y - length * math.cos(i * math.pi / 8)))
        d.polygon(points, fill=255)
        d.ellipse(p(x - r * .68, y - r * .68, x + r * .68, y + r * .68), fill=255)
    return draw


def disc(x, y, r):
    return lambda d, p: d.ellipse(p(x - r, y - r, x + r, y + r), fill=255)


def cloud(x, y, w, h):
    def draw(d, p):
        d.rounded_rectangle(p(x, y + h * .45, x + w, y + h), h * .27 * OVER, fill=255)
        d.ellipse(p(x + w * .30, y, x + w * .30 + h * .82, y + h * .82), fill=255)
        d.ellipse(p(x + w * .10, y + h * .28, x + w * .10 + h * .6, y + h * .88), fill=255)
        d.ellipse(p(x + w * .60, y + h * .22, x + w * .60 + h * .62, y + h * .84), fill=255)
    return draw


def drop(x, y, w, h):
    def draw(d, p):
        d.ellipse(p(x - w / 2, y + h - w, x + w / 2, y + h), fill=255)
        d.polygon([p(x, y), p(x - w / 2, y + h - w * .55), p(x + w / 2, y + h - w * .55)], fill=255)
    return draw


def flake(x, y, r, width):
    def draw(d, p):
        for angle in (90, 30, 150):
            dx, dy = r * math.cos(math.radians(angle)), r * math.sin(math.radians(angle))
            d.line([p(x - dx, y - dy), p(x + dx, y + dy)], fill=255, width=round(width * OVER))
    return draw


def question(x, y, s):
    def draw(d, p):
        w = s * .2
        d.arc(p(x - s * .3, y - s * .5, x + s * .3, y + s * .1), 170, 90, fill=255, width=round(w * OVER))
        d.rectangle(p(x - w / 2, y - s * .06, x + w / 2, y + s * .2), fill=255)
        d.ellipse(p(x - w * .65, y + s * .28, x + w * .65, y + s * .5), fill=255)
    return draw


def make(code, large):
    W, H = (40, 38) if large else (26, 25)
    icon = Icon(W, H)
    k = W / 40
    falling_cloud = (0, 0, W, 20 if large else 12)
    top = 25 if large else 16             # where rain and snow begin
    size = (9, 13) if large else (6, 9)
    r, stroke = (6.5, 3.2) if large else (4.4, 2.2)
    columns3 = (6 * k, 20 * k, 34 * k)
    columns2 = (11 * k, 29 * k)

    if code == "s":
        icon.part(WEATHER, sun(W / 2, H / 2, H / 2 + .5))
    elif code == "L":
        icon.part(MOON, disc(W / 2 - k, H / 2, H * .46), cut=disc(W / 2 + 9 * k, H / 2 - 5 * k, H * .38))
    elif code in "pM":
        if code == "p":
            icon.part(WEATHER, sun(W - 13.5 * k, 13.5 * k, 13.5 * k))
        else:
            icon.part(MOON, disc(W - 13 * k, 13 * k, 12.5 * k), cut=disc(W - 5 * k, 8 * k, 10 * k))
        icon.part(CLOUD, cloud(0, H - 22 * k, 32 * k, 22 * k))
    elif code == "c":
        icon.part(STORM, cloud(12 * k, 3 * k, 28 * k, 18 * k))
        icon.part(GRAY, cloud(0, 11 * k, 35 * k, 24 * k))
    elif code == "?":
        icon.part(CLOUD, question(W / 2, H / 2, H))
    else:
        icon.part(STORM if code in "RN" else CLOUD, cloud(*falling_cloud))
        for i, x in enumerate(columns3 if code in "RN" else columns2):
            snow = code in "nN" or (code == "m" and i == 1)
            icon.part(WATER, flake(x, top + r, r, stroke) if snow else drop(x, top, *size), outline=False)
    return icon


def rectangles(mask):
    """Runs of pixels, merged with the row above where they match."""
    pixels, result, open_runs = mask.load(), [], {}
    for y in range(mask.height + 1):
        runs, x = set(), 0
        while y < mask.height and x < mask.width:
            start = x
            while x < mask.width and pixels[x, y]:
                x += 1
            if x > start:
                runs.add((start, x - start))
            x += 1
        for run in [run for run in open_runs if run not in runs]:
            top = open_runs.pop(run)
            result.append((run[0], top, run[1], y - top))
        for run in runs:
            open_runs.setdefault(run, y)
    return result


def mushroom():
    """Rectangles in layers: everything, then the cap, its dots and the stem."""
    result = []
    for letters, color in (("KRWS", OUTLINE), ("RW", WARNING), ("W", CLOUD), ("S", STEM)):
        mask = Image.new("L", (len(MUSHROOM[0]), len(MUSHROOM)), 0)
        mask.putdata([255 if letter in letters else 0 for row in MUSHROOM for letter in row])
        result += [(*rect, color) for rect in rectangles(mask)]
    return result


def main():
    icons = [make(code, large) for large in (True, False) for code in ORDER]
    index, data, count = b"", b"", 0
    drawings = [(icon.rectangles(), icon.size) for icon in icons] + [(mushroom(), (len(MUSHROOM[0]), len(MUSHROOM)))]
    for rects, size in drawings:
        index += struct.pack("<HHBB", count, len(rects), *size)
        data += b"".join(struct.pack("4B", x, y, w | (c & 3) << 6, h | (c >> 2) << 6) for x, y, w, h, c in rects)
        count += len(rects)
    path = Path(__file__).resolve().parent.parent / "src/embeddedjs/assets/weather.bin"
    path.write_bytes(index + data)
    print(path.name, len(index + data), "bytes, largest icon", max(len(i.rectangles()) for i in icons), "rectangles")

    if len(sys.argv) > 1:
        colors = {HALO: "#FFFFFF", OUTLINE: "#000000", WEATHER: "#FFAA00", CLOUD: "#FFFFFF", GRAY: "#AAAAAA", STORM: "#555555", WATER: "#0055FF", MOON: "#FFFF55"}
        n = len(ORDER)
        sheet = Image.new("RGB", (n * 50 + 6, 92), "#FFFFFF")
        for i, icon in enumerate(icons):
            tile = Image.new("RGB", icon.size)
            for color, value in colors.items():
                tile.paste(value, mask=icon.image.point(lambda v, c=color: 255 if v == c else 0))
            x, y = 4 + (i % n) * 50, 4 if i < n else 56
            sheet.paste("#AAAAAA", (x, y - 3, x + 14, y + (46 if i < n else 33)))
            sheet.paste(tile, (x, y), icon.image.point(lambda v: 255 if v != 255 else 0))
        sheet.save(sys.argv[1])


main()
