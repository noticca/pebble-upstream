// Runs on the phone: reads weather, calendar and battery level from the Pebble plugins and sends them to the watch.

var MAX_EVENTS = 6;
var MAX_PAST = 2;
var MAX_HOURS = 26;
var MAX_TEXT = 36;
var PAST_SECONDS = 8 * 3600;
var RETRIES = 5;

// One letter per weather condition keeps the hourly forecast small.
var CODES = {
  sun: 's', partly_cloudy: 'p', cloudy: 'c', light_rain: 'r', heavy_rain: 'R',
  light_snow: 'n', heavy_snow: 'N', rain_and_snow: 'm', unknown: '?'
};

var queue = [];		// newest payload per key, waiting to be sent
var sending = false;

function send(key, data) {
  queue = queue.filter(function (item) { return item.key !== key; });
  queue.push({ key: key, text: JSON.stringify(data), tries: 0 });
  next();
}

function next() {
  if (sending || !queue.length) return;
  sending = true;
  var item = queue.shift();
  var message = {};
  message[item.key] = item.text;
  Pebble.sendAppMessage(message, function () {
    sending = false;
    next();
  }, function () {
    sending = false;
    var replaced = queue.some(function (other) { return other.key === item.key; });
    if (++item.tries < RETRIES && !replaced) queue.push(item);
    setTimeout(next, 2000);
  });
}

function text(property) {
  var shape = property && (property.longText || property.shortText);
  var value = shape && shape.text || '';
  return value.length > MAX_TEXT ? value.slice(0, MAX_TEXT - 1) + '…' : value;
}

function timestamp(property) {
  return property && property.timestamp ? property.timestamp.value : undefined;
}

function code(name) {
  return CODES[name] || '?';
}

function onWeather(envelope) {
  var place = envelope.instances[0];
  if (!place) return;
  var p = place.properties;
  var data = {
    at: Math.floor(Date.now() / 1000),
    temp: p.temperature && p.temperature.numericValue ? Math.round(p.temperature.numericValue.value) : undefined,
    code: code(text(p.condition_code)),
    sunrise: timestamp(p.sunrise),
    sunset: timestamp(p.sunset)
  };
  var series = p.hourly_condition_code && p.hourly_condition_code.series;
  var names = series && (series.longText || series.shortText);
  if (names && series.start !== undefined && series.stepSec === 3600) {
    var first = Math.max(0, Math.floor((data.at - series.start) / 3600));
    data.start = series.start + first * 3600;
    data.hours = names.values.slice(first, first + MAX_HOURS).map(code).join('');
  }
  send('WEATHER', data);
}

function onEvents(envelope) {
  var now = Date.now() / 1000;
  var events = envelope.instances.map(function (instance) {
    var p = instance.properties;
    return {
      s: timestamp(p.starts_at),
      e: timestamp(p.ends_at),
      t: text(p.name),
      p: text(p.location) || undefined,
      a: p.all_day && p.all_day.boolean && p.all_day.boolean.value ? 1 : undefined
    };
  }).filter(function (event) {
    return event.s !== undefined && !(event.e < now);
  });
  events.sort(function (a, b) { return a.s - b.s; });
  // The plugin only lists what is still to come, the timeline also shows the last hours.
  events = pastEvents(now).concat(events.slice(0, MAX_EVENTS));
  localStorage.setItem('events', JSON.stringify(events));
  send('EVENTS', events);
}

function pastEvents(now) {
  var known = [];
  try {
    known = JSON.parse(localStorage.getItem('events')) || [];
  } catch (e) {
    // nothing stored yet
  }
  return known.filter(function (event) {
    return event.e < now && event.e > now - PAST_SECONDS;
  }).slice(-MAX_PAST);
}

var level;		// last battery level sent

function onPhone(envelope) {
  var p = envelope.instances[0] && envelope.instances[0].properties;
  var value = p && p.battery_level && p.battery_level.numericValue;
  if (!value || value.value === level) return;
  level = value.value;
  send('PHONE', level);
}

function onError(name) {
  return function (error) { console.log(name + ': ' + error.code + ' ' + error.message); };
}

// The settings page talks to this script while it is open, every change shows on the watch at once.
Pebble.addEventListener('configmessage', function (event) {
  var message = event.data || {};
  if (message.type === 'save') {
    localStorage.setItem('settings', JSON.stringify(message.settings));
    send('SETTINGS', message.settings);
  }
  event.respond({ settings: storedSettings() });
});

function storedSettings() {
  try {
    return JSON.parse(localStorage.getItem('settings')) || {};
  } catch (e) {
    return {};
  }
}

Pebble.addEventListener('ready', function () {
  if (localStorage.getItem('settings')) send('SETTINGS', storedSettings());
  Pebble.subscribeToSource({
    category: 'weather',
    item: 'location',
    properties: ['temperature', 'condition_code', 'sunrise', 'sunset', 'hourly_condition_code'],
    limit: 1,
    onData: onWeather,
    onError: onError('weather')
  });
  Pebble.subscribeToSource({
    category: 'calendar',
    item: 'event',
    properties: ['name', 'location', 'starts_at', 'ends_at', 'all_day'],
    limit: 20,
    onData: onEvents,
    onError: onError('calendar')
  });
  Pebble.subscribeToSource({
    category: 'phone',
    item: 'phone_state',
    properties: ['battery_level'],
    limit: 1,
    onData: onPhone,
    onError: onError('phone')
  });
});
