import { IDENTITY, prototypePixel, toColumnMajor } from '@/scan/effects/common/shaderMatrix'
import { makeDrawKit } from '@/scan/effects/kit'
import { createScene, stepScene } from '@/scan/effects/scene'
import { gridLattice } from './grid-lattice.effect'
import { plainLattice } from '@/scan/effects/common/lattice'
import { LATTICE_SKSL } from './shader'
import { latticeUniforms } from './uniforms'
import { cobalt } from '@/theme/themes/cobalt'
import { fakeCanvas, foundScene, VIEW } from '@/scan/effects/effect.testkit'

const INK = cobalt.components.grid.boxLine

type MockShaderEffect = { makeShader: jest.Mock }

describe('latticeUniforms', () => {
  it('gives the 17 floats in the order of the shader uniforms', () => {
    const scene = { ...foundScene(), lockProgress: 0.6 }
    const u = latticeUniforms(scene, scene.inverse!, 2.5)
    expect(u).toHaveLength(17)
    expect(u.slice(0, 9)).toEqual(toColumnMajor(scene.inverse!))
    expect(u[9]).toBe(prototypePixel(402))
    expect(u[10]).toBe(2.5)
    expect(u[11]).toBe(scene.presence)
    expect(u[12]).toBe(scene.lockProgress)
    expect(u[13]).toBe(-1)
    expect(u.slice(14)).toEqual([9, 9, 3])
  })

  it('gives the seconds since lock-on as the lock-on time', () => {
    const scene = { ...foundScene(), lockedAt: 0.25 }
    expect(latticeUniforms(scene, IDENTITY, 0)[13]).toBeCloseTo(scene.t - 0.25, 9)
  })

  it('stops the lock-on reaction under Reduce Motion', () => {
    const scene = { ...foundScene(), reduceMotion: true, lockedAt: 0.25 }
    expect(latticeUniforms(scene, IDENTITY, 0)[13]).toBe(-1)
  })
})

describe('gridLattice', () => {
  it('is the shader effect with a stable id and its SkSL', () => {
    expect(gridLattice.id).toBe('grid-lattice')
    expect(gridLattice.name).toBe('Grid lattice')
    expect(gridLattice.family).toBe('shader')
    expect(gridLattice.sksl).toBe(LATTICE_SKSL)
  })

  it('counts its shader time from its creation', () => {
    const scene = foundScene()
    const clock = gridLattice.create(scene)
    expect(clock.start).toBe(scene.t)
    expect(gridLattice.step(clock, scene)).toBe(clock)
  })

  it('fills the view with the lattice shader in one draw call', () => {
    const scene = foundScene()
    const kit = makeDrawKit([gridLattice], INK)
    const canvas = fakeCanvas()
    gridLattice.draw(canvas as never, gridLattice.create(scene), scene, kit)
    const effect = kit.shaders['grid-lattice'] as unknown as MockShaderEffect
    expect(effect.makeShader).toHaveBeenCalledTimes(1)
    expect(effect.makeShader.mock.calls[0][0]).toHaveLength(17)
    expect((kit.shader as unknown as { setShader: jest.Mock }).setShader).toHaveBeenCalledWith(
      effect.makeShader.mock.results[0]?.value,
    )
    expect(canvas.drawRect).toHaveBeenCalledWith({ x: 0, y: 0, width: 402, height: 874 }, kit.shader)
  })

  it('stops its time under Reduce Motion', () => {
    const scene = foundScene()
    const clock = gridLattice.create(scene)
    const kit = makeDrawKit([gridLattice], INK)
    gridLattice.draw(fakeCanvas() as never, clock, { ...scene, t: scene.t + 2, reduceMotion: true }, kit)
    const effect = kit.shaders['grid-lattice'] as unknown as MockShaderEffect
    expect(effect.makeShader.mock.calls[0][0][10]).toBe(0)
  })

  it('draws nothing before a grid is found', () => {
    const scene = stepScene(createScene(VIEW), null, 0, false)
    const canvas = fakeCanvas()
    gridLattice.draw(canvas as never, gridLattice.create(scene), scene, makeDrawKit([gridLattice], INK))
    expect(canvas.drawRect).not.toHaveBeenCalled()
  })

  it('draws nothing when its shader did not compile', () => {
    const scene = foundScene()
    const canvas = fakeCanvas()
    gridLattice.draw(canvas as never, gridLattice.create(scene), scene, makeDrawKit([], INK))
    expect(canvas.drawRect).not.toHaveBeenCalled()
  })
})

describe('latticeUniforms for a Tectonic board', () => {
  it('gives the columns, the rows and no box lines', () => {
    const scene = { ...foundScene(), lattice: plainLattice(4, 6) }
    expect(latticeUniforms(scene, scene.inverse!, 0).slice(14)).toEqual([6, 4, 0])
  })
})
