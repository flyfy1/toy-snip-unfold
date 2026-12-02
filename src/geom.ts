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

/** Canvas `filter` (blur, brightness) is missing in older Safari: there a setter is ignored, so check it sticks. */
export const CAN_FILTER = (() => {
  // ?nofilter: try the fallback in a browser that has filter
  if (new URLSearchParams(location.search).has('nofilter')) return false
  // where it is missing, a set just makes a plain property that reads back the same: look for the accessor first
  if (typeof CanvasRenderingContext2D === 'undefined' || !('filter' in CanvasRenderingContext2D.prototype)) return false
  try {
    const g = document.createElement('canvas').getContext('2d')!
    g.filter = 'blur(2px)'
    return g.filter === 'blur(2px)'
  } catch {
    return false
  }
})()

/**
 * A soft dark copy of `img` (its shape only) at x, y, w, h in the current transform: through `filter` where there
 * is one, else through the canvas shadow (drawn far off, its shadow offset back), which every browser has.
 */
export function softShadow(g: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, w: number, h: number, alpha: number, blur: number) {
  g.save()
  if (CAN_FILTER) {
    g.globalAlpha *= alpha
    g.filter = `brightness(0) blur(${blur}px)`
    g.drawImage(img, x, y, w, h)
  } else {
    const t = g.getTransform()
    const off = 4000
    g.shadowColor = `rgba(30,16,8,${alpha * g.globalAlpha})`
    // filter lengths are device px here, as shadowBlur's are (it is twice the sigma)
    g.shadowBlur = blur * 2
    g.shadowOffsetX = off * t.a
    g.shadowOffsetY = off * t.b
    g.drawImage(img, x - off, y, w, h)
  }
  g.restore()
}

/**
 * Paint `draw` blurred by `px` device px: through `filter` where there is one, else drawn small on a scratch canvas
 * and stretched back (a soft resample, close enough for out-of-focus backgrounds). The current clip still applies.
 */
export function blurred(g: CanvasRenderingContext2D, px: number, draw: (g: CanvasRenderingContext2D) => void) {
  if (CAN_FILTER) {
    g.save()
    g.filter = `blur(${px}px)`
    draw(g)
    g.restore()
    return
  }
  const k = Math.max(1, px / 2)
  const W = g.canvas.width
  const H = g.canvas.height
  const s = makeCanvas(W / k, H / k)
  const sg = ctx2d(s)
  const t = g.getTransform()
  sg.setTransform(t.a / k, t.b / k, t.c / k, t.d / k, t.e / k, t.f / k)
  sg.globalAlpha = g.globalAlpha
  draw(sg)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalAlpha = 1
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.drawImage(s, 0, 0, W, H)
  g.restore()
}
