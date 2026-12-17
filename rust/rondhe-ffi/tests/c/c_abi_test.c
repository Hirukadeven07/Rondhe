// Links against the static library through the public header, the same way
// the iOS app does. Run with rust/scripts/test-native-abi.sh.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>

#include "rondhe_ffi.h"

static int failures = 0;

#define CHECK(cond)                                                \
  do {                                                             \
    if (!(cond)) {                                                 \
      fprintf(stderr, "%s:%d: check failed: %s\n", __FILE__, __LINE__, #cond); \
      failures++;                                                  \
    }                                                              \
  } while (0)

int main(void) {
  RondheRegion out = {0};

  CHECK(rondhe_region_around(6.9271, 79.8612, 0.02, &out) == RONDHE_STATUS_OK);
  CHECK(out.latitude == 6.9271 && out.longitude == 79.8612);
  CHECK(out.latitude_delta == 0.02 && out.longitude_delta == 0.02);

  CHECK(rondhe_region_around(95.0, 190.0, 400.0, &out) == RONDHE_STATUS_OK);
  CHECK(out.latitude == 90.0 && out.longitude == -170.0);
  CHECK(out.latitude_delta == 180.0 && out.longitude_delta == 360.0);

  RondheRegion untouched = {1, 2, 3, 4};
  CHECK(rondhe_region_around(NAN, 0, 0.02, &untouched) == RONDHE_STATUS_NON_FINITE_COORDINATE);
  CHECK(untouched.latitude == 1 && untouched.longitude_delta == 4);
  CHECK(rondhe_region_around(0, INFINITY, 0.02, &out) == RONDHE_STATUS_NON_FINITE_COORDINATE);
  CHECK(rondhe_region_around(0, 0, 0, &out) == RONDHE_STATUS_INVALID_DELTA);
  CHECK(rondhe_region_around(0, 0, 0.02, NULL) == RONDHE_STATUS_INVALID_OUTPUT);

  if (failures) {
    fprintf(stderr, "C ABI test: %d failure(s)\n", failures);
    return EXIT_FAILURE;
  }
  printf("C ABI test: ok\n");
  return EXIT_SUCCESS;
}
