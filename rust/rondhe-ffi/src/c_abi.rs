//! C ABI for Swift. Keep in sync with `include/rondhe_ffi.h`; the C test in
//! `tests/c/` compiles against that header and fails if they drift.

use rondhe_core::geo::{Coordinate, region_around};

use crate::Status;

/// `RondheRegion` in the header.
#[repr(C)]
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct RondheRegion {
    /// Latitude of the centre.
    pub latitude: f64,
    /// Longitude of the centre.
    pub longitude: f64,
    /// Degrees of latitude the region spans.
    pub latitude_delta: f64,
    /// Degrees of longitude the region spans.
    pub longitude_delta: f64,
}

/// Writes the region centred on (`latitude`, `longitude`), `delta` degrees
/// across, to `out` and returns [`Status::Ok`]. On any other status `out` is
/// left untouched.
///
/// # Safety
///
/// `out` must be null or point to memory valid for writing one `RondheRegion`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rondhe_region_around(
    latitude: f64,
    longitude: f64,
    delta: f64,
    out: *mut RondheRegion,
) -> i32 {
    if out.is_null() {
        return Status::InvalidOutput as i32;
    }
    match region_around(
        Coordinate {
            latitude,
            longitude,
        },
        Some(delta),
    ) {
        Ok(region) => {
            let region = RondheRegion {
                latitude: region.latitude,
                longitude: region.longitude,
                latitude_delta: region.latitude_delta,
                longitude_delta: region.longitude_delta,
            };
            // SAFETY: non-null checked above; validity is the caller's contract.
            unsafe { out.write(region) };
            Status::Ok as i32
        }
        Err(error) => Status::from(error) as i32,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_the_region_on_success() {
        let mut out = RondheRegion::default();
        let status = unsafe { rondhe_region_around(0.0, 190.0, 0.02, &mut out) };
        assert_eq!(status, Status::Ok as i32);
        assert_eq!(
            out,
            RondheRegion {
                latitude: 0.0,
                longitude: -170.0,
                latitude_delta: 0.02,
                longitude_delta: 0.02
            }
        );
    }

    #[test]
    fn leaves_output_untouched_on_error() {
        let mut out = RondheRegion::default();
        let status = unsafe { rondhe_region_around(f64::NAN, 0.0, 0.02, &mut out) };
        assert_eq!(status, Status::NonFiniteCoordinate as i32);
        assert_eq!(out, RondheRegion::default());

        let status = unsafe { rondhe_region_around(0.0, 0.0, 0.0, &mut out) };
        assert_eq!(status, Status::InvalidDelta as i32);
    }

    #[test]
    fn rejects_a_null_output() {
        let status = unsafe { rondhe_region_around(0.0, 0.0, 0.02, std::ptr::null_mut()) };
        assert_eq!(status, Status::InvalidOutput as i32);
    }
}
