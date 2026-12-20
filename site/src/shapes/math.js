// Small helpers the shapes share.
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const smoothstep = (a, b, t) => {
  const s = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return s * s * (3 - 2 * s);
};
/** The outline most leaves use: round at the root, narrowing to a point as sharp as `sharpness` asks. */
export const roundOutline = (t, sharpness) => Math.sin(Math.PI * t ** 0.7) ** (0.5 + sharpness);
