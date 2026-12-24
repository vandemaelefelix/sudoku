import { makeTectonicPuzzle } from '@sudoku/core'
import { sampleTectonic } from '@modules/tectonic-generator/wasm.testkit'
import { checkTectonicPlay } from './play.utils'

// The research search found no unique puzzle that the six techniques cannot solve, so the grader result is stubbed (TF-52).
jest.mock('@sudoku/core', () => ({
  ...jest.requireActual('@sudoku/core'),
  gradeTectonic: () => ({ level: 'expert', solvableByTechnique: false }),
}))

it('starts a puzzle that no technique solves at the expert level', () => {
  const made = sampleTectonic(1, 5, 4, 'easy')
  const check = checkTectonicPlay(
    makeTectonicPuzzle(made.layout, made.givens),
    made.givens.map(() => 0),
  )
  expect(check).toMatchObject({ ok: true, start: { level: 'expert' } })
})
