// The timeline on the left edge: past above "now", future below.
import { TIMELINE, WEATHER, ALARM } from "config";
import { drawNumber } from "typeface";

const DAY = 24 * 60;

const MIN_EVENT = 5;	// pixels, so short events stay visible

// taken: vertical ranges [from, to] beside the bar that are already in use
export function drawTimeline(render, colors, minutes, sun, hour12, events, now, taken, hours) {
	const { width, nowY, marks, label, overhang } = TIMELINE;
	const height = render.height;
	const scale = (height - nowY) / (hours * 60);
	const toY = t => Math.round(nowY + (t - minutes) * scale);

	render.fillRectangle(colors.night, 0, 0, width, height);
	// With 24 hours shown the bar can touch yesterday and tomorrow.
	for (let day = -DAY; day <= DAY; day += DAY) {
		const top = Math.max(0, toY(day + sun.rise));
		const bottom = Math.min(height, toY(day + sun.set));
		if (bottom > top)
			render.fillRectangle(colors.day, 0, top, width, bottom - top);
	}

	const blocks = [];
	for (const event of events) {
		if (event.a)
			continue;
		const start = nowY + (event.s - now) / 60 * scale;
		const top = Math.max(0, Math.round(start));
		const bottom = Math.min(height, Math.max(Math.round(start) + MIN_EVENT,
			Math.round(nowY + ((event.e ?? event.s) - now) / 60 * scale)));
		if (bottom > top) {
			render.fillRectangle(colors.event, 0, top, width + overhang, bottom - top);
			blocks.push([top, bottom]);
		}
	}

	for (let day = -DAY; day <= DAY; day += DAY) {
		for (const mark of marks) {
			const y = toY(day + mark * 60);
			if (y < 0 || y >= height)
				continue;
			render.fillRectangle(contrast(y), 0, y - 1, width, 2);

			const text = String((hour12 && mark > 12) ? mark - 12 : mark);
			const top = placeLabel(y, height, taken);
			if (undefined !== top)
				drawNumber(render, text, colors.mark, label.x, top, label.digit, label.gap);
		}
	}

	function contrast(y) {
		if (blocks.some(([top, bottom]) => y >= top && y < bottom))
			return colors.onEvent;
		const t = (((y - nowY) / scale + minutes) % DAY + DAY) % DAY;
		return (t >= sun.rise && t < sun.set) ? colors.onDay : colors.onNight;
	}
}

// Centered on its line, but moved out of the way of the now indicator. Hidden where something else is drawn.
function placeLabel(y, height, taken) {
	const labelHeight = TIMELINE.label.digit.height;
	const distance = TIMELINE.dotRadius + (labelHeight >> 1) + 3;
	const { nowY } = TIMELINE;
	const center = (y < nowY) ? Math.min(y, nowY - distance) : Math.max(y, nowY + distance);
	const top = Math.max(0, Math.min(height - labelHeight, center - (labelHeight >> 1)));
	if (!taken.some(([from, to]) => top + labelHeight > from && top < to))
		return top;
}

export function drawNow(render, color) {
	const { nowY, lineHeight, dotX, dotRadius } = TIMELINE;
	render.fillRectangle(color, 0, nowY - (lineHeight >> 1), dotX, lineHeight);
	render.drawCircle(color, dotX, nowY, dotRadius, 0, 360);
}

// bottom: where the status icons begin, or the height of the screen
// The place of the next alarm: { time, y, from, to }, undefined while it is further away than the timeline reaches.
export function alarmMark(time, now, height, hours, withTime, bottom) {
	const { nowY, dotRadius } = TIMELINE;
	const line = nowY + (time - now) / 60 * (height - nowY) / (hours * 60);
	if (!time || time < now || line >= height)
		return;
	const half = ALARM.height >> 1;
	const below = half + (withTime ? ALARM.timeHeight : 0);
	const y = Math.round(Math.min(Math.max(line, nowY + dotRadius + half), bottom - below));
	return { time, y, from: y - half, to: y + below };
}

// Where the forecast changes: [{ code, night, y }]. The icons travel up with the timeline.
// They make way for the alarm but keep the order in time, without room they are left out.
export function weatherMarks(weather, sun, now, minutes, height, hours, alarm, bottom) {
	const { nowY, dotRadius } = TIMELINE;
	const { maxMarks, mark } = WEATHER;
	const scale = (height - nowY) / (hours * 60);
	const half = mark.height >> 1;
	const result = [];
	let kind = KINDS[weather.code];
	let last = nowY + dotRadius - half;
	for (let i = 0; i < weather.hours.length && result.length < maxMarks; i++) {
		const t = weather.start + i * 3600;
		const code = weather.hours[i];
		if (t <= now || !KINDS[code] || KINDS[code] === kind)
			continue;
		const line = nowY + (t - now) / 60 * scale;
		if (line >= height)
			break;
		kind = KINDS[code];
		// A change that is close to now or to the bottom moves a little, so its icon fits
		let y = Math.round(Math.min(Math.max(line, nowY + dotRadius + half), bottom - half));
		if (alarm && y + half > alarm.from && y - half < alarm.to)
			y = (t < alarm.time) ? alarm.from - half : alarm.to + half;
		if (y - last < mark.height || y > bottom - half)
			continue;
		const time = (minutes + (t - now) / 60) % DAY;
		result.push({ code, night: time < sun.rise || time >= sun.set, y });
		last = y;
	}
	return result;
}

// Only a change of kind counts, light and heavy rain are both rain.
const KINDS = { s: "clear", p: "clear", c: "cloudy", r: "rain", R: "rain", n: "snow", N: "snow", m: "snow" };
