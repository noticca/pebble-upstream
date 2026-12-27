// Which events are shown, in the timeline and in the panel.

// All times are epoch seconds.
export function visibleEvents(events, now, settings) {
	const midnight = new Date(now * 1000);
	midnight.setHours(24, 0, 0, 0);
	const end = midnight.getTime() / 1000;
	const next = settings.alwaysNext ? events.find(event => event.s > now && (settings.allDay || !event.a)) : undefined;
	return events.filter(event =>
		(settings.allDay || !event.a) && (event.s < end || event === next));
}

export function panelEvent(events, now, settings) {
	let found;
	for (const event of events) {
		const hide = ("end" === settings.hideAfter) ? (event.e ?? event.s) : event.s + settings.hideAfter * 60;
		// The later event wins as soon as its lead time begins.
		if (now >= event.s - settings.leadTime * 60 && now < hide)
			found = event;
	}
	if (!found && settings.alwaysNext)
		found = events.find(event => event.s > now);
	return found;
}
