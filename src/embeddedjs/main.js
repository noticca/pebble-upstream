import Poco from "commodetto/Poco";
import Battery from "embedded:sensor/Battery";
import Health from "pebble/health";
import { COLORS, TIMELINE, CLOCK, DATE, STEPS, WEEKDAYS, SUN, WEATHER, PANEL, STATUS, SETTINGS, ALARM, DARK } from "config";
import { drawTimeline, alarmMark, weatherMarks, drawNow } from "timeline";
import { setTypeface, digitWidth, drawDigit, drawNumber, drawTurnedWord } from "typeface";
import { drawIcon, drawOutlinedIcon, drawAlarm, drawLowDevice, drawMushroom, drawWeather } from "icons";
import { visibleEvents, panelEvent } from "events";
import { phone, connectPhone } from "phone";

const render = new Poco(screen);
const placeFont = new render.Font("Gothic-Bold", 18);
const periodFont = new render.Font("Gothic-Bold", 24);
const panelTimeFont = new render.Font("Bitham-Black", 30);
const panelTitleFont = new render.Font("Gothic-Bold", 28);
const panelSmallFont = new render.Font("Gothic-Bold", 24);

const colors = {};
let settings;
let dark = false;			// night view

function applySettings() {
	settings = { ...SETTINGS, ...phone.settings };
	const chosen = { ...SETTINGS.colors, ...phone.settings.colors, ...(dark && DARK) };
	for (const [name, value] of Object.entries({
		...COLORS, ...chosen,
		mark: readableOn(chosen.background),
		water: readableOn(chosen.background) ? 0x55AAFF : 0x0055FF,
		onDay: readableOn(chosen.day),
		onNight: readableOn(chosen.night),
		onEvent: readableOn(chosen.event)
	}))
		colors[name] = render.makeColor(value >> 16, (value >> 8) & 0xFF, value & 0xFF);
	setTypeface(settings.typeface);
	weekdays = (WEEKDAYS["auto" === settings.language ? language() : settings.language] ?? WEEKDAYS.en).split(" ");
}

function readableOn(color) {
	const brightness = (color >> 16) * 3 + ((color >> 8) & 0xFF) * 6 + (color & 0xFF);
	return (brightness > 1275) ? 0x000000 : 0xFFFFFF;
}

let weekdays;

function language() {
	try {
		return device.info.language.slice(0, 2);
	}
	catch {
		return "en";
	}
}

let lastDate = new Date();
let lastContact = 0;		// epoch seconds
let power = { percent: 100, charging: false, plugged: false };
let blinkTimer;
let blinkOn = true;

// Draws digits so that the last one ends at `right`, and returns where the first one starts.
function drawFlushRight(text, color, right, y, digit, gap) {
	let x = right + gap;
	for (let i = text.length - 1; i >= 0; i--) {
		const n = Number(text[i]);
		x -= digitWidth(n, digit) + gap;
		drawDigit(render, n, color, x, y, digit);
	}
	return x;
}

function drawClock(date, oneLine) {
	const hour12 = watch.hour12;
	const minutes = date.getMinutes();
	let hours = date.getHours();
	if (hour12) {
		const label = hours < 12 ? "A" : "P";
		render.drawText(label, periodFont, colors.hours,
			TIMELINE.dotX + TIMELINE.dotRadius + 3, TIMELINE.nowY - (periodFont.height >> 1) - 2);
		hours = hours % 12 || 12;
	}
	const hoursText = String(hours).padStart(hour12 ? 1 : 2, "0");
	const minutesText = String(minutes).padStart(2, "0");
	const { right, hoursY, minutesY, compact } = CLOCK;
	if (oneLine) {
		const { y, digit, gap, colon } = compact;
		const colonX = drawFlushRight(minutesText, colors.minutes, right, y, digit, gap) - gap - colon;
		render.fillRectangle(colors.mark, colonX, y + 12, colon, colon);
		render.fillRectangle(colors.mark, colonX, y + digit.height - 12 - colon, colon, colon);
		drawFlushRight(hoursText, colors.hours, colonX - gap, y, digit, gap);
	}
	else {
		drawFlushRight(hoursText, colors.hours, right, hoursY, CLOCK.digit, CLOCK.gap);
		drawFlushRight(minutesText, colors.minutes, right, minutesY, CLOCK.digit, CLOCK.gap);
	}
}

function drawDate(date) {
	const { right, y, digit, gap, dayThickness, dayGap } = DATE;
	const x = drawFlushRight(String(date.getDate()), colors.hours, right, y, digit, gap);
	drawTurnedWord(render, weekdays[date.getDay()], colors.minutes, x - dayGap - dayThickness, y, digit.height, dayThickness);
}

function drawCurrentWeather(weather, stale, night, marks, panel) {
	const { x, y, temperature, mark } = WEATHER;
	const text = (stale || undefined === weather.temp) ? "--" : `${weather.temp}°`;
	drawNumber(render, text, colors.hours, temperature.x, temperature.y, temperature.digit, temperature.gap);
	if (stale)
		return;
	for (const change of marks)
		drawWeather(render, colors, change.code, change.night, false, panel ? mark.panelX : mark.x, change.y);
	drawWeather(render, colors, weather.code, night, true, x, y);
}

function drawPanel(event, now) {
	const { x, y, width, height, radius, padding } = PANEL;
	const left = x + padding, room = width - 2 * padding;
	render.drawRoundRect(x, y, width, height, colors.event, radius);

	let top = y + 5;
	const time = eventTime(event, now);
	// The large font lacks Ś, Å and Ö
	const timeFont = (/[^ -~]/.test(time) || render.getTextWidth(time, panelTimeFont) > room) ? panelTitleFont : panelTimeFont;
	render.drawText(time, timeFont, colors.onEvent, left, top);
	top += 33;
	if (settings.showPlace && event.p) {
		render.drawText(fit(event.t, panelSmallFont, room), panelSmallFont, colors.onEvent, left, top);
		render.drawText(fit(event.p, placeFont, room), placeFont, colors.onEvent, left, top + 27);
	}
	else if (render.getTextWidth(event.t, panelTitleFont) <= room)
		render.drawText(event.t, panelTitleFont, colors.onEvent, left, top + 7);
	else {
		const [first, second] = wrap(event.t, panelSmallFont, room);
		render.drawText(first, panelSmallFont, colors.onEvent, left, top - 2);
		if (second)
			render.drawText(second, panelSmallFont, colors.onEvent, left, top + 22);
	}
}

function eventTime(event, now) {
	const start = new Date(event.s * 1000);
	const today = new Date(now * 1000);
	const day = (start.getDate() === today.getDate()) ? "" : weekdays[start.getDay()] + " ";
	if (event.a)
		return day || weekdays[start.getDay()];
	const period = watch.hour12 ? (start.getHours() < 12 ? "A" : "P") : "";
	return `${day}${clockTime(start)}${period}`;
}

function clockTime(date) {
	const hours = date.getHours();
	return `${watch.hour12 ? hours % 12 || 12 : hours}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function wrap(text, font, room) {
	const words = text.split(" ");
	let first = "";
	while (words.length) {
		const next = first ? `${first} ${words[0]}` : words[0];
		if (render.getTextWidth(next, font) > room)
			break;
		first = next;
		words.shift();
	}
	if (!first) {
		// The first word alone is too long
		let length = words[0].length;
		while (length > 1 && render.getTextWidth(words[0].slice(0, length) + "-", font) > room)
			length--;
		first = words[0].slice(0, length) + "-";
		words[0] = words[0].slice(length);
	}
	return [first, words.length ? fit(words.join(" "), font, room) : undefined];
}

function fit(text, font, room) {
	if (render.getTextWidth(text, font) <= room)
		return text;
	while (text && render.getTextWidth(text + "…", font) > room)
		text = text.slice(0, -1);
	return text.trimEnd() + "…";
}

function drawSteps() {
	const x = render.width - STEPS.width, height = render.height;
	render.fillRectangle(colors.track, x, 0, STEPS.width, height);
	const progress = steps() / settings.stepGoal;
	fill(Math.min(progress, 1), progress < STEPS.near ? colors.steps : colors.stepsNear);
	if (progress >= 1) {
		fill(Math.min(progress - 1, 1), colors.stepsOver);
		drawOutlinedIcon(render, "star", colors.stepsOver, colors.outline, render.width - 7, 9, 1);
	}
	else if (settings.mushroom && progress >= STEPS.half) {
		const top = Math.max(0, height - Math.round(progress * height) - STEPS.mushroomHeight);
		drawMushroom(render, colors, render.width - 8, top + (STEPS.mushroomHeight >> 1));
	}

	function fill(part, color) {
		const filled = Math.round(part * height);
		if (filled > 0)
			render.fillRectangle(color, x, height - filled, STEPS.width, filled);
	}
}

function steps() {
	try {
		return Health.metric.query({ metric: "step count" }) || 0;
	}
	catch {
		return 0;		// no permission, or no data yet
	}
}

// What has to be shown at the bottom left, at most one icon for the watch and one for the phone
function statusIcons() {
	power = battery.sample() ?? power;		// undefined when nothing is new
	const { percent, charging, plugged } = power;
	const connected = watch.connected.app;
	const icons = [];
	setBlinking(charging && percent < 100);
	if (charging && percent < 100) icons.push("bolt");
	else if (plugged) icons.push("batteryFull");
	else if (percent <= settings.lowBattery) icons.push("watch");
	else if (!connected) icons.push("bluetooth");
	if (connected && phone.battery <= settings.lowPhone) icons.push("phone");
	return icons;
}

function drawStatus(icons, stacked) {
	const { width, height, gap } = STATUS;
	let { x, bottom } = STATUS;
	for (const icon of icons) {
		const y = bottom - height;
		const cx = x + (width >> 1), cy = y + (height >> 1);
		render.drawRoundRect(x, y, width, height, colors.background, 5);
		if ("watch" === icon || "phone" === icon)
			drawLowDevice(render, colors, icon, x, y);
		else if ("bolt" !== icon)
			drawIcon(render, icon, "bluetooth" === icon ? colors.warning : colors.charged, cx, cy, 2);
		else if (blinkOn)
			drawOutlinedIcon(render, icon, colors.charging, colors.outline, cx, cy, 2);
		if (stacked)
			bottom = y - gap;
		else
			x += width + gap;
	}
}

function setBlinking(on) {
	if (on && !blinkTimer) {
		blinkTimer = setInterval(() => {
			blinkOn = !blinkOn;
			draw();
		}, 1000);
	}
	else if (!on && blinkTimer) {
		clearInterval(blinkTimer);
		blinkTimer = undefined;
		blinkOn = true;
	}
}

function sunTimes() {
	const { sunrise, sunset } = phone.weather ?? {};
	if (!sunrise || !sunset)
		return SUN;
	return { rise: minuteOfDay(sunrise), set: minuteOfDay(sunset) };
}

function minuteOfDay(seconds) {
	const date = new Date(seconds * 1000);
	return date.getHours() * 60 + date.getMinutes();
}

function draw(event) {
	if (event?.date)
		lastDate = event.date;
	const now = Math.floor(lastDate.getTime() / 1000);
	if (watch.connected.app)
		lastContact = now;
	const events = visibleEvents(phone.events, now, settings);
	const panel = panelEvent(events, now, settings);
	const { weather } = phone;
	const stale = !weather || now - Math.max(lastContact, weather.at) > WEATHER.staleAfter * 60;
	const sun = sunTimes();
	const minutes = lastDate.getHours() * 60 + lastDate.getMinutes();
	const night = minutes < sun.rise || minutes >= sun.set;
	if (dark !== ("auto" === settings.dark ? night : "on" === settings.dark)) {
		dark = !dark;
		applySettings();
	}
	const alarmTime = ("off" === settings.alarm) ? 0 : Natives.nextAlarm();
	const withTime = "time" === settings.alarm && !panel;		// on the bar the time would be illegible
	const icons = statusIcons();
	const rows = panel ? icons.length : Math.min(icons.length, 1);
	const bottom = rows ? STATUS.bottom - rows * (STATUS.height + STATUS.gap) : render.height;
	const alarm = alarmMark(alarmTime, now, render.height, settings.hours, withTime, bottom);
	const marks = (!stale && weather.hours) ? weatherMarks(weather, sun, now, minutes, render.height, settings.hours, alarm, bottom) : [];
	// Hour numbers make room for everything else in their column
	const taken = marks.map(({ y }) => [y - (WEATHER.mark.height >> 1), y + (WEATHER.mark.height >> 1)]);
	if (alarm)
		taken.push([alarm.from, alarm.to]);
	if (weather)
		taken.push([0, WEATHER.y + (WEATHER.height >> 1)]);
	if (rows)
		taken.push([bottom, render.height]);
	if (panel)
		taken.push([CLOCK.compact.y, PANEL.y + PANEL.height]);

	render.begin();
	render.fillRectangle(colors.background, 0, 0, render.width, render.height);
	// Layer 1
	drawTimeline(render, colors, minutes, sun, watch.hour12, events, now, taken, settings.hours);
	drawSteps();
	drawClock(lastDate, !!panel);
	drawDate(lastDate);
	if (panel)
		drawPanel(panel, now);
	drawNow(render, colors.hours);
	// Layer 2
	if (weather)
		drawCurrentWeather(weather, stale, night, marks, !!panel);
	if (alarm) {
		const x = panel ? WEATHER.mark.panelX : WEATHER.mark.x;
		drawAlarm(render, colors, x, alarm.y);
		if (withTime) {
			const text = clockTime(new Date(alarmTime * 1000));
			render.drawText(text, placeFont, colors.mark, x + 1 - (render.getTextWidth(text, placeFont) >> 1), alarm.to - ALARM.timeHeight - 3);
		}
	}
	drawStatus(icons, !!panel);
	render.end();
}

const message = connectPhone(() => {
	applySettings();
	draw();
});
applySettings();
const battery = new Battery({ onSample: () => draw() });
watch.addEventListener("connected", () => draw());
watch.addEventListener("health", () => draw());
// Fires once right away, then every minute.
watch.addEventListener("minutechange", draw);
