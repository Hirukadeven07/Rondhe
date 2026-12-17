//! Runs the cases in `fixtures/geo/region-around.json`, the same file the
//! TypeScript tests use, so the two implementations cannot drift apart.

use rondhe_core::geo::{Coordinate, region_around};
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
