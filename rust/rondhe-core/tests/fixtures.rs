//! Runs the shared cases in `fixtures/`, the same files the TypeScript tests
//! use, so the two implementations cannot drift apart.

use rondhe_core::geo::{Coordinate, distance_meters, region_around};
use rondhe_core::route;
use rondhe_core::wander::{self, Candidate};
use serde_json::Value;

const FIXTURE: &str = include_str!("../../../fixtures/geo/region-around.json");

/// JSON has no NaN or Infinity, so the fixture spells them as strings.
fn num(value: &Value) -> f64 {
    match value {
        Value::Number(n) => n.as_f64().expect("number fits in f64"),
        Value::String(s) => s.parse().expect("numeric string"),
        other => panic!("expected a number, got {other}"),
    }
}

fn coordinate(case: &Value) -> Coordinate {
    Coordinate {
        latitude: num(&case["coordinate"]["latitude"]),
        longitude: num(&case["coordinate"]["longitude"]),
    }
}

fn delta(case: &Value) -> Option<f64> {
    match &case["delta"] {
        Value::Null => None,
        other => Some(num(other)),
    }
}

fn fixture() -> Value {
    serde_json::from_str(FIXTURE).expect("fixture is valid JSON")
}

fn assert_close(name: &str, field: &str, actual: f64, expected: f64) {
    assert!(
        (actual - expected).abs() < 1e-9,
        "{name}: {field} was {actual}, expected {expected}"
    );
}

#[test]
fn region_around_matches_shared_cases() {
    let fixture = fixture();
    let cases = fixture["cases"].as_array().expect("cases array");
    assert!(!cases.is_empty());

    for case in cases {
        let name = case["name"].as_str().unwrap();
        let region = region_around(coordinate(case), delta(case))
            .unwrap_or_else(|e| panic!("{name}: unexpected error {e}"));
        let expected = &case["expected"];

        assert_close(
            name,
            "latitude",
            region.latitude,
            num(&expected["latitude"]),
        );
        assert_close(
            name,
            "longitude",
            region.longitude,
            num(&expected["longitude"]),
        );
        assert_close(
            name,
            "latitudeDelta",
            region.latitude_delta,
            num(&expected["latitudeDelta"]),
        );
        assert_close(
            name,
            "longitudeDelta",
            region.longitude_delta,
            num(&expected["longitudeDelta"]),
        );
    }
}

#[test]
fn region_around_rejects_shared_error_cases() {
    let fixture = fixture();
    let cases = fixture["errors"].as_array().expect("errors array");
    assert!(!cases.is_empty());

    for case in cases {
        let name = case["name"].as_str().unwrap();
        assert!(
            region_around(coordinate(case), delta(case)).is_err(),
            "{name}: expected an error"
        );
    }
}

// ---------- distance ----------

const DISTANCE: &str = include_str!("../../../fixtures/geo/distance.json");

fn coord(value: &Value) -> Coordinate {
    Coordinate {
        latitude: num(&value["latitude"]),
        longitude: num(&value["longitude"]),
    }
}

#[test]
fn distance_matches_shared_cases() {
    let fixture: Value = serde_json::from_str(DISTANCE).unwrap();
    for case in fixture["cases"].as_array().unwrap() {
        let name = case["name"].as_str().unwrap();
        let distance = distance_meters(coord(&case["from"]), coord(&case["to"]))
            .unwrap_or_else(|e| panic!("{name}: unexpected error {e}"));
        let expected = num(&case["expected"]);
        assert!(
            (distance - expected).abs() < 1e-6,
            "{name}: {distance} != {expected}"
        );
    }
    for case in fixture["errors"].as_array().unwrap() {
        let name = case["name"].as_str().unwrap();
        assert!(
            distance_meters(coord(&case["from"]), coord(&case["to"])).is_err(),
            "{name}: expected an error"
        );
    }
}

// ---------- wander ----------

const WANDER: &str = include_str!("../../../fixtures/wander/plan.json");

fn candidates(value: &Value) -> Vec<Candidate> {
    value
        .as_array()
        .unwrap()
        .iter()
        .map(|c| Candidate {
            coordinate: coord(c),
            weight: num(&c["weight"]),
        })
        .collect()
}

fn indices(value: &Value) -> Vec<usize> {
    value
        .as_array()
        .unwrap()
        .iter()
        .map(|i| i.as_u64().unwrap() as usize)
        .collect()
}

#[test]
fn wander_matches_shared_cases() {
    let fixture: Value = serde_json::from_str(WANDER).unwrap();
    let start = coord(&fixture["start"]);
    let end = coord(&fixture["end"]);
    let shared = candidates(&fixture["candidates"]);
    for case in fixture["cases"].as_array().unwrap() {
        let name = case["name"].as_str().unwrap();
        let stops = wander::plan(start, end, &shared, num(&case["level"]))
            .unwrap_or_else(|e| panic!("{name}: unexpected error {e}"));
        assert_eq!(stops, indices(&case["expected"]), "{name}");
    }
    for case in fixture["extra"].as_array().unwrap() {
        let name = case["name"].as_str().unwrap();
        let stops = wander::plan(
            coord(&case["start"]),
            coord(&case["end"]),
            &candidates(&case["candidates"]),
            num(&case["level"]),
        )
        .unwrap_or_else(|e| panic!("{name}: unexpected error {e}"));
        assert_eq!(stops, indices(&case["expected"]), "{name}");
    }
    for case in fixture["errors"].as_array().unwrap() {
        let name = case["name"].as_str().unwrap();
        assert!(
            wander::plan(
                coord(&case["start"]),
                coord(&case["end"]),
                &candidates(&case["candidates"]),
                num(&case["level"]),
            )
            .is_err(),
            "{name}: expected an error"
        );
    }
}

// ---------- route progress ----------

const PROGRESS: &str = include_str!("../../../fixtures/route/progress.json");

fn line(fixture: &Value, case: &Value) -> Vec<Coordinate> {
    let points = match &case["line"] {
        Value::String(key) => &fixture["lines"][key.as_str()],
        inline => inline,
    };
    points.as_array().unwrap().iter().map(coord).collect()
}

#[test]
fn progress_matches_shared_cases() {
    let fixture: Value = serde_json::from_str(PROGRESS).unwrap();
    let tolerance = num(&fixture["tolerance"]);
    for case in fixture["cases"].as_array().unwrap() {
        let name = case["name"].as_str().unwrap();
        let from = case["fromSegment"].as_u64().unwrap() as usize;
        let progress = route::progress_along(&line(&fixture, case), coord(&case["position"]), from)
            .unwrap_or_else(|e| panic!("{name}: unexpected error {e}"));
        let expected = &case["expected"];
        assert!(
            (progress.distance_along - num(&expected["distanceAlong"])).abs() < tolerance,
            "{name}: distanceAlong {}",
            progress.distance_along
        );
        assert!(
            (progress.distance_from_route - num(&expected["distanceFromRoute"])).abs() < tolerance,
            "{name}: distanceFromRoute {}",
            progress.distance_from_route
        );
        assert_eq!(
            progress.segment as u64,
            expected["segment"].as_u64().unwrap(),
            "{name}"
        );
    }
    for case in fixture["errors"].as_array().unwrap() {
        let name = case["name"].as_str().unwrap();
        // A negative hint cannot be a usize; the TypeScript side rejects it.
        let Some(from) = case["fromSegment"].as_u64() else {
            continue;
        };
        assert!(
            route::progress_along(
                &line(&fixture, case),
                coord(&case["position"]),
                from as usize
            )
            .is_err(),
            "{name}: expected an error"
        );
    }
}
