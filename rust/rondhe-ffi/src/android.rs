//! JNI entry points for Kotlin.
//!
//! The Kotlin side is `expo.modules.rondhecore.RondheCoreNative`:
//!
//! ```kotlin
//! object RondheCoreNative {
//!   init { System.loadLibrary("rondhe_ffi") }
//!   @JvmStatic external fun regionAround(latitude: Double, longitude: Double, delta: Double, out: DoubleArray): Int
//!   @JvmStatic external fun planWander(
//!     startLatitude: Double, startLongitude: Double, endLatitude: Double, endLongitude: Double,
//!     candidates: DoubleArray, level: Double, out: IntArray, outLength: IntArray,
//!   ): Int
//! }
//! ```
//!
//! Results go into a caller-owned `DoubleArray` and the status comes back as
//! an `Int`, so no Java objects are allocated or thrown from Rust.

use jni::EnvUnowned;
use jni::objects::{JClass, JDoubleArray, JIntArray};
use jni::sys::{jdouble, jint};
use rondhe_core::geo::{Coordinate, region_around};
use rondhe_core::wander::{self, MAX_WANDER_STOPS};

use crate::{Status, unpack_candidates};

/// `RondheCoreNative.regionAround(latitude, longitude, delta, out)`.
///
/// Writes `[latitude, longitude, latitudeDelta, longitudeDelta]` into `out`
/// (which must hold at least 4 doubles) and returns a [`Status`] code.
#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_rondhecore_RondheCoreNative_regionAround<'caller>(
    mut unowned_env: EnvUnowned<'caller>,
    _class: JClass<'caller>,
    latitude: jdouble,
    longitude: jdouble,
    delta: jdouble,
    out: JDoubleArray<'caller>,
) -> jint {
    unowned_env
        .with_env(|env| -> jni::errors::Result<jint> {
            if out.is_null() || out.len(env)? < 4 {
                return Ok(Status::InvalidOutput as jint);
            }
            let region = match region_around(
                Coordinate {
                    latitude,
                    longitude,
                },
                Some(delta),
            ) {
                Ok(region) => region,
                Err(error) => return Ok(Status::from(error) as jint),
            };
            let values = [
                region.latitude,
                region.longitude,
                region.latitude_delta,
                region.longitude_delta,
            ];
            out.set_region(env, 0, &values)?;
            Ok(Status::Ok as jint)
        })
        // A JNI failure leaves a pending Java exception, which Kotlin sees
        // as soon as this returns; the default value is never read.
        .resolve::<jni::errors::ThrowRuntimeExAndDefault>()
}

/// `RondheCoreNative.planWander(startLatitude, startLongitude, endLatitude,
/// endLongitude, candidates, level, out, outLength)`.
///
/// `candidates` holds `[latitude, longitude, weight]` triples. Writes the
/// chosen candidate indices, in walking order, into `out` (which must hold
/// at least `MAX_WANDER_STOPS` ints) and their number into `outLength[0]`,
/// and returns a [`Status`] code.
#[unsafe(no_mangle)]
#[allow(clippy::too_many_arguments)]
pub extern "system" fn Java_expo_modules_rondhecore_RondheCoreNative_planWander<'caller>(
    mut unowned_env: EnvUnowned<'caller>,
    _class: JClass<'caller>,
    start_latitude: jdouble,
    start_longitude: jdouble,
    end_latitude: jdouble,
    end_longitude: jdouble,
    candidates: JDoubleArray<'caller>,
    level: jdouble,
    out: JIntArray<'caller>,
    out_length: JIntArray<'caller>,
) -> jint {
    unowned_env
        .with_env(|env| -> jni::errors::Result<jint> {
            if out.is_null()
                || out_length.is_null()
                || out.len(env)? < MAX_WANDER_STOPS
                || out_length.len(env)? < 1
            {
                return Ok(Status::InvalidOutput as jint);
            }
            if candidates.is_null() {
                return Ok(Status::InvalidInput as jint);
            }
            let mut flat = vec![0.0; candidates.len(env)?];
            candidates.get_region(env, 0, &mut flat)?;
            let Some(candidates) = unpack_candidates(&flat) else {
                return Ok(Status::InvalidInput as jint);
            };
            let start = Coordinate {
                latitude: start_latitude,
                longitude: start_longitude,
            };
            let end = Coordinate {
                latitude: end_latitude,
                longitude: end_longitude,
            };
            let stops = match wander::plan(start, end, &candidates, level) {
                Ok(stops) => stops,
                Err(error) => return Ok(Status::from(error) as jint),
            };
            // A Java array holds at most i32::MAX elements, so every index fits.
            let stops: Vec<jint> = stops.into_iter().map(|i| i as jint).collect();
            out.set_region(env, 0, &stops)?;
            out_length.set_region(env, 0, &[stops.len() as jint])?;
            Ok(Status::Ok as jint)
        })
        .resolve::<jni::errors::ThrowRuntimeExAndDefault>()
}
