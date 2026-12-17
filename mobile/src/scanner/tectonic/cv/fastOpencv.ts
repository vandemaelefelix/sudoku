/**
 * Cv on react-native-fast-opencv 1.0.1 (device only: importing this module needs the native module, so Jest never loads it).
 * Every Mat, Size, Scalar and vector is released before a method returns or throws (worklet GC lags; sudoku ADR-002).
 */
import {
  AdaptiveThresholdTypes,
  BorderTypes,
  ColorConversionCodes,
  ContourApproximationModes,
  DataTypes,
  InterpolationFlags,
  LineTypes,
  Mat,
  MatVector,
  MorphTypes,
  OpenCV,
  Point as CvPoint,
  ReduceTypes,
  RetrievalModes,
  Scalar,
  Size,
  ThresholdTypes,
} from 'react-native-fast-opencv'
import type { AnyImg, Cv, Img, ImgF, Interp, Kernel, Point, ResizeTo } from './cv'
import { roundHalfEven } from './sample'

type Releasable = { release(): void }
type Own = <T extends Releasable>(object: T) => T

function using<R>(body: (own: Own) => R): R {
  'worklet'
  const owned: Releasable[] = []
  const own: Own = (object) => {
    owned.push(object)
    return object
  }
  try {
    return body(own)
  } finally {
    for (const object of owned) object.release()
  }
}

function toMat(own: Own, image: AnyImg): Mat {
  'worklet'
  const type = image.data instanceof Float32Array ? 'float32' : 'uint8'
  return own(Mat.createFromBuffer(type, image.height, image.width, image.channels, image.data))
}

/** An output Mat; OpenCV reallocates it to the right size and type. */
function out(own: Own): Mat {
  'worklet'
  return own(Mat.create(1, 1, DataTypes.CV_8U))
}

function fromMat<T extends AnyImg>(mat: Mat, float: boolean): T {
  'worklet'
  // toBuffer copies into a new typed array, so the result outlives the Mat.
  const b = float ? mat.toBuffer('float32') : mat.toBuffer('uint8')
  return { data: b.buffer, width: b.cols, height: b.rows, channels: b.channels as 1 | 3 | 4 } as T
}

function kernelMat(own: Own, k: Kernel): Mat {
  'worklet'
  const data = k.data ?? new Uint8Array(k.width * k.height).fill(1)
  return own(Mat.createFromBuffer('uint8', k.height, k.width, 1, data))
}

function pointsMat(own: Own, points: Point[]): Mat {
  'worklet'
  const flat: number[] = []
  for (const p of points) flat.push(roundHalfEven(p.x), roundHalfEven(p.y))
  return own(Mat.create(points.length, 1, DataTypes.CV_32SC2, flat))
}

function matPoints(mat: Mat): Point[] {
  'worklet'
  const b = mat.toBuffer('int32').buffer
  const points: Point[] = []
  for (let i = 0; i + 1 < b.length; i += 2) points.push({ x: b[i]!, y: b[i + 1]! })
  return points
}

function interpFlag(interp: Interp): InterpolationFlags {
  'worklet'
  if (interp === 'nearest') return InterpolationFlags.INTER_NEAREST
  if (interp === 'area') return InterpolationFlags.INTER_AREA
  return InterpolationFlags.INTER_LINEAR
}

function convert(image: Img, code: ColorConversionCodes): Img {
  'worklet'
  return using((own) => {
    const dst = out(own)
    OpenCV.cvtColor(toMat(own, image), dst, code)
    return fromMat<Img>(dst, false)
  })
}

function morph(image: Img, kernel: Kernel, op: MorphTypes): Img {
  'worklet'
  return using((own) => {
    const dst = out(own)
    OpenCV.morphologyEx(toMat(own, image), dst, op, kernelMat(own, kernel))
    return fromMat<Img>(dst, false)
  })
}

export const fastOpencv: Cv = {
  gray(image) {
    'worklet'
    return convert(
      image,
      image.channels === 4 ? ColorConversionCodes.COLOR_RGBA2GRAY : ColorConversionCodes.COLOR_RGB2GRAY,
    )
  },
  hsv(image) {
    'worklet'
    return convert(image, ColorConversionCodes.COLOR_RGB2HSV)
  },
  lab(image) {
    'worklet'
    return convert(image, ColorConversionCodes.COLOR_RGB2Lab)
  },
  gaussianBlur(image, ksize, sigma) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.GaussianBlur(toMat(own, image), dst, own(Size.create(ksize, ksize)), sigma)
      return fromMat(dst, image.data instanceof Float32Array)
    })
  },
  boxBlur(image, kw, kh) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.blur(
        toMat(own, image),
        dst,
        own(Size.create(kw, kh)),
        own(CvPoint.create(-1, -1)),
        BorderTypes.BORDER_DEFAULT,
      )
      return fromMat(dst, image.data instanceof Float32Array)
    })
  },
  resize(image, to: ResizeTo, interp) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      const src = toMat(own, image)
      if ('fx' in to) OpenCV.resize(src, dst, own(Size.create(0, 0)), to.fx, to.fy, interpFlag(interp))
      else OpenCV.resize(src, dst, own(Size.create(to.width, to.height)), 0, 0, interpFlag(interp))
      return fromMat(dst, image.data instanceof Float32Array)
    })
  },
  adaptiveThreshold(image, block, c) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.adaptiveThreshold(
        toMat(own, image),
        dst,
        255,
        AdaptiveThresholdTypes.ADAPTIVE_THRESH_GAUSSIAN_C,
        ThresholdTypes.THRESH_BINARY_INV,
        block,
        c,
      )
      return fromMat<Img>(dst, false)
    })
  },
  threshold(image, thresh, inverse = false) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.threshold(
        toMat(own, image),
        dst,
        thresh,
        255,
        inverse ? ThresholdTypes.THRESH_BINARY_INV : ThresholdTypes.THRESH_BINARY,
      )
      return fromMat<Img>(dst, false)
    })
  },
  warpPerspective(image, m, width, height, options = {}) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      const value = options.value ?? 0
      OpenCV.warpPerspective(
        toMat(own, image),
        dst,
        own(Mat.create(3, 3, DataTypes.CV_64F, m)),
        own(Size.create(width, height)),
        options.interp === 'nearest' ? InterpolationFlags.INTER_NEAREST : InterpolationFlags.INTER_LINEAR,
        options.border === 'replicate' ? BorderTypes.BORDER_REPLICATE : BorderTypes.BORDER_CONSTANT,
        own(Scalar.create(value, value, value, value)),
      )
      return fromMat<Img>(dst, false)
    })
  },
  morphOpen(image, kernel) {
    'worklet'
    return morph(image, kernel, MorphTypes.MORPH_OPEN)
  },
  morphClose(image, kernel) {
    'worklet'
    return morph(image, kernel, MorphTypes.MORPH_CLOSE)
  },
  dilate(image, kernel) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.dilate(
        toMat(own, image),
        dst,
        kernelMat(own, kernel),
        own(CvPoint.create(-1, -1)),
        1,
        BorderTypes.BORDER_CONSTANT,
        own(OpenCV.morphologyDefaultBorderValue()),
      )
      return fromMat<Img>(dst, false)
    })
  },
  or(a, b) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.bitwise_or(toMat(own, a), toMat(own, b), dst)
      return fromMat<Img>(dst, false)
    })
  },
  not(image) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.bitwise_not(toMat(own, image), dst)
      return fromMat<Img>(dst, false)
    })
  },
  findContours(image, mode) {
    'worklet'
    return using((own) => {
      const contours = own(MatVector.create())
      OpenCV.findContours(
        toMat(own, image),
        contours,
        mode === 'list' ? RetrievalModes.RETR_LIST : RetrievalModes.RETR_EXTERNAL,
        ContourApproximationModes.CHAIN_APPROX_SIMPLE,
      )
      const result: Point[][] = []
      for (let i = 0; i < contours.length; i++) result.push(matPoints(own(contours.get(i))))
      return result
    })
  },
  approxPolyDP(points, epsilon, closed) {
    'worklet'
    if (points.length === 0) return []
    return using((own) => {
      const dst = out(own)
      OpenCV.approxPolyDP(pointsMat(own, points), dst, epsilon, closed)
      return matPoints(dst)
    })
  },
  convexHull(points) {
    'worklet'
    if (points.length === 0) return []
    return using((own) => {
      const dst = out(own)
      OpenCV.convexHull(pointsMat(own, points), dst)
      return matPoints(dst)
    })
  },
  isContourConvex(points) {
    'worklet'
    if (points.length === 0) return false
    return using((own) => OpenCV.isContourConvex(pointsMat(own, points)).value)
  },
  fillPoly(width, height, polygons, value = 255) {
    'worklet'
    return using((own) => {
      const mask = own(Mat.createFromBuffer('uint8', height, width, 1, new Uint8Array(width * height)))
      const pts = own(MatVector.create())
      for (const polygon of polygons) if (polygon.length > 0) pts.push(pointsMat(own, polygon))
      OpenCV.fillPoly(mask, pts, own(Scalar.create(value)), LineTypes.LINE_8)
      return fromMat<Img>(mask, false)
    })
  },
  toFloat(image, scale) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.convertTo(toMat(own, image), dst, DataTypes.CV_32F, scale)
      return fromMat<ImgF>(dst, true)
    })
  },
  multiply(a, b) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.multiply(toMat(own, a), toMat(own, b), dst, 1)
      return fromMat<ImgF>(dst, true)
    })
  },
  sqrt(image) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.sqrt(toMat(own, image), dst)
      return fromMat<ImgF>(dst, true)
    })
  },
  and(a, b) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.bitwise_and(toMat(own, a), toMat(own, b), dst)
      return fromMat<Img>(dst, false)
    })
  },
  channel(image, index) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.extractChannel(toMat(own, image), dst, index)
      return fromMat<Img>(dst, false)
    })
  },
  lut(image, table) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.LUT(toMat(own, image), own(Mat.createFromBuffer('uint8', 1, 256, 1, table)), dst)
      return fromMat<Img>(dst, false)
    })
  },
  countAtMost(image, t) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.threshold(toMat(own, image), dst, t, 255, ThresholdTypes.THRESH_BINARY_INV)
      return OpenCV.countNonZero(dst).value
    })
  },
  sums(image, axis) {
    'worklet'
    return using((own) => {
      const dst = out(own)
      OpenCV.reduce(toMat(own, image), dst, axis, ReduceTypes.REDUCE_SUM, DataTypes.CV_64F)
      return dst.toBuffer('float64').buffer
    })
  },
  toRgb(image, order) {
    'worklet'
    return convert(image, order === 'bgra' ? ColorConversionCodes.COLOR_BGRA2RGB : ColorConversionCodes.COLOR_RGBA2RGB)
  },
}
