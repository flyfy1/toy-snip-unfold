// Snip and Unfold: the design space and small helpers. Seen from straight above; design px are CSS px on a
// 390 x 844 phone. Light from the top left. The folded paper is a right triangle with its right angle at M.

export const DESIGN_W = 390
export const DESIGN_H = 844
/** the wedge in design px: M the right angle, K along the open edge, C the sheet's centre */
export const M = { x: 45, y: 250 }
export const LEGPX = 300
/** where the scissors lie when idle (the tip) */
export const SCISSORS_REST = { x: 230, y: 650 }
/** the scrap pile and the paste bowl */
export const PILE = { x: 90, y: 730 }
export const BOWL = { x: 320, y: 745, r: 36 }
/** the window: two panes, the casement around them */
export const PANE_X0 = 40
export const PANE_X1 = 350
export const UPPER = { y0: 130, y1: 370 }
export const LOWER = { y0: 390, y1: 640 }
export const FLOWER_PX = 220

export interface View {
  /** design px to CSS px */
  s: number
  ox: number
  oy: number
  w: number
  h: number
  dpr: number
  desktop: boolean
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/** Small seeded RNG so baked textures are the same on every load. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = a
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

export const ctx2d = (c: HTMLCanvasElement) => c.getContext('2d')!
