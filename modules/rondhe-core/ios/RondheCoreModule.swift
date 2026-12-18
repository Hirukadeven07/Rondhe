import ExpoModulesCore
import RondheFFI

// Calls the Rust core through its C ABI (rust/rondhe-ffi/include/rondhe_ffi.h),
// linked as a static library built by the script phase in RondheCore.podspec.
public final class RondheCoreModule: Module {
  public func definition() -> ModuleDefinition {
    Name("RondheCore")

    // The library is linked statically, so it is always there on iOS.
    Constant("isAvailable") { true }

    // Synchronous: a few arithmetic operations in Rust, cheaper than a
    // promise round trip.
    Function("regionAround") { (latitude: Double, longitude: Double, delta: Double) throws -> [Double] in
      var out = RondheRegion()
      let status = rondhe_region_around(latitude, longitude, delta, &out)
      guard status == RONDHE_STATUS_OK else {
        throw Self.statusException(status)
      }
      return [out.latitude, out.longitude, out.latitude_delta, out.longitude_delta]
    }

    // Synchronous: a few hundred distance checks at most.
    Function("planWander") { (startLatitude: Double, startLongitude: Double, endLatitude: Double, endLongitude: Double, candidates: [Double], level: Double) throws -> [Int] in
      guard candidates.count % 3 == 0 else {
        throw Self.statusException(RONDHE_STATUS_INVALID_INPUT)
      }
      var out = [UInt32](repeating: 0, count: Int(RONDHE_MAX_WANDER_STOPS))
      var count = 0
      let status = candidates.withUnsafeBufferPointer { input in
        out.withUnsafeMutableBufferPointer { output in
          rondhe_plan_wander(
            startLatitude, startLongitude, endLatitude, endLongitude,
            input.baseAddress, candidates.count / 3, level,
            output.baseAddress, output.count, &count)
        }
      }
      guard status == RONDHE_STATUS_OK else {
        throw Self.statusException(status)
      }
      return out.prefix(count).map { Int($0) }
    }
  }

  // Same codes and messages as RondheStatusException on Android.
  private static func statusException(_ status: Int32) -> Exception {
    let description: String
    switch status {
    case RONDHE_STATUS_NON_FINITE_COORDINATE: description = "Coordinate must be finite"
    case RONDHE_STATUS_INVALID_DELTA: description = "Delta must be a positive number"
    case RONDHE_STATUS_INVALID_OUTPUT: description = "Internal error: invalid output buffer"
    case RONDHE_STATUS_INVALID_LEVEL: description = "Level must be between 0 and 1"
    case RONDHE_STATUS_INVALID_WEIGHT: description = "Weight must be a positive number"
    case RONDHE_STATUS_INVALID_INPUT: description = "Candidates must be [latitude, longitude, weight] triples"
    default: description = "Unknown status \(status) from the Rust core"
    }
    return Exception(name: "RondheStatusException", description: description, code: "ERR_RONDHE_STATUS_\(status)")
  }
}
