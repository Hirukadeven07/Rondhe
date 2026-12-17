#!/usr/bin/env bash
# Calls the built rondhe-ffi library across both native boundaries on the
# host: from C through include/rondhe_ffi.h (what Swift uses) and from Java
# through JNI (what Kotlin uses). Needs a C compiler and a JDK.
set -euo pipefail
cd "$(dirname "$0")/.."

cargo build --release --locked -p rondhe-ffi
lib=target/release
ffi=rondhe-ffi
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT

cc -std=c11 -Wall -Wextra -Werror -I "$ffi/include" "$ffi/tests/c/c_abi_test.c" \
  "$lib/librondhe_ffi.a" -lm -lpthread -ldl -o "$out/c_abi_test"
"$out/c_abi_test"

javac -d "$out/jvm" "$ffi/tests/jvm/expo/modules/rondhecore/RondheCoreNative.java"
java -Xcheck:jni -Djava.library.path="$lib" -cp "$out/jvm" expo.modules.rondhecore.RondheCoreNative
