// Typechecked against the simulator slice of RondheFFI.xcframework in CI,
// to prove Swift can import the C API the way the Expo module will.
import RondheFFI

func regionAroundStatus() -> Int32 {
  var out = RondheRegion()
  let status = rondhe_region_around(6.9271, 79.8612, 0.02, &out)
  _ = (out.latitude, out.longitude, out.latitude_delta, out.longitude_delta)
  return status == RONDHE_STATUS_OK ? 0 : status
}
