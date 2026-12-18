//! Picks the interesting stops a walk takes in on its way to the
//! destination. Port of `src/lib/wander.ts`.

use std::cmp::Ordering;
use std::fmt;

use crate::geo::{Coordinate, haversine};

/// A place the walk could pass.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Candidate {
    /// Where it is.
    pub coordinate: Coordinate,
    /// How much it is worth a detour; higher is better. Must be positive.
    pub weight: f64,
}

/// Most stops a single walk takes in, at the highest level.
pub const MAX_WANDER_STOPS: usize = 10;

/// Extra walking allowed at level 1 for a short trip, in metres.
pub const MIN_DETOUR_METERS: f64 = 1500.0;

/// Stops closer than this to each other, or to the start or end, are skipped.
pub const MIN_SPACING_METERS: f64 = 80.0;

/// Why a walk could not be planned.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum WanderError {
    /// A latitude or longitude was NaN or infinite.
    NonFiniteCoordinate,
    /// The level was NaN or outside [0, 1].
    InvalidLevel,
    /// A weight was NaN, infinite, zero or negative.
    InvalidWeight,
}

impl fmt::Display for WanderError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            WanderError::NonFiniteCoordinate => f.write_str("coordinate must be finite"),
            WanderError::InvalidLevel => f.write_str("level must be between 0 and 1"),
            WanderError::InvalidWeight => f.write_str("weight must be a positive number"),
        }
    }
}

impl std::error::Error for WanderError {}

/// A point of the walk so far.
#[derive(Clone, Copy)]
enum Stop {
    Start,
    End,
    Candidate(usize),
}

/// The stops to visit between `start` and `end`, as indices into
/// `candidates`, in the order they are walked.
///
/// `level` runs from 0 (go straight there: no stops) to 1 (properly lost).
/// It sets both the extra distance allowed, `level * max(direct, 1500 m)`,
/// and the number of stops, `ceil(level * 10)`. Candidates are taken by
/// weight, highest first, and among equal weights by how little they bend
/// the walk; each goes into the cheapest gap in the walk so far if the extra
/// distance still fits the budget.
pub fn plan(
    start: Coordinate,
    end: Coordinate,
    candidates: &[Candidate],
    level: f64,
) -> Result<Vec<usize>, WanderError> {
    if !start.is_finite() || !end.is_finite() {
        return Err(WanderError::NonFiniteCoordinate);
    }
    if !(0.0..=1.0).contains(&level) {
        return Err(WanderError::InvalidLevel);
    }
    for candidate in candidates {
        if !candidate.coordinate.is_finite() {
            return Err(WanderError::NonFiniteCoordinate);
        }
        if !candidate.weight.is_finite() || candidate.weight <= 0.0 {
            return Err(WanderError::InvalidWeight);
        }
    }

    // level is in [0, 1], so this is 0..=10 and the cast is exact.
    let max_stops = ((level * MAX_WANDER_STOPS as f64).ceil() as usize).min(MAX_WANDER_STOPS);
    if max_stops == 0 {
        return Ok(Vec::new());
    }

    let direct = haversine(start, end);
    let budget = level * direct.max(MIN_DETOUR_METERS);

    // How far each candidate bends the direct walk; outside the budget it
    // can never fit, so it is dropped up front.
    let mut ranked: Vec<(usize, f64, f64)> = candidates
        .iter()
        .enumerate()
        .map(|(index, c)| {
            let excess = haversine(start, c.coordinate) + haversine(c.coordinate, end) - direct;
            (index, c.weight, excess)
        })
        .filter(|&(_, _, excess)| excess <= budget)
        .collect();
    ranked.sort_by(|a, b| {
        b.1.partial_cmp(&a.1)
            .unwrap_or(Ordering::Equal)
            .then(a.2.partial_cmp(&b.2).unwrap_or(Ordering::Equal))
            .then(a.0.cmp(&b.0))
    });

    let at = |stop: Stop| match stop {
        Stop::Start => start,
        Stop::End => end,
        Stop::Candidate(i) => candidates[i].coordinate,
    };
    let mut path = vec![Stop::Start, Stop::End];
    let mut used = 0.0;

    for (index, _, _) in ranked {
        if path.len() - 2 >= max_stops {
            break;
        }
        let candidate = candidates[index].coordinate;
        if path
            .iter()
            .any(|&stop| haversine(at(stop), candidate) < MIN_SPACING_METERS)
        {
            continue;
        }

        let mut best_gap = 0;
        let mut best_extra = f64::INFINITY;
        for gap in 0..path.len() - 1 {
            let from = at(path[gap]);
            let to = at(path[gap + 1]);
            let extra = haversine(from, candidate) + haversine(candidate, to) - haversine(from, to);
            if extra < best_extra {
                best_extra = extra;
                best_gap = gap;
            }
        }
        if used + best_extra > budget {
            continue;
        }

        path.insert(best_gap + 1, Stop::Candidate(index));
        used += best_extra;
    }

    Ok(path
        .into_iter()
        .filter_map(|stop| match stop {
            Stop::Candidate(i) => Some(i),
            _ => None,
        })
        .collect())
}
