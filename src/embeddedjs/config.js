// Everything that is meant to be tuned: colors, positions, defaults.

// Colors that never change. The others are settings, see below.
export const COLORS = {
	stepsNear: 0x00AA00,	// from 80 % of the goal
	stepsOver: 0xFFFF00,	// everything above 100 %, and the star
	track: 0xAAAAAA,		// empty step bar
	outline: 0x000000,
	cloud: 0xFFFFFF,
	gray: 0xAAAAAA,
	storm: 0x555555,
	moon: 0xFFFF55,
	stem: 0xFFFFAA,		// of the mushroom
	warning: 0xFF0000,
	charging: 0xFFFF00,
	charged: 0x00AA00
};

export const TIMELINE = {
	width: 20,
	nowY: 57,			// 25 % from the top
	marks: [6, 12, 18],
	lineHeight: 4,
	dotX: 28,
	dotRadius: 6,
	overhang: 2,		// events stick out of the bar a little
	label: { x: 25, digit: { glyphs: 40, width: 11, height: 17, strokeX: 4, strokeY: 3, radius: 1 }, gap: 2 }
};

// Hours, minutes, date and event panel all end here, just before the step bar.
const RIGHT = 184;

export const CLOCK = {
	right: RIGHT, hoursY: 52, minutesY: 142,
	digit: { glyphs: 0, width: 56, height: 80, strokeX: 20, strokeY: 19, radius: 4 },
	gap: 8,
	// One line, while the event panel is open
	compact: {
		y: 71, gap: 4, colon: 8,
		digit: { glyphs: 10, width: 30, height: 53, strokeX: 11, strokeY: 11, radius: 3 }
	}
};

export const DATE = {
	right: RIGHT, y: 4,
	digit: { glyphs: 20, width: 24, height: 42, strokeX: 9, strokeY: 8, radius: 1 },
	gap: 3,
	dayThickness: 24,	// width of the rotated weekday on screen
	dayGap: 3
};

// From half the goal on, a mushroom stands on the filled part until the star replaces it.
export const STEPS = { width: TIMELINE.width >> 1, half: 0.5, near: 0.8, mushroomHeight: 13 };

export const WEATHER = {
	x: 28, y: 23, height: 46,
	temperature: { x: 53, y: 9, digit: { glyphs: 30, width: 16, height: 27, strokeX: 6, strokeY: 6, radius: 1 }, gap: 2 },
	mark: { x: 38, panelX: 15, height: 33 },	// forecast icons, beside the timeline or on it while the panel is open
	maxMarks: 2,
	staleAfter: 2 * 60			// minutes without a connection until the temperature turns into "--"
};

// Beside the timeline like the forecast icons, the time is written below the icon
export const ALARM = { height: 26, timeHeight: 16 };

export const PANEL = { x: 32, y: 132, width: RIGHT - 32, height: 90, radius: 8, padding: 9 };

// At the bottom left: side by side, but on top of each other while the panel is open
export const STATUS = { x: 1, bottom: 226, width: 28, height: 34, gap: 1 };

// Defaults. The settings page (config.html) sends the same names, keep its defaults in step.
export const SETTINGS = {
	language: "auto",			// of the watch, or one of WEEKDAYS
	typeface: "block",			// or "classic", "round"
	hours: 12,					// hours the timeline shows below "now"
	leadTime: 60,				// minutes before an event the panel appears, 1440 for the whole day
	hideAfter: 10,				// minutes after the start it disappears, or "end"
	allDay: false,
	showPlace: false,
	alwaysNext: false,
	alarm: "icon",				// next alarm of the watch: "off", "icon", "time" (icon and time)
	lowBattery: 20,				// percent, 0 for no warning
	lowPhone: 20,
	stepGoal: 10000,
	mushroom: true,				// from half the goal on
	dark: "auto",				// night view: "auto" (from sunset to sunrise), "on", "off"
	colors: {					// the design "Amber", the others are in config.html
		background: 0xFFFFFF,
		hours: 0x000000,
		minutes: 0x555555,
		day: 0xAAAAAA,
		night: 0x555555,
		event: 0xFFAA00,
		weather: 0xFFAA00,
		steps: 0xFFAA00
	}
};

// Replaces the chosen colors in the night view, the others stay.
export const DARK = { background: 0x000000, hours: 0xFFFFFF, minutes: 0xFFFFFF };

export const WEEKDAYS = {
	de: "SO MO DI MI DO FR SA",
	en: "SU MO TU WE TH FR SA",
	es: "DO LU MA MI JU VI SA",
	fi: "SU MA TI KE TO PE LA",
	fr: "DI LU MA ME JE VE SA",
	it: "DO LU MA ME GI VE SA",
	nl: "ZO MA DI WO DO VR ZA",
	pl: "ND PN WT ŚR CZ PT SO",
	pt: "DO SG TE QA QI SX SB",
	sv: "SÖ MÅ TI ON TO FR LÖ"
};

// Fallback until the phone has delivered the real times (minutes of the day).
export const SUN = { rise: 8 * 60, set: 16 * 60 + 30 };
