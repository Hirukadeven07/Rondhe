//! JNI entry points for Kotlin.
//!
//! The Kotlin side is `expo.modules.rondhecore.RondheCoreNative`:
//!
//! ```kotlin
//! object RondheCoreNative {
//!   init { System.loadLibrary("rondhe_ffi") }
//!   @JvmStatic external fun regionAround(latitude: Double, longitude: Double, delta: Double, out: DoubleArray): Int
//! }
//! ```
//!
//! Results go into a caller-owned `DoubleArray` and the status comes back as
//! an `Int`, so no Java objects are allocated or thrown from Rust.

use jni::EnvUnowned;
use jni::objects::{JClass, JDoubleArray};
use jni::sys::{jdouble, jint};
use rondhe_core::geo::{Coordinate, region_around};

use crate::Status;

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
