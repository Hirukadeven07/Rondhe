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
  }
}
