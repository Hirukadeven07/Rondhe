package expo.modules.rondhecore

// JNI bindings to librondhe_ffi.so (rust/rondhe-ffi/src/android.rs). The
// package, object and method names form the JNI symbol, so renaming any of
// them breaks the link: keep them in step with the Rust side and with
// rust/rondhe-ffi/tests/jvm, which tests the same signature on the host.
object RondheCoreNative {
  // Status codes, as in rust/rondhe-ffi/include/rondhe_ffi.h.
  const val STATUS_OK = 0
  const val STATUS_NON_FINITE_COORDINATE = 1
  const val STATUS_INVALID_DELTA = 2
  const val STATUS_INVALID_OUTPUT = 3

  /**
   * False when the APK was built without the Rust library (no Rust toolchain
   * on the build machine; see android/build.gradle). The app then uses the
   * TypeScript implementation instead.
   */
  val isLoaded: Boolean = try {
    System.loadLibrary("rondhe_ffi")
    true
  } catch (e: UnsatisfiedLinkError) {
    false
  }

  /** Writes [latitude, longitude, latitudeDelta, longitudeDelta] into [out] and returns a status code. */
  @JvmStatic
  external fun regionAround(latitude: Double, longitude: Double, delta: Double, out: DoubleArray): Int
}
