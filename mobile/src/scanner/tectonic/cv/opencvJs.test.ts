/** @jest-environment node */
import type { Cv } from './cv'
import { loadOpencvJs } from './opencvJs.testkit'
import { describeCvContract } from './contract.testkit'

let cv: Cv
beforeAll(async () => {
  cv = (await loadOpencvJs()).cv
})

describeCvContract('opencv.js', () => cv)
