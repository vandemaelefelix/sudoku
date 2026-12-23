import AVFoundation
import ExpoModulesCore

public class CameraZoomInfoModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CameraZoomInfo")

    // deviceId is AVCaptureDevice.uniqueID, the id of a VisionCamera device.
    AsyncFunction("getZoomInfo") { (deviceId: String) -> [String: Any]? in
      guard let device = AVCaptureDevice(uniqueID: deviceId) else {
        return nil
      }
      // The crop stops belong to the active format, so the session must be configured.
      let format = device.activeFormat
      let switches = device.virtualDeviceSwitchOverVideoZoomFactors.map { $0.doubleValue }
      let crops = format.secondaryNativeResolutionZoomFactors.map { Double($0) }
      var info: [String: Any] = [
        "stops": switches + crops,
        "minZoom": Double(device.minAvailableVideoZoomFactor),
        "maxZoom": Double(device.maxAvailableVideoZoomFactor),
        "details": "switches \(switches), crops \(crops), format \(format)",
      ]
      if #available(iOS 18.0, *) {
        info["displayMultiplier"] = Double(device.displayVideoZoomFactorMultiplier)
      }
      return info
    }
  }
}
