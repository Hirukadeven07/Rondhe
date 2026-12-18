//! Where the walker is along the route line. Port of `src/lib/route.ts`.

use std::fmt;

use crate::geo::{Coordinate, EARTH_RADIUS_METERS, haversine};

/// The point on a route line nearest the walker.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Progress {
    /// Metres walked along the line, up to the point nearest the walker.
    pub distance_along: f64,
    /// Metres from the walker to that nearest point.
    pub distance_from_route: f64,
    /// Index of the segment (from point `segment` to `segment + 1`) it lies on.
    pub segment: usize,
}

/// Why progress could not be measured.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum RouteError {
    /// The line had no points.
    EmptyLine,
    /// A latitude or longitude was NaN or infinite.
    NonFiniteCoordinate,
    /// The segment hint was past the last segment.
    InvalidSegment,
}

impl fmt::Display for RouteError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            RouteError::EmptyLine => f.write_str("line must have at least one point"),
            RouteError::NonFiniteCoordinate => f.write_str("coordinate must be finite"),
            RouteError::InvalidSegment => f.write_str("segment hint is outside the line"),
        }
    }
}

impl std::error::Error for RouteError {}

/// Running length of the line at each of its points, in metres.
pub fn cumulative_distances(line: &[Coordinate]) -> Result<Vec<f64>, RouteError> {
    if line.iter().any(|c| !c.is_finite()) {
        return Err(RouteError::NonFiniteCoordinate);
    }
    let mut total = 0.0;
    Ok(line
        .iter()
        .enumerate()
        .map(|(i, &c)| {
            if i > 0 {
                total += haversine(line[i - 1], c);
            }
            total
        })
        .collect())
}

/// The point on `line` nearest `position`, searching from segment
/// `from_segment` onwards so a route that doubles back on itself does not
/// jump the walker back to an earlier pass. Among segments that come within
/// a metre of the nearest, the earliest wins.
///
/// Distances within a segment use a flat projection around the walker,
/// accurate to well under a metre over a city block.
pub fn progress_along(
    line: &[Coordinate],
    position: Coordinate,
    from_segment: usize,
) -> Result<Progress, RouteError> {
    if line.is_empty() {
        return Err(RouteError::EmptyLine);
    }
    if !position.is_finite() {
        return Err(RouteError::NonFiniteCoordinate);
    }
    if from_segment > line.len().saturating_sub(2) {
        return Err(RouteError::InvalidSegment);
    }
    let lengths = cumulative_distances(line)?;

    if line.len() == 1 {
        return Ok(Progress {
            distance_along: 0.0,
            distance_from_route: haversine(line[0], position),
            segment: 0,
        });
    }

    // Metres east and north of the walker.
    let meters_per_degree = EARTH_RADIUS_METERS * std::f64::consts::PI / 180.0;
    let cos_lat = (position.latitude * std::f64::consts::PI / 180.0).cos();
    let project = |c: Coordinate| {
        (
            (c.longitude - position.longitude) * meters_per_degree * cos_lat,
            (c.latitude - position.latitude) * meters_per_degree,
        )
    };

    let mut best: Option<Progress> = None;
    for segment in from_segment..line.len() - 1 {
        let (ax, ay) = project(line[segment]);
        let (bx, by) = project(line[segment + 1]);
        let (dx, dy) = (bx - ax, by - ay);
        let length_squared = dx * dx + dy * dy;
        let t = if length_squared == 0.0 {
            0.0
        } else {
            (-(ax * dx + ay * dy) / length_squared).clamp(0.0, 1.0)
        };
        let (px, py) = (ax + t * dx, ay + t * dy);
        let distance_from_route = (px * px + py * py).sqrt();
        if best.is_none_or(|b| distance_from_route < b.distance_from_route - 1.0) {
            let segment_length = lengths[segment + 1] - lengths[segment];
            best = Some(Progress {
                distance_along: lengths[segment] + t * segment_length,
                distance_from_route,
                segment,
            });
        }
    }
    // The line has at least two points here, so the loop ran.
    Ok(best.expect("at least one segment"))
}
