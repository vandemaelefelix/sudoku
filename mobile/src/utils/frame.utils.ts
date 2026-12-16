/** Resolves after the next frame has painted. Work that blocks the JS thread starts after it, so a loading state shows first. */
export function afterPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
}
