/** Colours over the live camera. They stay the same in every theme (ADR-015, Consequences). */
export const FIXED_COLORS = {
  flash: '#ffffff',
  shutterRing: '#ffffff',
  shutterFill: 'rgba(255,255,255,0.3)',
  closeIcon: '#ffffff',
  closeFill: 'rgba(0,0,0,0.4)',
  dim: '#000000',
  starCore: 'rgba(255,255,255,1)',
  starHalo: 'rgba(255,255,255,0.3)',
  starEdge: 'rgba(255,255,255,0)',
  zoomFill: 'rgba(0,0,0,0.8)',
  cameraAccent: '#ffd60a',
} as const
