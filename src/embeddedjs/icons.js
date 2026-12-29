// Status icons as rows of bits, drawn as rectangles at any whole-number scale.

const ICONS = {
	bolt: [9, 0x01C, 0x038, 0x070, 0x0FE, 0x1FC, 0x038, 0x070, 0x060, 0x0C0],
	battery: [12, 0xFFE, 0x802, 0x803, 0x803, 0x803, 0x802, 0xFFE],
	batteryFull: [12, 0xFFE, 0xFFE, 0xFFF, 0xFFF, 0xFFF, 0xFFE, 0xFFE],
	bluetooth: [7, 0x08, 0x0C, 0x4A, 0x29, 0x1A, 0x0C, 0x1A, 0x29, 0x4A, 0x0C, 0x08],
	star: [13, 0x0040, 0x00E0, 0x00E0, 0x01F0, 0x1FFF, 0x0FFE, 0x07FC, 0x03F8, 0x03F8, 0x07FC, 0x07BC, 0x0E0E]
};

// Centered on cx, cy.
export function drawIcon(render, name, color, cx, cy, scale) {
	const rows = ICONS[name];
	const width = rows[0];
	const left = cx - ((width * scale) >> 1);
	let y = cy - (((rows.length - 1) * scale) >> 1);
	for (let i = 1; i < rows.length; i++, y += scale) {
		let start = -1;
		for (let x = 0; x <= width; x++) {
			const set = x < width && (rows[i] & (1 << (width - 1 - x)));
			if (set && start < 0)
				start = x;
			else if (!set && start >= 0) {
				render.fillRectangle(color, left + start * scale, y, (x - start) * scale, scale);
				start = -1;
			}
		}
	}
}

export function drawOutlinedIcon(render, name, color, outline, cx, cy, scale) {
	for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]])
		drawIcon(render, name, outline, cx + dx, cy + dy, scale);
	drawIcon(render, name, color, cx, cy, scale);
}

// A watch or a phone that is almost empty. x, y: top left corner of its 28 × 34 pixel field
export function drawLowDevice(render, colors, device, x, y) {
	const { mark, background, warning } = colors;
	if ("watch" === device) {
		render.fillRectangle(mark, x + 7, y + 2, 14, 30);		// strap
		render.drawRoundRect(x + 4, y + 8, 20, 18, mark, 2);
		render.fillRectangle(background, x + 6, y + 10, 16, 14);
		render.fillRectangle(warning, x + 7, y + 19, 14, 4);
	}
	else {
		render.drawRoundRect(x + 5, y + 2, 17, 30, mark, 2);
		render.fillRectangle(background, x + 7, y + 5, 13, 24);
		render.fillRectangle(warning, x + 8, y + 22, 11, 6);
	}
}

// An alarm clock, centered on cx, cy.
export function drawAlarm(render, colors, cx, cy) {
	const disc = (color, x, y, radius) => render.drawCircle(color, x, y, radius, 0, 360);
	disc(colors.background, cx, cy, 13);
	for (const side of [-7, 7]) {
		disc(colors.background, cx + side, cy - 8, 6);
		disc(colors.outline, cx + side, cy - 8, 5);
		disc(colors.warning, cx + side, cy - 8, 3);
		render.fillRectangle(colors.outline, cx + side - 1, cy + 8, 3, 4);
	}
	disc(colors.outline, cx, cy, 10);
	disc(colors.cloud, cx, cy, 7);
	render.fillRectangle(colors.outline, cx - 1, cy - 5, 2, 7);
	render.fillRectangle(colors.outline, cx - 1, cy, 6, 2);
}

// The weather icons and the mushroom come from tools/make-weather-icons.py.
const WEATHER_ORDER = "spcrRnNm?LM";
const WEATHER_COLORS = ["background", "outline", "weather", "cloud", "gray", "storm", "water", "moon", "warning", "stem"];
const NIGHT = { s: "L", p: "M" };
const MUSHROOM = WEATHER_ORDER.length * 2;		// comes after the small icons
const HEADER = (MUSHROOM + 1) * 6;
let weather;

// Centered on cx, cy.
export function drawWeather(render, colors, code, night, large, cx, cy) {
	const icon = Math.max(0, WEATHER_ORDER.indexOf(night ? NIGHT[code] ?? code : code));
	drawFromFile(render, colors, large ? icon : icon + WEATHER_ORDER.length, cx, cy);
}

export function drawMushroom(render, colors, cx, cy) {
	drawFromFile(render, colors, MUSHROOM, cx, cy);
}

function drawFromFile(render, colors, icon, cx, cy) {
	weather ??= new Uint8Array(new Resource("weather.bin"));
	const entry = icon * 6;
	const x = cx - (weather[entry + 4] >> 1), y = cy - (weather[entry + 5] >> 1);
	let i = HEADER + (weather[entry] | (weather[entry + 1] << 8)) * 4;
	for (let count = weather[entry + 2] | (weather[entry + 3] << 8); count > 0; count--, i += 4) {
		const w = weather[i + 2], h = weather[i + 3];
		render.fillRectangle(colors[WEATHER_COLORS[(w >> 6) | (h >> 6) << 2]], x + weather[i], y + weather[i + 1], w & 63, h & 63);
	}
}
