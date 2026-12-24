package expo.modules.tectonicgenerator

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel

class TectonicGeneratorModule : Module() {
  private external fun nativeGenerate(seed: Int, rows: Int, cols: Int, level: Int, maxRegionSize: Int): String?

  // Expo runs each default AsyncFunction on one shared queue. A long generation must not block the other modules.
  private val queue = CoroutineScope(Dispatchers.Default.limitedParallelism(1) + SupervisorJob())

  override fun definition() = ModuleDefinition {
    Name("TectonicGenerator")
    AsyncFunction("generate") { seed: Int, rows: Int, cols: Int, level: Int, maxRegionSize: Int ->
      nativeGenerate(seed, rows, cols, level, maxRegionSize)
    }.runOnQueue(queue)
    OnDestroy { queue.cancel() }
  }

  companion object {
    init {
      System.loadLibrary("tectonic_generator")
    }
  }
}
