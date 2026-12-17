#!/usr/bin/env bash
# Installs the Rust toolchain on EAS Build servers, which don't have one, so
# native builds compile the Rust core (rust/) instead of failing (iOS) or
# silently falling back to TypeScript (Android).
#
# EAS runs this through the "eas-build-pre-install" script in package.json,
# before npm install. It is safe to run locally: it only adds what is missing.
set -euo pipefail

export PATH="$HOME/.cargo/bin:$PATH"

if ! command -v rustup >/dev/null; then
  echo "Installing Rust (rustup, minimal profile)"
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --no-modify-path
fi

case "${EAS_BUILD_PLATFORM:-}" in
  android)
    rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android i686-linux-android
    if ! command -v cargo-ndk >/dev/null; then
      cargo install cargo-ndk --locked
    fi
    ;;
  ios)
    rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios
    ;;
  *)
    echo "EAS_BUILD_PLATFORM is '${EAS_BUILD_PLATFORM:-}', expected android or ios; installed the toolchain only."
    ;;
esac

rustc --version
