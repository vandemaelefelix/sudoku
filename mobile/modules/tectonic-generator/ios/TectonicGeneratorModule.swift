import ExpoModulesCore

public class TectonicGeneratorModule: Module {
  // Expo runs each default AsyncFunction on one shared queue. A long generation must not block the other modules.
  private let queue = DispatchQueue(label: "expo.modules.tectonicgenerator", qos: .userInitiated)

  public func definition() -> ModuleDefinition {
    Name("TectonicGenerator")
    AsyncFunction("generate") { (seed: UInt32, rows: UInt32, cols: UInt32, level: UInt32, maxRegionSize: UInt32) -> String? in
      guard let text = tectonic_generate(seed, rows, cols, level, maxRegionSize) else { return nil }
      defer { tectonic_free(text) }
      return String(cString: text)
    }.runOnQueue(queue)
  }
}
