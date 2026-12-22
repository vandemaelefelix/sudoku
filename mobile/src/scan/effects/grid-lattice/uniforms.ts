import { lockTime } from '@/scan/effects/common/lock'
import { prototypePixel, toColumnMajor } from '@/scan/effects/common/shaderMatrix'
import type { Scene } from '@/scan/effects/scene'
import type { Homography } from '@/utils/homography.utils'

/** The 17 floats of LATTICE_SKSL, in its uniform order. inverse: view points to the unit square. time: from effectTime. */
export function latticeUniforms(scene: Scene, inverse: Homography, time: number): number[] {
  'worklet'
  const uniforms = toColumnMajor(inverse)
  uniforms.push(
    prototypePixel(scene.width),
    time,
    scene.presence,
    scene.lockProgress,
    scene.reduceMotion ? -1 : lockTime(scene),
    scene.lattice.cols,
    scene.lattice.rows,
    scene.lattice.box,
  )
  return uniforms
}
