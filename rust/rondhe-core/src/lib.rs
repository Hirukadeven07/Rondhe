//! Platform-independent core logic for the Rondhe app.
//!
//! Every function here has a TypeScript twin in `src/lib/`; both are checked
//! against the shared cases in `fixtures/`.

#![forbid(unsafe_code)]
#![warn(missing_docs)]

pub mod geo;
pub mod route;
pub mod wander;
