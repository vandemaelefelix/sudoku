import ExpoModulesCore

public class TectonicGeneratorModule: Module {
  // Expo runs each default AsyncFunction on one shared queue. A long generation must not block the other modules.
  private let queue = DispatchQueue(label: "expo.modules.tectonicgenerator", qos: .userInitiated)

  public func definition() -> ModuleDefinition {
    Name("TectonicGenerator")
    AsyncFunction("ping") { (n: UInt32) -> UInt32 in tectonic_ping(n) }.runOnQueue(queue)
  }
}
