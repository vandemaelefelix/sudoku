/**
 * Cv on opencv.js (@techstark/opencv-js, OpenCV 4.12) for Jest. Use only in test files that start with
 * `/** @jest-environment node *\/`: opencv.js treats the react-native environment's `window` as a browser and fails.
 *
 *   const { cv, raw } = await loadOpencvJs()   // cv: the Cv adapter, raw: the opencv.js module (for reference results)
 */
import type { AnyImg, Cv, Img, ImgF, Interp, Kernel, Point } from './cv'
import { roundHalfEven } from './sample'

// opencv.js ships loose typings; the adapter is test-only, so it talks to the module untyped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CvJs = any

let loading: Promise<{ cv: Cv; raw: CvJs }> | null = null

export function loadOpencvJs(): Promise<{ cv: Cv; raw: CvJs }> {
  loading ??= (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = globalThis as any
    const win = g.window
    // jest-expo's setup defines `window` (opencv.js would take the browser path) and a TextDecoder without utf-16le.
    delete g.window
    g.TextDecoder = require('util').TextDecoder
    let raw: CvJs
    try {
      raw = require('@techstark/opencv-js')
    } finally {
      g.window = win
    }
    if (raw instanceof Promise) raw = await raw
    else if (typeof raw.Mat !== 'function') await new Promise<void>((resolve) => (raw.onRuntimeInitialized = resolve))
    return { cv: makeCv(raw), raw }
  })()
  return loading
}

function makeCv(cv: CvJs): Cv {
  type Mat = CvJs

  function using<R>(body: (own: (m: Mat) => Mat) => R): R {
    const owned: Mat[] = []
    try {
      return body((m) => {
        owned.push(m)
        return m
      })
    } finally {
      for (const m of owned) m.delete()
    }
  }

  const typeOf = (float: boolean, channels: number) =>
    float
      ? [0, cv.CV_32FC1, 0, cv.CV_32FC3, cv.CV_32FC4][channels]
      : [0, cv.CV_8UC1, 0, cv.CV_8UC3, cv.CV_8UC4][channels]

  const toMat = (own: (m: Mat) => Mat, image: AnyImg) =>
    own(
      cv.matFromArray(
        image.height,
        image.width,
        typeOf(image.data instanceof Float32Array, image.channels),
        image.data,
      ),
    )

  function fromMat<T extends AnyImg>(mat: Mat, float: boolean): T {
    const data = float ? new Float32Array(mat.data32F) : new Uint8Array(mat.data)
    return { data, width: mat.cols, height: mat.rows, channels: mat.channels() } as T
  }

  const kernelMat = (own: (m: Mat) => Mat, k: Kernel) =>
    own(cv.matFromArray(k.height, k.width, cv.CV_8UC1, k.data ?? new Uint8Array(k.width * k.height).fill(1)))

  const pointsMat = (own: (m: Mat) => Mat, points: Point[]) =>
    own(
      cv.matFromArray(
        points.length,
        1,
        cv.CV_32SC2,
        points.flatMap((p) => [roundHalfEven(p.x), roundHalfEven(p.y)]),
      ),
    )

  function matPoints(mat: Mat): Point[] {
    const d: Int32Array = mat.data32S
    const points: Point[] = []
    for (let i = 0; i + 1 < d.length; i += 2) points.push({ x: d[i]!, y: d[i + 1]! })
    return points
  }

  const interpFlag = (interp: Interp) =>
    interp === 'nearest' ? cv.INTER_NEAREST : interp === 'area' ? cv.INTER_AREA : cv.INTER_LINEAR

  const convert = (image: Img, code: number): Img =>
    using((own) => {
      const dst = own(new cv.Mat())
      cv.cvtColor(toMat(own, image), dst, code)
      return fromMat<Img>(dst, false)
    })

  const morph = (image: Img, kernel: Kernel, op: number): Img =>
    using((own) => {
      const dst = own(new cv.Mat())
      cv.morphologyEx(toMat(own, image), dst, op, kernelMat(own, kernel))
      return fromMat<Img>(dst, false)
    })

  const isF = (image: AnyImg): image is ImgF => image.data instanceof Float32Array

  return {
    gray: (image) => convert(image, image.channels === 4 ? cv.COLOR_RGBA2GRAY : cv.COLOR_RGB2GRAY),
    hsv: (image) => convert(image, cv.COLOR_RGB2HSV),
    lab: (image) => convert(image, cv.COLOR_RGB2Lab),
    gaussianBlur: (image, ksize, sigma) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.GaussianBlur(toMat(own, image), dst, new cv.Size(ksize, ksize), sigma, sigma, cv.BORDER_DEFAULT)
        return fromMat(dst, isF(image))
      }),
    boxBlur: (image, kw, kh) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.blur(toMat(own, image), dst, new cv.Size(kw, kh), new cv.Point(-1, -1), cv.BORDER_DEFAULT)
        return fromMat(dst, isF(image))
      }),
    resize: (image, to, interp) =>
      using((own) => {
        const dst = own(new cv.Mat())
        const src = toMat(own, image)
        if ('fx' in to) cv.resize(src, dst, new cv.Size(0, 0), to.fx, to.fy, interpFlag(interp))
        else cv.resize(src, dst, new cv.Size(to.width, to.height), 0, 0, interpFlag(interp))
        return fromMat(dst, isF(image))
      }),
    adaptiveThreshold: (image, block, c) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.adaptiveThreshold(toMat(own, image), dst, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, block, c)
        return fromMat<Img>(dst, false)
      }),
    threshold: (image, thresh, inverse = false) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.threshold(toMat(own, image), dst, thresh, 255, inverse ? cv.THRESH_BINARY_INV : cv.THRESH_BINARY)
        return fromMat<Img>(dst, false)
      }),
    warpPerspective: (image, m, width, height, options = {}) =>
      using((own) => {
        const dst = own(new cv.Mat())
        const value = options.value ?? 0
        cv.warpPerspective(
          toMat(own, image),
          dst,
          own(cv.matFromArray(3, 3, cv.CV_64FC1, m)),
          new cv.Size(width, height),
          options.interp === 'nearest' ? cv.INTER_NEAREST : cv.INTER_LINEAR,
          options.border === 'replicate' ? cv.BORDER_REPLICATE : cv.BORDER_CONSTANT,
          new cv.Scalar(value, value, value, value),
        )
        return fromMat<Img>(dst, false)
      }),
    morphOpen: (image, kernel) => morph(image, kernel, cv.MORPH_OPEN),
    morphClose: (image, kernel) => morph(image, kernel, cv.MORPH_CLOSE),
    dilate: (image, kernel) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.dilate(
          toMat(own, image),
          dst,
          kernelMat(own, kernel),
          new cv.Point(-1, -1),
          1,
          cv.BORDER_CONSTANT,
          cv.morphologyDefaultBorderValue(),
        )
        return fromMat<Img>(dst, false)
      }),
    or: (a, b) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.bitwise_or(toMat(own, a), toMat(own, b), dst)
        return fromMat<Img>(dst, false)
      }),
    not: (image) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.bitwise_not(toMat(own, image), dst)
        return fromMat<Img>(dst, false)
      }),
    findContours: (image, mode) =>
      using((own) => {
        const contours = own(new cv.MatVector())
        const hierarchy = own(new cv.Mat())
        cv.findContours(
          toMat(own, image),
          contours,
          hierarchy,
          mode === 'list' ? cv.RETR_LIST : cv.RETR_EXTERNAL,
          cv.CHAIN_APPROX_SIMPLE,
        )
        const result: Point[][] = []
        for (let i = 0; i < contours.size(); i++) result.push(matPoints(own(contours.get(i))))
        return result
      }),
    approxPolyDP: (points, epsilon, closed) =>
      points.length === 0
        ? []
        : using((own) => {
            const dst = own(new cv.Mat())
            cv.approxPolyDP(pointsMat(own, points), dst, epsilon, closed)
            return matPoints(dst)
          }),
    convexHull: (points) =>
      points.length === 0
        ? []
        : using((own) => {
            const dst = own(new cv.Mat())
            cv.convexHull(pointsMat(own, points), dst, false, true)
            return matPoints(dst)
          }),
    isContourConvex: (points) =>
      points.length > 0 && using((own) => Boolean(cv.isContourConvex(pointsMat(own, points)))),
    fillPoly: (width, height, polygons, value = 255) =>
      using((own) => {
        const mask = own(cv.Mat.zeros(height, width, cv.CV_8UC1))
        const pts = own(new cv.MatVector())
        for (const polygon of polygons) if (polygon.length > 0) pts.push_back(pointsMat(own, polygon))
        cv.fillPoly(mask, pts, new cv.Scalar(value), cv.LINE_8)
        return fromMat<Img>(mask, false)
      }),
    toFloat: (image, scale) =>
      using((own) => {
        const dst = own(new cv.Mat())
        toMat(own, image).convertTo(dst, cv.CV_32F, scale, 0)
        return fromMat<ImgF>(dst, true)
      }),
    multiply: (a, b) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.multiply(toMat(own, a), toMat(own, b), dst, 1)
        return fromMat<ImgF>(dst, true)
      }),
    sqrt: (image) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.sqrt(toMat(own, image), dst)
        return fromMat<ImgF>(dst, true)
      }),
    and: (a, b) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.bitwise_and(toMat(own, a), toMat(own, b), dst)
        return fromMat<Img>(dst, false)
      }),
    channel: (image, index) =>
      using((own) => {
        const parts = own(new cv.MatVector()) // opencv.js has no extractChannel
        cv.split(toMat(own, image), parts)
        return fromMat<Img>(own(parts.get(index)), false)
      }),
    lut: (image, table) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.LUT(toMat(own, image), own(cv.matFromArray(1, 256, cv.CV_8UC1, table)), dst)
        return fromMat<Img>(dst, false)
      }),
    countAtMost: (image, t) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.threshold(toMat(own, image), dst, t, 255, cv.THRESH_BINARY_INV)
        return cv.countNonZero(dst) as number
      }),
    sums: (image, axis) =>
      using((own) => {
        const dst = own(new cv.Mat())
        cv.reduce(toMat(own, image), dst, axis, cv.REDUCE_SUM, cv.CV_64F)
        return new Float64Array(dst.data64F)
      }),
    toRgb: (image, order) => convert(image, order === 'bgra' ? cv.COLOR_BGRA2RGB : cv.COLOR_RGBA2RGB),
  }
}
