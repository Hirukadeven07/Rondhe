//! The native boundary of `rondhe-core`.
//!
//! - [`c_abi`]: plain C functions, linked into the iOS app as a static
//!   library and called from Swift through `include/rondhe_ffi.h`.
//! - [`android`]: JNI entry points, loaded by Kotlin with
//!   `System.loadLibrary("rondhe_ffi")`.
//!
//! Both share the status codes in [`Status`], so the native modules map
//! errors the same way on each platform.

#[cfg(not(target_os = "ios"))]
pub mod android;
pub mod c_abi;

use rondhe_core::geo::GeoError;
use rondhe_core::wander::WanderError;

/// Result codes returned across the boundary. Mirrored in
/// `include/rondhe_ffi.h` and in the Kotlin and Swift modules.
#[repr(i32)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Status {
    /// Success: the output was written.
    Ok = 0,
    /// A coordinate was NaN or infinite.
    NonFiniteCoordinate = 1,
    /// The delta was NaN, infinite, zero or negative.
    InvalidDelta = 2,
    /// The caller passed a null or too-short output buffer.
    InvalidOutput = 3,
    /// The wander level was NaN or outside [0, 1].
    InvalidLevel = 4,
    /// A candidate weight was NaN, infinite, zero or negative.
    InvalidWeight = 5,
    /// The caller passed a null or malformed input buffer.
    InvalidInput = 6,
}

impl From<GeoError> for Status {
    fn from(error: GeoError) -> Self {
        match error {
            GeoError::NonFiniteCoordinate => Status::NonFiniteCoordinate,
            GeoError::InvalidDelta => Status::InvalidDelta,
        }
    }
}

impl From<WanderError> for Status {
    fn from(error: WanderError) -> Self {
        match error {
            WanderError::NonFiniteCoordinate => Status::NonFiniteCoordinate,
            WanderError::InvalidLevel => Status::InvalidLevel,
            WanderError::InvalidWeight => Status::InvalidWeight,
        }
    }
}

/// Unpacks `[latitude, longitude, weight]` triples, the layout both
/// boundaries use for wander candidates. `None` if the length is not a
/// multiple of three.
pub(crate) fn unpack_candidates(flat: &[f64]) -> Option<Vec<rondhe_core::wander::Candidate>> {
    if flat.len() % 3 != 0 {
        return None;
    }
    Some(
        flat.chunks_exact(3)
            .map(|c| rondhe_core::wander::Candidate {
                coordinate: rondhe_core::geo::Coordinate {
                    latitude: c[0],
                    longitude: c[1],
                },
                weight: c[2],
            })
            .collect(),
    )
}
