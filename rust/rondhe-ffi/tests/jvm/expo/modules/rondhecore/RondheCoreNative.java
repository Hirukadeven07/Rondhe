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

  public static native int planWander(
      double startLatitude, double startLongitude, double endLatitude, double endLongitude,
      double[] candidates, double level, int[] out, int[] outLength);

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

    double[] candidates = {6.9048, 79.8552, 3.0, 6.905, 79.88, 5.0};
    int[] stops = new int[10];
    int[] count = {99};
    check(planWander(6.9, 79.855, 6.91, 79.855, candidates, 0.5, stops, count) == 0, "wander ok status");
    check(count[0] == 1 && stops[0] == 0, "wander stops " + java.util.Arrays.toString(stops) + " x" + count[0]);
    check(planWander(6.9, 79.855, 6.91, 79.855, new double[0], 1.0, stops, count) == 0 && count[0] == 0, "no candidates");

    count[0] = 99;
    check(planWander(6.9, 79.855, 6.91, 79.855, candidates, 0.5, new int[9], count) == 3, "short stops array rejected");
    check(planWander(6.9, 79.855, 6.91, 79.855, candidates, 0.5, stops, new int[0]) == 3, "empty length array rejected");
    check(planWander(6.9, 79.855, 6.91, 79.855, new double[] {1, 2}, 0.5, stops, count) == 6, "ragged candidates rejected");
    check(planWander(6.9, 79.855, 6.91, 79.855, null, 0.5, stops, count) == 6, "null candidates rejected");
    check(planWander(Double.NaN, 79.855, 6.91, 79.855, candidates, 0.5, stops, count) == 1, "NaN start rejected");
    check(planWander(6.9, 79.855, 6.91, 79.855, candidates, -1, stops, count) == 4, "bad level rejected");
    check(planWander(6.9, 79.855, 6.91, 79.855, new double[] {6.905, 79.855, -2}, 0.5, stops, count) == 5, "bad weight rejected");
    check(count[0] == 99, "length untouched on error");

    if (failures > 0) {
      System.err.println("JNI test: " + failures + " failure(s)");
      System.exit(1);
    }
    System.out.println("JNI test: ok");
  }
}
