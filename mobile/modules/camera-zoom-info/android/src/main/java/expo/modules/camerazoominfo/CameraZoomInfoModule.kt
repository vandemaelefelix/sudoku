package expo.modules.camerazoominfo

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CameraZoomInfoModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CameraZoomInfo")

    AsyncFunction("getZoomInfo") { deviceId: String ->
      return@AsyncFunction zoomInfo(deviceId)
    }
  }

  // Null for a camera that Camera2 does not know: VisionCamera gives a text id to a camera without a Camera2 id.
  private fun zoomInfo(deviceId: String): Map<String, Any>? {
    val context = appContext.reactContext ?: return null
    return try {
      val manager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
      val camera = manager.getCameraCharacteristics(deviceId)

      var minZoom = 1.0
      var maxZoom = camera.get(CameraCharacteristics.SCALER_AVAILABLE_MAX_DIGITAL_ZOOM)?.toDouble() ?: 1.0
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        camera.get(CameraCharacteristics.CONTROL_ZOOM_RATIO_RANGE)?.let {
          minZoom = it.lower.toDouble()
          maxZoom = it.upper.toDouble()
        }
      }

      // The optical zoom ratio of a physical lens: its focal length per sensor width, against that of the camera.
      val main = scale(camera)
      val lenses = mutableListOf<String>()
      val stops = mutableListOf<Double>()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && main != null) {
        for (id in camera.physicalCameraIds) {
          // A phone can list a physical camera and then refuse its facts.
          val ratio = try {
            scale(manager.getCameraCharacteristics(id))?.div(main)
          } catch (error: Exception) {
            null
          }
          lenses.add("$id: $ratio")
          if (ratio != null && ratio >= minZoom && ratio <= maxZoom) stops.add(ratio)
        }
      }

      mapOf(
        "stops" to stops,
        "displayMultiplier" to 1.0,
        "minZoom" to minZoom,
        "maxZoom" to maxZoom,
        "details" to "lenses $lenses",
      )
    } catch (error: Exception) {
      null
    }
  }

  private fun scale(camera: CameraCharacteristics): Double? {
    val focal = camera.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS)?.firstOrNull() ?: return null
    val width = camera.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE)?.width ?: return null
    return if (width > 0f) (focal / width).toDouble() else null
  }
}
