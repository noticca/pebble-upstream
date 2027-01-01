// Digits and weekdays in the chosen typeface. "block" is drawn by code, "classic" and "round" come from
// the files that tools/make-typefaces.py writes.
import * as block from "block";

const ENTRY = 6;		// bytes per glyph in the index
const DIGIT_GLYPHS = 50;
// Letters of the weekdays: in the usual width, wider beside an I, narrower beside a W
const USUAL = "ABCDEFGHIJKLMNOPQRSTUVWXZŚÅÖ", WIDE = "DGMQTV", NARROW = "EOT";
const RECTANGLES = (DIGIT_GLYPHS + USUAL.length + WIDE.length + NARROW.length) * ENTRY;

let name = "block";
let data;

export function setTypeface(next) {
	if (next === name)
		return;
	name = next;
	data = ("block" === next) ? undefined : new Uint8Array(new Resource(`${next}.bin`));
}

export function digitWidth(digit, style) {
	return data ? data[(style.glyphs + digit) * ENTRY + 4] : block.digitWidth(digit, style);
}

export function drawDigit(render, digit, color, x, y, style) {
	if (data)
		drawGlyph(render, style.glyphs + digit, color, x, y);
	else
		block.drawDigit(render, digit, color, x, y, style);
}

export function drawTurnedWord(render, word, color, x, y, length, thickness) {
	if (data) {
		const first = letterGlyph(word[0], word[1]);
		drawGlyph(render, first, color, x, y + length - data[first * ENTRY + 5]);
		drawGlyph(render, letterGlyph(word[1], word[0]), color, x, y);
	}
	else
		block.drawTurnedWord(render, word, color, x, y, length, thickness);
}

function letterGlyph(letter, other) {
	if ("I" === other)
		return DIGIT_GLYPHS + USUAL.length + WIDE.indexOf(letter);
	if ("W" === other)
		return DIGIT_GLYPHS + USUAL.length + WIDE.length + NARROW.indexOf(letter);
	return DIGIT_GLYPHS + USUAL.indexOf(letter);
}

function drawGlyph(render, glyph, color, x, y) {
	const entry = glyph * ENTRY;
	let i = RECTANGLES + (data[entry] | (data[entry + 1] << 8)) * 4;
	for (let count = data[entry + 2] | (data[entry + 3] << 8); count > 0; count--, i += 4)
		render.fillRectangle(color, x + data[i], y + data[i + 1], data[i + 2], data[i + 3]);
}

// Draws digits, "-" and "°" from left to right.
export function drawNumber(render, text, color, x, y, style, gap) {
	for (const ch of text) {
		let width;
		if ("-" === ch) {
			width = Math.round(style.width * 0.45);
			render.fillRectangle(color, x, y + ((style.height - style.strokeY) >> 1), width, style.strokeY);
		}
		else if ("°" === ch) {
			width = 8;
			render.fillRectangle(color, x, y, 8, 3);
			render.fillRectangle(color, x, y + 6, 8, 3);
			render.fillRectangle(color, x, y, 3, 9);
			render.fillRectangle(color, x + 5, y, 3, 9);
		}
		else {
			width = digitWidth(Number(ch), style);
			drawDigit(render, Number(ch), color, x, y, style);
		}
		x += width + ("-" === ch ? 1 : gap);
	}
}
