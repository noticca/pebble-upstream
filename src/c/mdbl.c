#include <pebble.h>

int main(void) {
  Window *w = window_create();
  window_stack_push(w, true);

  // The default 32 kB for the JavaScript engine is too small for this face.
  ModdableCreationRecord creation = {
    .recordSize = sizeof(creation),
    .stack = 5120,
    .slot = 34816,
    .chunk = 15360,
    .fxBuildFFI = fxBuildFFI,   // for the functions listed in manifest.json
#ifdef PBL_DEBUG
    .flags = kModdableCreationFlagDebug,
#endif
  };
  moddable_createMachine(&creation);

  window_destroy(w);

  return 0;
}
