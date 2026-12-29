// Data from the phone. The last state is stored, so the face is complete right after it starts.
import Message from "pebble/message";

export const phone = { weather: undefined, events: [], battery: undefined, settings: {} };

const FIELDS = { WEATHER: "weather", EVENTS: "events", PHONE: "battery", SETTINGS: "settings" };

export function connectPhone(onChange) {
	for (const key in FIELDS) {
		const text = localStorage.getItem(key);
		if (text)
			apply(key, text);
	}

	return new Message({
		keys: Object.keys(FIELDS),
		input: 1800,
		output: 64,		// nothing is sent, the default would take 8 kB
		onReadable() {
			this.read().forEach((text, key) => {
				if (FIELDS[key] && apply(key, text))
					localStorage.setItem(key, text);
			});
			onChange();
		}
	});
}

function apply(key, text) {
	try {
		phone[FIELDS[key]] = JSON.parse(text);
		return true;
	}
	catch {
		console.log(`${key}: unreadable data`);
		return false;
	}
}
