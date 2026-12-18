package expo.modules.rondhecore

import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class RondheStatusException(status: Int) :
  CodedException("ERR_RONDHE_STATUS_$status", describe(status), null) {
  companion object {
    private fun describe(status: Int) = when (status) {
      RondheCoreNative.STATUS_NON_FINITE_COORDINATE -> "Coordinate must be finite"
      RondheCoreNative.STATUS_INVALID_DELTA -> "Delta must be a positive number"
      RondheCoreNative.STATUS_INVALID_OUTPUT -> "Internal error: invalid output buffer"
      RondheCoreNative.STATUS_INVALID_LEVEL -> "Level must be between 0 and 1"
      RondheCoreNative.STATUS_INVALID_WEIGHT -> "Weight must be a positive number"
      RondheCoreNative.STATUS_INVALID_INPUT -> "Candidates must be [latitude, longitude, weight] triples"
      else -> "Unknown status $status from the Rust core"
    }
  }
}

class RondheCoreModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("RondheCore")

    Constant("isAvailable") { RondheCoreNative.isLoaded }

    // Synchronous: a few arithmetic operations in Rust, cheaper than a
    // promise round trip.
    Function("regionAround") { latitude: Double, longitude: Double, delta: Double ->
      val out = DoubleArray(4)
      val status = RondheCoreNative.regionAround(latitude, longitude, delta, out)
      if (status != RondheCoreNative.STATUS_OK) {
        throw RondheStatusException(status)
      }
      out.toList()
    }

    // Synchronous: a few hundred distance checks at most.
    Function("planWander") { startLatitude: Double, startLongitude: Double, endLatitude: Double, endLongitude: Double, candidates: List<Double>, level: Double ->
      val out = IntArray(RondheCoreNative.MAX_WANDER_STOPS)
      val outLength = IntArray(1)
      val status = RondheCoreNative.planWander(
        startLatitude, startLongitude, endLatitude, endLongitude,
        candidates.toDoubleArray(), level, out, outLength,
      )
      if (status != RondheCoreNative.STATUS_OK) {
        throw RondheStatusException(status)
      }
      out.take(outLength[0])
    }
  }
}
