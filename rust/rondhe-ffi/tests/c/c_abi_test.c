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

  // Two candidates on a walk north; the second is too far off to visit.
  const double candidates[] = {6.9048, 79.8552, 3.0, 6.905, 79.88, 5.0};
  uint32_t stops[RONDHE_MAX_WANDER_STOPS];
  size_t stop_count = 99;
  CHECK(rondhe_plan_wander(6.9, 79.855, 6.91, 79.855, candidates, 2, 0.5, stops,
                           RONDHE_MAX_WANDER_STOPS, &stop_count) == RONDHE_STATUS_OK);
  CHECK(stop_count == 1 && stops[0] == 0);
  CHECK(rondhe_plan_wander(6.9, 79.855, 6.91, 79.855, NULL, 0, 1.0, stops,
                           RONDHE_MAX_WANDER_STOPS, &stop_count) == RONDHE_STATUS_OK);
  CHECK(stop_count == 0);

  stop_count = 99;
  CHECK(rondhe_plan_wander(6.9, 79.855, 6.91, 79.855, candidates, 2, 0.5, stops,
                           RONDHE_MAX_WANDER_STOPS - 1, &stop_count) == RONDHE_STATUS_INVALID_OUTPUT);
  CHECK(stop_count == 99);
  CHECK(rondhe_plan_wander(6.9, 79.855, 6.91, 79.855, candidates, 2, 0.5, stops,
                           RONDHE_MAX_WANDER_STOPS, NULL) == RONDHE_STATUS_INVALID_OUTPUT);
  CHECK(rondhe_plan_wander(6.9, 79.855, 6.91, 79.855, NULL, 2, 0.5, stops,
                           RONDHE_MAX_WANDER_STOPS, &stop_count) == RONDHE_STATUS_INVALID_INPUT);
  CHECK(rondhe_plan_wander(NAN, 79.855, 6.91, 79.855, candidates, 2, 0.5, stops,
                           RONDHE_MAX_WANDER_STOPS, &stop_count) == RONDHE_STATUS_NON_FINITE_COORDINATE);
  CHECK(rondhe_plan_wander(6.9, 79.855, 6.91, 79.855, candidates, 2, 1.5, stops,
                           RONDHE_MAX_WANDER_STOPS, &stop_count) == RONDHE_STATUS_INVALID_LEVEL);
  const double weightless[] = {6.905, 79.855, 0.0};
  CHECK(rondhe_plan_wander(6.9, 79.855, 6.91, 79.855, weightless, 1, 0.5, stops,
                           RONDHE_MAX_WANDER_STOPS, &stop_count) == RONDHE_STATUS_INVALID_WEIGHT);
  CHECK(stop_count == 99);

  if (failures) {
    fprintf(stderr, "C ABI test: %d failure(s)\n", failures);
    return EXIT_FAILURE;
  }
  printf("C ABI test: ok\n");
  return EXIT_SUCCESS;
}
