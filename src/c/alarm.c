#include <pebble.h>

// The next enabled alarm of the watch in epoch seconds, 0 without one. Called from JavaScript.
uint32_t nextAlarm(void) {
  time_t next = 0;
  return alarm_service_peek_next(&next) ? (uint32_t)next : 0;
}
