import { GRID_UV_SKSL } from '@/scan/effects/common/gridUv'

// Prototype section 1b, "Grid lattice" (FRAG, uKind == 0), ported from GLSL to SkSL.
// The uniforms and the grid helpers come from GRID_UV_SKSL. uCells (columns, rows) and uBox (cells between box lines, 0 for none) follow them.
// latticeUniforms builds the uniforms in that order.
export const LATTICE_SKSL = `${GRID_UV_SKSL}
uniform float2 uCells;
uniform float uBox;
half4 main(float2 pos) {
  float2 uv = gridUv(pos);
  float2 fw = gridPixel(pos);
  float pxs = max(fw.x, fw.y);
  float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  float inside = step(0.0, e);
  float ed = e / pxs;
  float outside = 1.0 - smoothstep(-1.0, 1.0, ed);
  float lockF = uLockT < 0.0 ? 0.0 : exp(-uLockT * 3.0);
  float2 dCell = abs(fract(uv * uCells + 0.5) - 0.5) / (fw * uCells);
  float2 boxes = uCells / max(uBox, 1.0);
  float2 dBox = abs(fract(uv * boxes + 0.5) - 0.5) / (fw * boxes);
  float border = 1.0 - smoothstep(0.5, 1.6, abs(ed));
  float dim = outside * (0.28 + 0.22 * uP);
  float thin = 1.0 - smoothstep(0.35, 1.3, min(dCell.x, dCell.y));
  float thick = uBox > 0.0 ? 1.0 - smoothstep(0.8, 1.9, min(dBox.x, dBox.y)) : 0.0;
  float lines = max(thin * 0.5, thick) * inside;
  float w = fract(uTime * 0.42) * 1.6 - 0.3;
  float bd = ((uv.x + uv.y) * 0.5 - w) / 0.07;
  float band = exp(-bd * bd);
  float la = lines * (0.1 + 0.35 * uP + 0.85 * band * (1.0 - 0.5 * uP) + 0.9 * lockF);
  la += inside * (0.05 * band + 0.12 * lockF);
  la = max(la, border * (0.45 + 0.55 * uP));
  float A = clamp(la, 0.0, 1.0) * uVis;
  float D = clamp(dim, 0.0, 1.0) * uVis;
  return half4(half3(0.88, 0.94, 1.0) * A, A + D * (1.0 - A));
}
`
