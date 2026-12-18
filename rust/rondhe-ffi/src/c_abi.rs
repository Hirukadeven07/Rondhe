//! C ABI for Swift. Keep in sync with `include/rondhe_ffi.h`; the C test in
//! `tests/c/` compiles against that header and fails if they drift.

use rondhe_core::geo::{Coordinate, region_around};
use rondhe_core::wander::{self, MAX_WANDER_STOPS};

use crate::{Status, unpack_candidates};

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

/// Plans the stops of a walk from start to end (see `wander::plan` in
/// rondhe-core). `candidates` holds `candidate_count` triples of
/// `[latitude, longitude, weight]`. Writes the chosen candidate indices, in
/// walking order, to `out` and their number to `out_len`, and returns
/// [`Status::Ok`]. On any other status `out` and `out_len` are left
/// untouched.
///
/// # Safety
///
/// `candidates` must be null (only when `candidate_count` is 0) or point to
/// `3 * candidate_count` readable doubles. `out` must be null or point to
/// `out_capacity` writable `u32`s, and `out_len` null or point to one
/// writable `usize`.
#[unsafe(no_mangle)]
#[allow(clippy::too_many_arguments)]
pub unsafe extern "C" fn rondhe_plan_wander(
    start_latitude: f64,
    start_longitude: f64,
    end_latitude: f64,
    end_longitude: f64,
    candidates: *const f64,
    candidate_count: usize,
    level: f64,
    out: *mut u32,
    out_capacity: usize,
    out_len: *mut usize,
) -> i32 {
    if out.is_null() || out_len.is_null() || out_capacity < MAX_WANDER_STOPS {
        return Status::InvalidOutput as i32;
    }
    if u32::try_from(candidate_count).is_err() {
        return Status::InvalidInput as i32;
    }
    let flat: &[f64] = if candidate_count == 0 {
        &[]
    } else if candidates.is_null() {
        return Status::InvalidInput as i32;
    } else {
        let Some(len) = candidate_count.checked_mul(3) else {
            return Status::InvalidInput as i32;
        };
        // SAFETY: non-null checked above; length is the caller's contract.
        unsafe { std::slice::from_raw_parts(candidates, len) }
    };
    let Some(candidates) = unpack_candidates(flat) else {
        return Status::InvalidInput as i32;
    };
    let start = Coordinate {
        latitude: start_latitude,
        longitude: start_longitude,
    };
    let end = Coordinate {
        latitude: end_latitude,
        longitude: end_longitude,
    };
    match wander::plan(start, end, &candidates, level) {
        Ok(stops) => {
            // SAFETY: non-null checked above; out_capacity >= MAX_WANDER_STOPS
            // >= stops.len(), and validity is the caller's contract.
            let out = unsafe { std::slice::from_raw_parts_mut(out, out_capacity) };
            for (slot, &stop) in out.iter_mut().zip(&stops) {
                // Every index is below candidate_count, checked to fit a u32.
                *slot = stop as u32;
            }
            // SAFETY: as above.
            unsafe { out_len.write(stops.len()) };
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

    // Two candidates on the way north; the far one is out of reach.
    const CANDIDATES: [f64; 6] = [6.9048, 79.8552, 3.0, 6.905, 79.88, 5.0];

    #[test]
    fn plans_a_wander() {
        let mut out = [u32::MAX; MAX_WANDER_STOPS];
        let mut len = usize::MAX;
        let status = unsafe {
            rondhe_plan_wander(
                6.9,
                79.855,
                6.91,
                79.855,
                CANDIDATES.as_ptr(),
                2,
                0.5,
                out.as_mut_ptr(),
                out.len(),
                &mut len,
            )
        };
        assert_eq!(status, Status::Ok as i32);
        assert_eq!(&out[..len], &[0]);
    }

    #[test]
    fn rejects_bad_wander_buffers() {
        let mut out = [0u32; MAX_WANDER_STOPS];
        let mut len = 0usize;
        let short = unsafe {
            rondhe_plan_wander(
                0.0,
                0.0,
                0.0,
                0.0,
                CANDIDATES.as_ptr(),
                2,
                0.5,
                out.as_mut_ptr(),
                MAX_WANDER_STOPS - 1,
                &mut len,
            )
        };
        assert_eq!(short, Status::InvalidOutput as i32);
        let null_input = unsafe {
            rondhe_plan_wander(
                0.0,
                0.0,
                0.0,
                0.0,
                std::ptr::null(),
                2,
                0.5,
                out.as_mut_ptr(),
                out.len(),
                &mut len,
            )
        };
        assert_eq!(null_input, Status::InvalidInput as i32);
        let bad_level = unsafe {
            rondhe_plan_wander(
                0.0,
                0.0,
                0.0,
                0.0,
                std::ptr::null(),
                0,
                2.0,
                out.as_mut_ptr(),
                out.len(),
                &mut len,
            )
        };
        assert_eq!(bad_level, Status::InvalidLevel as i32);
    }
}
