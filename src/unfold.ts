// Snip and Unfold: the sheet opened. Everything here draws the one paper bitmap (paper.ts) through the eight
// mirrors of the square; nothing is redrawn or tidied. Coordinates: the sheet's centre C at the origin, screen
// y down; the wedge is x = X, y = Y + 300, so it lies between CM (X = 0, going up) and CK (Y = -X).
import { LEG } from './model'
import { PAD, type Paper } from './paper'
import { makeCanvas, rng } from './geom'

/** a linear map (X, Y) -> (a X + c Y, b X + d Y), as canvas transform() takes it */
export type Mat = [number, number, number, number]
export const I: Mat = [1, 0, 0, 1]
/** across CK */
export const D: Mat = [0, -1, -1, 0]
/** across CM (the square's left side once open) */
export const V: Mat = [-1, 0, 0, 1]
/** across the bottom side */
export const HB: Mat = [1, 0, 0, -1]
export const mul = (p: Mat, q: Mat): Mat => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3]]

/** the three folds in the order they open, each with the unit normal of its line through C */
export const FOLDS: { n: [number, number]; m: Mat }[] = [
  { n: [Math.SQRT1_2, Math.SQRT1_2], m: D },
  { n: [1, 0], m: V },
  { n: [0, 1], m: HB },
]

/** the copies on the table after k flips (k = 0..3) */
export function copiesAfter(k: number): Mat[] {
  let s: Mat[] = [I]
  for (let i = 0; i < k; i++) s = [...s, ...s.map((c) => mul(FOLDS[i].m, c))]
  return s
}

/** the flap's map part-way through flip k: f = +1 lying on the stack, -1 opened flat */
export function partial(k: number, f: number): Mat {
  const [nx, ny] = FOLDS[k].n
  const q = 1 - f
  return [1 - q * nx * nx, -q * nx * ny, -q * nx * ny, 1 - q * ny * ny]
}

/** draw one copy of the paper (canvas `img`, laid out like the paper canvas) under the current transform */
export function drawCopy(g: CanvasRenderingContext2D, img: CanvasImageSource, m: Mat, pad = PAD) {
  g.save()
  g.transform(m[0], m[1], m[2], m[3], 0, 0)
  g.drawImage(img, -pad, -LEG - pad, LEG + pad * 2, LEG + pad * 2)
  g.restore()
}

/** The drop shadow of the paper bitmap: a soft dark copy, baked once per change. */
export function bakeShadow(p: Paper, blur = 4): { c: HTMLCanvasElement; pad: number } {
  const m = 10
  const n = (LEG + (PAD + m) * 2) * p.R
  const c = makeCanvas(n, n)
  const g = c.getContext('2d')!
  // the shadow-only trick: draw far off the canvas and offset the shadow back in
  const off = n * 2
  g.shadowColor = 'rgba(40,20,10,1)'
  g.shadowBlur = blur * p.R
  g.shadowOffsetX = off
  g.drawImage(p.c, m * p.R - off, m * p.R)
  return { c, pad: PAD + m }
}

/** light through paper: soft blotches of thin (brighter) and thick (darker) paper, and short fibres as threads;
 *  transparent between marks, laid on the flower source-atop (baked per size) */
const lights = new Map<number, HTMLCanvasElement>()
function backlight(n: number, dpr: number): HTMLCanvasElement {
  const hit = lights.get(n)
  if (hit) return hit
  const c = makeCanvas(n, n)
  const g = c.getContext('2d')!
  const r = rng(77)
  const k = n / 220
  for (let i = 0; i < 320; i++) {
    const x = r() * n
    const y = r() * n
    const rad = (3 + r() * 12) * k
    const gr = g.createRadialGradient(x, y, 0, x, y, rad)
    const col = r() < 0.5 ? '255,120,100' : '96,0,8'
    gr.addColorStop(0, `rgba(${col},0.16)`)
    gr.addColorStop(1, `rgba(${col},0)`)
    g.fillStyle = gr
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  g.lineCap = 'round'
  for (let i = 0; i < 2600; i++) {
    const x = r() * n
    const y = r() * n
    const a = r() * Math.PI
    const len = (1 + r() ** 2 * 5) * k
    const dark = r() < 0.6
    g.strokeStyle = dark ? `rgba(110,0,10,${0.22 + r() * 0.3})` : `rgba(255,150,130,${0.18 + r() * 0.25})`
    g.lineWidth = Math.max(0.6, 0.3 * dpr)
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
    g.stroke()
  }
  lights.set(n, c)
  return c
}

/**
 * The flower as it hangs on the window: the eight copies at `px` CSS px across (times dpr), lit from behind (a
 * brighter, warmer red) with a darker rim. Its holes are transparent, so the frost shows through.
 */
export function bakeFlower(p: Paper, px: number, dpr: number, copies: Mat[] = copiesAfter(3)): HTMLCanvasElement {
  const n = Math.ceil(px * dpr)
  const c = makeCanvas(n, n)
  const g = c.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  const k = n / (LEG * 2)
  g.setTransform(k, 0, 0, k, n / 2, n / 2)
  for (const m of copies) drawCopy(g, p.c, m)
  g.setTransform(1, 0, 0, 1, 0, 0)
  // light through the sheet shows the fibre far more than light on it: a cloud of thick and thin places and
  // the fibres as darker threads, laid over the red and kept to the paper
  g.globalCompositeOperation = 'source-atop'
  g.drawImage(backlight(n, dpr), 0, 0)
  g.globalCompositeOperation = 'source-over'
  // backlit: warmer and brighter, the fibre showing through
  g.globalCompositeOperation = 'source-atop'
  g.fillStyle = 'rgba(232,48,30,0.30)'
  g.fillRect(0, 0, n, n)
  // the darker rim: a dark copy one device px out on each side, under the flower
  const rim = makeCanvas(n, n)
  const rg = rim.getContext('2d')!
  rg.drawImage(c, 0, 0)
  rg.globalCompositeOperation = 'source-in'
  rg.fillStyle = 'rgba(96,8,10,0.75)'
  rg.fillRect(0, 0, n, n)
  g.globalCompositeOperation = 'destination-over'
  const o = Math.max(1, dpr * 0.6)
  for (const [dx, dy] of [
    [o, 0],
    [-o, 0],
    [0, o],
    [0, -o],
  ])
    g.drawImage(rim, dx, dy)
  g.globalCompositeOperation = 'source-over'
  return c
}
