// "Block" typeface: digits and weekday letters built from rectangles, so they stay sharp at any size.

// Segments: 1 top, 2 upper left, 4 upper right, 8 middle, 16 lower left, 32 lower right, 64 bottom
const DIGITS = [119, 0, 93, 109, 46, 107, 123, 37, 127, 111];

export function digitWidth(digit, style) {
	return (1 === digit) ? Math.round(style.width * 0.68) : style.width;
}

export function drawDigit(render, digit, color, x, y, style) {
	const { height, strokeX, strokeY, radius } = style;
	const width = digitWidth(digit, style);
	const box = (bx, by, bw, bh) => render.drawRoundRect(x + bx, y + by, bw, bh, color, radius);

	if (1 === digit) {
		box(width - strokeX, 0, strokeX, height);
		box(0, 0, width - (strokeX >> 1), strokeY);
		return;
	}

	const segments = DIGITS[digit];
	const right = width - strokeX;
	const middle = (height - strokeY) >> 1;
	const lower = height - middle;

	if (segments & 1) box(0, 0, width, strokeY);
	if (segments & 8) box(0, middle, width, strokeY);
	if (segments & 64) box(0, height - strokeY, width, strokeY);
	// A side that runs through is one piece, otherwise the rounded ends would leave a notch.
	side(0, segments & 2, segments & 16);
	side(right, segments & 4, segments & 32);

	function side(sx, up, down) {
		if (up && down) box(sx, 0, strokeX, height);
		else if (up) box(sx, 0, strokeX, middle + strokeY);
		else if (down) box(sx, middle, strokeX, lower);
	}
}

// Letters are described along the reading direction: u = along the word, v = from top to bottom of the letter.
const SU = 6;
const DIAGONAL = 5;	// thinner sides for M and W, their middle needs the room
const WEIGHTS = { M: 1.4, W: 1.4, I: 0.5 };

const ACCENT = 7;	// room above the letter
const ACCENTED = { "Ś": "S", "Å": "A", "Ö": "O" };

function letter(ch, w, h, box) {
	const base = ACCENTED[ch];
	if (base) {
		const middle = w >> 1;
		if ("O" === base) { box(3, 0, 5, 5); box(w - 8, 0, 5, 5); }
		else if ("S" === base) for (let v = 0; v < 5; v++) box(middle + 1 - v, v, 6, 1);
		else { box(middle - 4, 0, 9, 2); box(middle - 4, 0, 3, 7); box(middle + 2, 0, 3, 7); }
		letter(base, w, h - ACCENT, (u, v, bw, bh) => box(u, v + ACCENT, bw, bh));
		return;
	}
	const SV = (h < 20) ? 4 : 5, mid = (h - SV) >> 1, r = w - SU;
	switch (ch) {
		case "A": box(0, 1, SU, h - 1); box(r, 1, SU, h - 1); box(1, 0, w - 2, SV); box(0, mid + 1, w, SV); break;
		case "B": box(0, 0, SU, h); box(0, 0, w - 1, SV); box(r, 1, SU, mid); box(0, mid, w - 1, SV); box(r, mid + SV - 1, SU, h - mid - SV); box(0, h - SV, w - 1, SV); break;
		case "G": box(r, mid, SU, h - mid - 1); box(w >> 1, mid, w - (w >> 1) - 1, SV);	// and the C
		case "C": box(0, 1, SU, h - 2); box(1, 0, w - 1, SV); box(1, h - SV, w - 2, SV); break;
		case "D": box(0, 0, SU, h); box(r, 3, SU, h - 6); box(r, 1, SU - 1, h - 2); box(0, 0, w - 3, SV); box(0, h - SV, w - 3, SV); break;
		case "E": box(0, 0, SU, h); box(0, 0, w, SV); box(0, mid, w - 2, SV); box(0, h - SV, w, SV); break;
		case "F": box(0, 0, SU, h); box(0, 0, w, SV); box(0, mid, w - 2, SV); break;
		case "H": box(0, 0, SU, h); box(r, 0, SU, h); box(0, mid, w, SV); break;
		case "I": box(0, 0, w, SV); box(0, h - SV, w, SV); box((w - SU) >> 1, 0, SU, h); break;
		case "J": box(r, 0, SU, h - 1); box(1, h - SV, w - 2, SV); box(0, h - 9, SU, 8); break;
		case "K": box(0, 0, SU, h); slope(v => SU - 2 + Math.abs(2 * v - h + 1) * (w - 2 * SU + 2) / (h - 1)); break;
		case "L": box(0, 0, SU, h); box(0, h - SV, w, SV); break;
		case "N": box(0, 0, DIAGONAL, h); box(w - DIAGONAL, 0, DIAGONAL, h); slope(v => v * r / (h - 1)); break;
		case "P": box(0, 0, SU, h); box(0, 0, w - 1, SV); box(r, 1, SU, mid + SV - 2); box(0, mid, w - 1, SV); break;
		case "V": slope(v => v * r / 2 / (h - 1)); slope(v => r - v * r / 2 / (h - 1)); break;
		case "X": slope(v => v * r / (h - 1)); slope(v => r - v * r / (h - 1)); break;
		case "Z": box(0, 0, w, SV); box(0, h - SV, w, SV); slope(v => r - v * r / (h - 1)); break;
		case "M": box(0, 0, DIAGONAL, h); box(w - DIAGONAL, 0, DIAGONAL, h); wedge(0); break;
		case "Q": h -= 4; box(r - 5, h - 9, 6, 13);	// and the O, a little shorter
		case "O": box(0, 1, SU, h - 2); box(r, 1, SU, h - 2); box(1, 0, w - 2, SV); box(1, h - SV, w - 2, SV); break;
		case "R": box(0, 0, SU, h); box(0, 0, w - 1, SV); box(r, 1, SU, mid); box(0, mid, w - 1, SV); box(r, mid + SV, SU, h - mid - SV); break;
		case "S": box(1, 0, w - 1, SV); box(0, 1, SU, mid + 1); box(1, mid, w - 2, SV); box(r, mid + 1, SU, h - mid - 2); box(0, h - SV, w - 1, SV); break;
		case "T": box(0, 0, w, SV); box((w - SU) >> 1, 0, SU, h); break;
		case "U": box(0, 0, SU, h - 1); box(r, 0, SU, h - 1); box(1, h - SV, w - 2, SV); break;
		case "W": box(0, 0, DIAGONAL, h); box(w - DIAGONAL, 0, DIAGONAL, h); wedge(h - 8, -1); break;
	}

	function slope(left) {
		for (let v = 0; v < h; v++)
			box(Math.round(left(v)), v, SU, 1);
	}

	// The V in the middle of M, upside down in W
	function wedge(top, direction = 1) {
		const inner = w - 2 * DIAGONAL;
		for (let i = 0; i < inner; i++) {
			const depth = Math.min(i, inner - 1 - i);
			box(DIAGONAL + i, top + direction * Math.round((depth + 1) * 1.4), 1, 8);
		}
	}
}

// Draws a word turned 90° counterclockwise (reads bottom to top) that is exactly `length` pixels long.
export function drawTurnedWord(render, word, color, x, y, length, thickness) {
	const GAP = 3;
	const weights = Array.from(word, ch => WEIGHTS[ch] ?? 1);
	let weight = weights.reduce((a, b) => a + b, 0);
	let left = length - GAP * (word.length - 1);
	let u = 0;
	for (let i = 0; i < word.length; i++) {
		const w = Math.round(left * weights[i] / weight);
		letter(word[i], w, thickness, (bu, bv, bw, bh) =>
			render.fillRectangle(color, x + bv, y + length - u - bu - bw, bh, bw));
		left -= w;
		weight -= weights[i];
		u += w + GAP;
	}
}
