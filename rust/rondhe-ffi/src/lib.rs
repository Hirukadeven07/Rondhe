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
}

impl From<GeoError> for Status {
    fn from(error: GeoError) -> Self {
        match error {
            GeoError::NonFiniteCoordinate => Status::NonFiniteCoordinate,
            GeoError::InvalidDelta => Status::InvalidDelta,
        }
    }
}
