// Typechecked against the simulator slice of RondheFFI.xcframework in CI,
// to prove Swift can import the C API the way the Expo module will.
import RondheFFI

func regionAroundStatus() -> Int32 {
  var out = RondheRegion()
  let status = rondhe_region_around(6.9271, 79.8612, 0.02, &out)
  _ = (out.latitude, out.longitude, out.latitude_delta, out.longitude_delta)
  return status == RONDHE_STATUS_OK ? 0 : status
}

func planWanderCount() -> Int {
  let candidates: [Double] = [6.9048, 79.8552, 3.0]
  var out = [UInt32](repeating: 0, count: Int(RONDHE_MAX_WANDER_STOPS))
  var count = 0
  let status = candidates.withUnsafeBufferPointer { input in
    out.withUnsafeMutableBufferPointer { output in
      rondhe_plan_wander(
        6.9, 79.855, 6.91, 79.855, input.baseAddress, 1, 0.5,
        output.baseAddress, output.count, &count)
    }
  }
  return status == RONDHE_STATUS_OK ? count : -Int(status)
}
