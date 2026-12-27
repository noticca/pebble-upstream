// Digits and weekdays in the chosen typeface. "block" is drawn by code, "classic" and "round" come from
// the files that tools/make-typefaces.py writes.
import * as block from "block";

const ENTRY = 6;		// bytes per glyph in the index
const DIGIT_GLYPHS = 70;
const WORDS = ["SO", "MO", "DI", "MI", "DO", "FR", "SA", "SU", "TU", "WE", "TH"];
const RECTANGLES = (DIGIT_GLYPHS + WORDS.length) * ENTRY;

let name = "block";
let data;

export function setTypeface(next) {
	if (next === name)
		return;
	name = next;
	data = ("block" === next) ? undefined : new Uint8Array(new Resource(`${next}.bin`));
}

// variant 10 is the minutes' weight, for styles that have one
export function digitWidth(digit, style, variant = 0) {
	return data ? data[(style.glyphs + variant + digit) * ENTRY + 4] : block.digitWidth(digit, style);
}

export function drawDigit(render, digit, color, x, y, style, variant = 0) {
	if (data)
		drawGlyph(render, style.glyphs + variant + digit, color, x, y);
	else
		block.drawDigit(render, digit, color, x, y, style);
}

export function drawTurnedWord(render, word, color, x, y, length, thickness) {
	if (data)
		drawGlyph(render, DIGIT_GLYPHS + WORDS.indexOf(word), color, x, y);
	else
		block.drawTurnedWord(render, word, color, x, y, length, thickness);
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
