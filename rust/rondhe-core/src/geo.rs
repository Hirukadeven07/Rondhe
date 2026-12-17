//! Map region math. Port of `src/lib/geo.ts`.

use std::fmt;

/// A point on the globe, in degrees.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Coordinate {
    /// Degrees north of the equator, -90 to 90.
    pub latitude: f64,
    /// Degrees east of Greenwich, -180 (inclusive) to 180 (exclusive).
    pub longitude: f64,
}

/// The part of the map to show: a centre and how many degrees it spans.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Region {
    /// Latitude of the centre.
    pub latitude: f64,
    /// Longitude of the centre.
    pub longitude: f64,
    /// Degrees of latitude the region spans.
    pub latitude_delta: f64,
    /// Degrees of longitude the region spans.
    pub longitude_delta: f64,
}

/// The span used when the caller does not ask for one.
pub const DEFAULT_DELTA: f64 = 0.02;

/// Shown until the user's location is known, or if they decline location access.
pub const FALLBACK_REGION: Region = Region {
    latitude: 37.3349,
    longitude: -122.009,
    latitude_delta: 0.05,
    longitude_delta: 0.05,
};

/// Why a region could not be built.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum GeoError {
    /// The latitude or longitude was NaN or infinite.
    NonFiniteCoordinate,
    /// The delta was NaN, infinite, zero or negative.
    InvalidDelta,
}

impl fmt::Display for GeoError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            GeoError::NonFiniteCoordinate => f.write_str("coordinate must be finite"),
            GeoError::InvalidDelta => f.write_str("delta must be a positive number"),
        }
    }
}

impl std::error::Error for GeoError {}

/// Into [-180, 180). In-range values are returned untouched: the modulo
/// arithmetic would otherwise add float noise (-122.009 -> -122.00900000000001).
fn wrap_longitude(longitude: f64) -> f64 {
    if (-180.0..180.0).contains(&longitude) {
        longitude
    } else {
        // `%` on f64 is a truncated remainder, the same as JavaScript's `%`,
        // so this matches the TypeScript version bit for bit.
        (((longitude + 180.0) % 360.0) + 360.0) % 360.0 - 180.0
    }
}

/// A map region centred on `coordinate`, `delta` degrees across
/// ([`DEFAULT_DELTA`] when `None`).
///
/// Latitude is clamped to the poles, longitude wrapped into [-180, 180), and
/// the delta capped at the whole globe.
pub fn region_around(coordinate: Coordinate, delta: Option<f64>) -> Result<Region, GeoError> {
    let Coordinate {
        latitude,
        longitude,
    } = coordinate;
    if !latitude.is_finite() || !longitude.is_finite() {
        return Err(GeoError::NonFiniteCoordinate);
    }
    let delta = delta.unwrap_or(DEFAULT_DELTA);
    if !delta.is_finite() || delta <= 0.0 {
        return Err(GeoError::InvalidDelta);
    }

    Ok(Region {
        latitude: latitude.clamp(-90.0, 90.0),
        longitude: wrap_longitude(longitude),
        latitude_delta: delta.min(180.0),
        longitude_delta: delta.min(360.0),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fallback_region_is_already_normalised() {
        let centre = Coordinate {
            latitude: FALLBACK_REGION.latitude,
            longitude: FALLBACK_REGION.longitude,
        };
        assert_eq!(
            region_around(centre, Some(FALLBACK_REGION.latitude_delta)),
            Ok(FALLBACK_REGION)
        );
    }

    #[test]
    fn in_range_longitude_is_untouched() {
        assert_eq!(wrap_longitude(-122.009).to_bits(), (-122.009f64).to_bits());
    }
}
