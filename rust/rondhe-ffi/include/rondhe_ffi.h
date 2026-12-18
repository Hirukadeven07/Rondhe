// C interface to the Rondhe Rust core (rust/rondhe-ffi/src/c_abi.rs).
// Hand-written; tests/c/c_abi_test.c compiles against it and checks it
// against the built library, so a mismatch fails CI.

#ifndef RONDHE_FFI_H
#define RONDHE_FFI_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

// Status codes, shared with the JNI entry points.
#define RONDHE_STATUS_OK 0
#define RONDHE_STATUS_NON_FINITE_COORDINATE 1
#define RONDHE_STATUS_INVALID_DELTA 2
#define RONDHE_STATUS_INVALID_OUTPUT 3
#define RONDHE_STATUS_INVALID_LEVEL 4
#define RONDHE_STATUS_INVALID_WEIGHT 5
#define RONDHE_STATUS_INVALID_INPUT 6

// Most stops rondhe_plan_wander returns; the size its output must have.
#define RONDHE_MAX_WANDER_STOPS 10

typedef struct RondheRegion {
  double latitude;
  double longitude;
  double latitude_delta;
  double longitude_delta;
} RondheRegion;

// Writes the region centred on (latitude, longitude), delta degrees across,
// to *out and returns RONDHE_STATUS_OK. Latitude is clamped to the poles,
// longitude wrapped into [-180, 180), the delta capped at the whole globe.
// On any other status *out is left untouched.
int32_t rondhe_region_around(double latitude, double longitude, double delta, RondheRegion *out);

// Plans the stops of a walk from start to end. `candidates` holds
// `candidate_count` triples of [latitude, longitude, weight] (it may be NULL
// when the count is 0). `level` runs from 0 (no stops) to 1 (properly lost).
// Writes the chosen candidate indices, in walking order, to `out`, which must
// hold at least RONDHE_MAX_WANDER_STOPS entries, writes their number to
// *out_len, and returns RONDHE_STATUS_OK. On any other status `out` and
// *out_len are left untouched.
int32_t rondhe_plan_wander(double start_latitude, double start_longitude, double end_latitude,
                           double end_longitude, const double *candidates, size_t candidate_count,
                           double level, uint32_t *out, size_t out_capacity, size_t *out_len);

#ifdef __cplusplus
}
#endif

#endif  // RONDHE_FFI_H
