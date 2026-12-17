/**
 * The image-op surface the scan pipeline uses. Two implementations: `fastOpencv.ts` (device, react-native-fast-opencv) and
 * `test/opencvJs.ts` (Jest, opencv.js). `scan/grid` and `scan/digits` import only this module, `homography.ts` and `sample.ts`.
 *
 * Every op takes plain buffers and returns a new one; the adapter creates and releases its Mats itself. Defaults match the
 * Python calls in the Python scanner (BORDER_REFLECT_101 for filters, morphology border ignored, CHAIN_APPROX_SIMPLE).
 */

/** Interleaved uint8 pixels, row-major, no row padding. Colour images are RGB(A), never BGR. */
export type Img = { data: Uint8Array; width: number; height: number; channels: 1 | 3 | 4 }
/** Same layout with float32 samples (normalize_lighting, crossing_response). */
export type ImgF = { data: Float32Array; width: number; height: number; channels: 1 | 3 | 4 }
export type AnyImg = Img | ImgF

export type Point = { x: number; y: number }
export type Quad = [Point, Point, Point, Point]

/** A structuring element, anchor at the centre. No `data` = all ones (np.ones((height, width))). `data`: height*width, nonzero = on. */
export type Kernel = { width: number; height: number; data?: Uint8Array }

/** Row-major 3x3 matrix, 9 numbers. */
export type Mat3 = number[]

export type Interp = 'nearest' | 'linear' | 'area'

/** An explicit output size, or scale factors like `cv2.resize(img, None, fx=, fy=)` (OpenCV then derives the size and uses the
 * factors themselves for the interpolation, which differs slightly from passing the rounded size). */
export type ResizeTo = { width: number; height: number } | { fx: number; fy: number }

export type WarpOptions = {
  interp?: 'linear' | 'nearest' // default linear
  border?: 'constant' | 'replicate' // default constant
  value?: number // constant border value, default 0
}

export type Cv = {
  /** RGB or RGBA -> 1 channel (COLOR_RGB2GRAY / COLOR_RGBA2GRAY). */
  gray(img: Img): Img
  /** RGB -> HSV, H in 0..179 (COLOR_RGB2HSV; equals Python's BGR2HSV on the BGR photo). */
  hsv(img: Img): Img
  /** RGB -> 8-bit Lab (COLOR_RGB2Lab). */
  lab(img: Img): Img
  /** cv2.GaussianBlur(img, (ksize, ksize), sigma). ksize 0 = derived from sigma; sigma 0 = derived from ksize. */
  gaussianBlur<T extends AnyImg>(img: T, ksize: number, sigma: number): T
  /** cv2.blur(img, (kw, kh)): normalised box filter. */
  boxBlur<T extends AnyImg>(img: T, kw: number, kh: number): T
  resize<T extends AnyImg>(img: T, to: ResizeTo, interp: Interp): T
  /** cv2.adaptiveThreshold(img, 255, ADAPTIVE_THRESH_GAUSSIAN_C, THRESH_BINARY_INV, block, c) (the only form Python uses). 1 channel. */
  adaptiveThreshold(img: Img, block: number, c: number): Img
  /** cv2.threshold(img, thresh, 255, THRESH_BINARY or THRESH_BINARY_INV). */
  threshold(img: Img, thresh: number, inverse?: boolean): Img
  /** cv2.warpPerspective(img, m, (width, height), ...). `m` maps source to destination. */
  warpPerspective(img: Img, m: Mat3, width: number, height: number, options?: WarpOptions): Img
  morphOpen(img: Img, kernel: Kernel): Img
  morphClose(img: Img, kernel: Kernel): Img
  dilate(img: Img, kernel: Kernel): Img
  /** bitwise_or of two images of the same shape. */
  or(a: Img, b: Img): Img
  /** bitwise_not (255 - v). */
  not(img: Img): Img
  /** cv2.findContours(img, RETR_LIST or RETR_EXTERNAL, CHAIN_APPROX_SIMPLE). 1 channel, nonzero = foreground. Integer points. */
  findContours(img: Img, mode: 'list' | 'external'): Point[][]
  /** Douglas-Peucker. Points are rounded to integers first (like the int32 contours Python passes). */
  approxPolyDP(points: Point[], epsilon: number, closed: boolean): Point[]
  /** cv2.convexHull(points) (returnPoints, clockwise=False). Integer points. */
  convexHull(points: Point[]): Point[]
  /** Integer points. */
  isContourConvex(points: Point[]): boolean
  /** A new width x height 1-channel image, 0 outside and `value` (default 255) inside the polygons (cv2.fillPoly, LINE_8). */
  fillPoly(width: number, height: number, polygons: Point[][], value?: number): Img
  // Speed: per-pixel work that was JS loops (slow on the worklet runtime: Hermes, no JIT). All exact.
  /** uint8 * scale as float32 (Mat.convertTo CV_32F; `ink.astype(np.float32) / 255` for a 0/255 mask). */
  toFloat(img: Img, scale: number): ImgF
  /** Per-element float32 product (cv2.multiply, scale 1). */
  multiply(a: ImgF, b: ImgF): ImgF
  /** Per-element float32 square root (cv2.sqrt). */
  sqrt(img: ImgF): ImgF
  /** bitwise_and of two images of the same shape. */
  and(a: Img, b: Img): Img
  /** Channel `index` of a multi-channel image (cv2.extractChannel). */
  channel(img: Img, index: number): Img
  /** cv2.LUT: every sample through a 256-entry table. */
  lut(img: Img, table: Uint8Array): Img
  /** Number of samples <= t in a 1-channel uint8 image (THRESH_BINARY_INV + countNonZero). */
  countAtMost(img: Img, t: number): number
  /** cv2.reduce(img, axis, REDUCE_SUM, CV_64F) of a 1-channel image: axis 0 = one sum per column, 1 = one per row. */
  sums(img: Img, axis: 0 | 1): Float64Array
  /** 4-channel RGBA (or RGBX) or BGRA (BGRX) -> RGB (cv2.cvtColor). */
  toRgb(img: Img, order: 'rgba' | 'bgra'): Img
}

export function img(width: number, height: number, channels: 1 | 3 | 4 = 1, fill = 0): Img {
  'worklet'
  const data = new Uint8Array(width * height * channels)
  if (fill !== 0) data.fill(fill)
  return { data, width, height, channels }
}

export function isFloat(image: AnyImg): image is ImgF {
  'worklet'
  return image.data instanceof Float32Array
}
