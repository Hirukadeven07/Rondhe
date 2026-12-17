// A Java stand-in for the Kotlin object of the same name in the Expo module.
// Same package, class and method, so it binds to the same JNI symbol and
// proves the signature the Android app relies on. Run with
// rust/scripts/test-native-abi.sh.
package expo.modules.rondhecore;

public final class RondheCoreNative {
  static {
    System.loadLibrary("rondhe_ffi");
  }

  public static native int regionAround(double latitude, double longitude, double delta, double[] out);

  private static int failures = 0;

  private static void check(boolean ok, String what) {
    if (!ok) {
      System.err.println("check failed: " + what);
      failures++;
    }
  }

  public static void main(String[] args) {
    double[] out = new double[4];

    check(regionAround(0, 190, 0.02, out) == 0, "ok status");
    check(out[0] == 0 && out[1] == -170 && out[2] == 0.02 && out[3] == 0.02, "wrapped region " + java.util.Arrays.toString(out));

    double[] untouched = {1, 2, 3, 4};
    check(regionAround(Double.NaN, 0, 0.02, untouched) == 1, "NaN rejected");
    check(untouched[0] == 1 && untouched[3] == 4, "output untouched on error");
    check(regionAround(0, 0, -1, out) == 2, "negative delta rejected");
    check(regionAround(0, 0, 0.02, new double[3]) == 3, "short array rejected");
    check(regionAround(0, 0, 0.02, null) == 3, "null array rejected");

    if (failures > 0) {
      System.err.println("JNI test: " + failures + " failure(s)");
      System.exit(1);
    }
    System.out.println("JNI test: ok");
  }
}
