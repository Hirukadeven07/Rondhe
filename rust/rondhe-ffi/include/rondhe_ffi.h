// C interface to the Rondhe Rust core (rust/rondhe-ffi/src/c_abi.rs).
// Hand-written; tests/c/c_abi_test.c compiles against it and checks it
// against the built library, so a mismatch fails CI.

#ifndef RONDHE_FFI_H
#define RONDHE_FFI_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

// Status codes, shared with the JNI entry points.
#define RONDHE_STATUS_OK 0
#define RONDHE_STATUS_NON_FINITE_COORDINATE 1
#define RONDHE_STATUS_INVALID_DELTA 2
#define RONDHE_STATUS_INVALID_OUTPUT 3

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

#ifdef __cplusplus
}
#endif

#endif  // RONDHE_FFI_H
