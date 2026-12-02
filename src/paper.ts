// Snip and Unfold: the red paper as a bitmap. One canvas holds the folded wedge as it looks from above: the dyed
// face with its fibre, the layer band along the open edge and along every cut, the creases on the two folds.
// The scissors erase it along their path (the kerf) and the model (model.ts) decides what falls; a fallen piece
// is lifted out of this same bitmap, so the scrap on the table has the shape of the gap it left. The unfolded
// sheet and the flower on the window are this bitmap drawn eight times.
import { CELL, G, KERF, LEG, type Piece, type Pt, Sheet } from './model'
import { makeCanvas, rng } from './geom'

export const FACE = '#C8161D'
export const BACK = '#D9534A'
export const BAND_DARK = '#A80F16'
export const BAND_LIGHT = '#E0403C'
export const CREASE = '#DE3A36'
/** wedge px of margin around the paper in its canvas */
export const PAD = 3
/** rings of the layer band: (distance from the cut's centre line, colour), drawn widest first */
const H = KERF / 2
const RINGS: [number, string][] = [
  [H + 3.4, BAND_DARK],
  [H + 2.55, BAND_LIGHT],
  [H + 1.7, BAND_DARK],
  [H + 0.85, '#EB5248'],
]

/** The fibre: a matt dyed sheet, plus or minus 4% lightness in long thin flecks and a soft cloud, and grain. */
export function bakeFibre(w: number, h: number, R: number, base: [number, number, number], seed: number): HTMLCanvasElement {
  const c = makeCanvas(w * R, h * R)
  const g = c.getContext('2d')!
  const r = rng(seed)
  g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`
  g.fillRect(0, 0, c.width, c.height)
  g.scale(R, R)
  // a soft cloud (dye taken up unevenly)
  for (let k = 0; k < (w * h) / 500; k++) {
    const x = r() * w
    const y = r() * h
    const rad = 6 + r() * 22
    const light = r() < 0.5
    const gr = g.createRadialGradient(x, y, 0, x, y, rad)
    gr.addColorStop(0, light ? 'rgba(240,70,64,0.10)' : 'rgba(110,0,10,0.10)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  // long thin flecks: the fibres, mostly along one grain direction, close in value to the dye
  g.lineCap = 'round'
  for (let k = 0; k < (w * h) / 14; k++) {
    const x = r() * w
    const y = r() * h
    const a = 0.35 + (r() - 0.5) * 1.3 + (r() < 0.25 ? Math.PI / 2 : 0)
    const len = 2 + r() ** 2 * 11
    const light = r() < 0.5
    g.strokeStyle = light ? `rgba(236,80,74,${0.1 + r() * 0.18})` : `rgba(120,4,12,${0.08 + r() * 0.14})`
    g.lineWidth = 0.25 + r() * 0.35
    g.beginPath()
    const bend = (r() - 0.5) * 3
    g.moveTo(x, y)
    g.quadraticCurveTo(x + (Math.cos(a) * len) / 2 - Math.sin(a) * bend, y + (Math.sin(a) * len) / 2 + Math.cos(a) * bend, x + Math.cos(a) * len, y + Math.sin(a) * len)
    g.stroke()
  }
  // grain, per pixel
  const im = g.getImageData(0, 0, c.width, c.height)
  const d = im.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 9
    d[i] += n
    d[i + 1] += n * 0.5
    d[i + 2] += n * 0.5
  }
  g.putImageData(im, 0, 0)
  return c
}

const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]

export interface Scrap {
  c: HTMLCanvasElement
  /** wedge px of the canvas origin */
  x: number
  y: number
  /** the piece's centre in wedge px */
  cx: number
  cy: number
  cells: number
  /** its canvas's px per wedge px (the paper's R when it fell; the view may have been resized since) */
  r: number
}

export class Paper {
  readonly R: number
  readonly c: HTMLCanvasElement
  private g: CanvasRenderingContext2D
  private fibre: HTMLCanvasElement
  sheet = new Sheet()
  /** bumped on every change (the shadow and the flower are rebaked from it) */
  version = 0

  constructor(R: number, fibre?: HTMLCanvasElement) {
    this.R = R
    const n = (LEG + PAD * 2) * R
    this.c = makeCanvas(n, n)
    this.g = this.c.getContext('2d')!
    this.fibre = fibre ?? bakeFibre(LEG + PAD * 2, LEG + PAD * 2, R, hex(FACE), 11)
    this.reset()
  }

  /** a fresh folded wedge */
  reset() {
    const g = this.g
    const R = this.R
    this.sheet = new Sheet()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalCompositeOperation = 'source-over'
    g.clearRect(0, 0, this.c.width, this.c.height)
    g.setTransform(R, 0, 0, R, PAD * R, PAD * R)
    // the paper ends exactly on the folds: where the eight copies meet, the antialiased edges leave a faint light
    // line, which is the crease an unfolded sheet really has (a margin past the folds left slivers in fold holes)
    const e = 0
    g.beginPath()
    g.moveTo(-e, 0)
    g.lineTo(LEG + e * 2.414, 0)
    g.lineTo(-e, LEG + e * 2.414)
    g.closePath()
    g.save()
    g.clip()
    g.drawImage(this.fibre, -PAD, -PAD, LEG + PAD * 2, LEG + PAD * 2)
    // the creases: the folded edge is rounded, so it catches the light; a darker hairline inside it is the next
    // fold down
    g.lineCap = 'butt'
    g.strokeStyle = 'rgba(120,6,12,0.45)'
    g.lineWidth = 0.6
    g.beginPath()
    g.moveTo(1.6, 0)
    g.lineTo(1.6, LEG)
    g.moveTo(0, LEG - 1.6 * 1.414)
    g.lineTo(LEG - 1.6 * 1.414, 0)
    g.stroke()
    g.strokeStyle = CREASE
    g.lineWidth = 1.1
    g.beginPath()
    g.moveTo(0.55, 0)
    g.lineTo(0.55, LEG)
    g.moveTo(0, LEG - 0.55 * 1.414)
    g.lineTo(LEG - 0.55 * 1.414, 0)
    g.stroke()
    g.restore()
    // the open edge: eight raw edges, not quite in line
    this.bandAlong([[-8, -H], [LEG + 8, -H]], true)
    this.version++
  }

  /**
   * The layer band along a path (wedge px): rings painted only where paper is, widest first, so each point takes
   * the colour of the narrowest ring that reaches it. `open`: the path continues behind its first point (a stroke
   * in progress), so that end is cut square and the band already painted behind it is left alone.
   */
  private bandAlong(p: readonly Pt[], open = false, ragged = false) {
    const g = this.g
    g.save()
    g.setTransform(this.R, 0, 0, this.R, PAD * this.R, PAD * this.R)
    g.globalCompositeOperation = 'source-atop'
    g.lineCap = open ? 'butt' : 'round'
    g.lineJoin = 'round'
    const last = p[p.length - 1]
    for (const [d, col] of RINGS) {
      g.strokeStyle = col
      g.fillStyle = col
      g.lineWidth = d * 2
      g.beginPath()
      if (ragged) {
        // the open edge: a slow wobble, the sheets slipped a little against each other
        const r = rng(5 + Math.round(d * 10))
        for (let x = p[0][0]; x <= p[1][0]; x += 6) g.lineTo(x, p[0][1] + (r() - 0.5) * 0.5 + Math.sin(x * 0.05 + d) * 0.25)
      } else {
        g.moveTo(p[0][0], p[0][1])
        for (let k = 1; k < p.length; k++) g.lineTo(p[k][0], p[k][1])
        if (p.length === 1) g.lineTo(p[0][0] + 0.01, p[0][1])
      }
      g.stroke()
      if (open) {
        g.beginPath()
        g.arc(last[0], last[1], d, 0, Math.PI * 2)
        g.fill()
      }
    }
    g.restore()
  }

  private kerf(p: readonly Pt[]) {
    const g = this.g
    g.save()
    g.setTransform(this.R, 0, 0, this.R, PAD * this.R, PAD * this.R)
    g.globalCompositeOperation = 'destination-out'
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.lineWidth = KERF
    g.strokeStyle = '#000'
    g.beginPath()
    g.moveTo(p[0][0], p[0][1])
    for (let k = 1; k < p.length; k++) g.lineTo(p[k][0], p[k][1])
    if (p.length === 1) g.lineTo(p[0][0] + 0.01, p[0][1])
    g.stroke()
    g.restore()
  }

  /**
   * One step of a stroke in progress (the whole stroke so far, wedge px): the model takes the newest segment, the
   * band is repainted over the last few points (square at their start), then the kerf. Returns cells removed.
   */
  cut(stroke: readonly Pt[]): number {
    const L = stroke.length
    if (!L) return 0
    const a = stroke[Math.max(0, L - 2)]
    const b = stroke[L - 1]
    const n = this.sheet.cutSegment(a[0], a[1], b[0], b[1])
    const tail = stroke.slice(Math.max(0, L - 10))
    this.bandAlong(tail, L > tail.length)
    this.kerf(stroke.slice(Math.max(0, L - 2)))
    this.version++
    return n
  }

  /** the stroke is over: its whole band repainted at once (clean round ends), then its kerf */
  finish(stroke: readonly Pt[]) {
    if (stroke.length < 2) return
    this.bandAlong(stroke)
    this.kerf(stroke)
    this.sweep(stroke)
    this.version++
  }

  /** a whole polyline at once (scripted cuts): band, kerf, model */
  cutPoly(p: readonly Pt[]) {
    for (let k = 1; k < p.length; k++) this.sheet.cutSegment(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1])
    this.bandAlong(p)
    this.kerf(p)
    this.sweep(p)
    this.version++
  }

  /**
   * Make the bitmap agree with the model round a path: a pixel stays only if its cell is paper or it is within
   * 0.8 px of a paper cell (the antialiased edge). The kerf on the bitmap is a 3 px line but the model takes whole
   * 2 px cells, so a cell can be cut while a corner of its pixels survives the line: a crumb in a hole.
   */
  private sweep(p: readonly Pt[]) {
    const R = this.R
    let x0 = 1e9
    let y0 = 1e9
    let x1 = -1e9
    let y1 = -1e9
    for (const q of p) {
      if (q[0] < x0) x0 = q[0]
      if (q[0] > x1) x1 = q[0]
      if (q[1] < y0) y0 = q[1]
      if (q[1] > y1) y1 = q[1]
    }
    const X0 = Math.max(0, Math.floor((x0 - 6 + PAD) * R))
    const Y0 = Math.max(0, Math.floor((y0 - 6 + PAD) * R))
    const X1 = Math.min(this.c.width, Math.ceil((x1 + 6 + PAD) * R))
    const Y1 = Math.min(this.c.height, Math.ceil((y1 + 6 + PAD) * R))
    if (X1 <= X0 || Y1 <= Y0) return
    const W = X1 - X0
    const Hh = Y1 - Y0
    const im = this.g.getImageData(X0, Y0, W, Hh)
    const d = im.data
    const grid = this.sheet.grid
    const paperAt = (i: number, j: number) => i >= 0 && j >= 0 && i < G && j < G && grid[j * G + i] === 1
    let changed = false
    for (let py = 0; py < Hh; py++) {
      const wy = (Y0 + py + 0.5) / R - PAD
      const j = Math.floor(wy / CELL)
      for (let px = 0; px < W; px++) {
        const o = (py * W + px) * 4 + 3
        if (!d[o]) continue
        const wx = (X0 + px + 0.5) / R - PAD
        const i = Math.floor(wx / CELL)
        if (paperAt(i, j)) continue
        let near = false
        for (let dj = -1; dj <= 1 && !near; dj++)
          for (let di = -1; di <= 1 && !near; di++) {
            const a = i + di
            const b = j + dj
            // cells past a fold or the open edge count by their mirror inside the paper
            const ai = a < 0 ? -1 - a : a
            const bj = b < 0 ? -1 - b : b
            if (!paperAt(ai, bj) && !(ai + bj >= G && paperAt(G - 1 - bj, G - 1 - ai))) continue
            const ex = Math.max(a * CELL - wx, 0, wx - (a + 1) * CELL)
            const ey = Math.max(b * CELL - wy, 0, wy - (b + 1) * CELL)
            if (ex * ex + ey * ey < 0.64) near = true
          }
        if (!near) {
          d[o] = 0
          changed = true
        }
      }
    }
    if (changed) this.g.putImageData(im, X0, Y0)
  }

  /**
   * The largest-piece rule: label the pieces, keep the largest, lift every other one out of the bitmap. Each
   * pixel goes with the piece whose cell it is in; a pixel in a cut cell (the antialiased edge) goes with the
   * nearest paper cell around it.
   */
  settle(): Scrap[] {
    const before = new Uint8Array(this.sheet.grid)
    const pieces = this.sheet.settle()
    if (!pieces.length) return []
    const out: Scrap[] = []
    const mark = new Int16Array(G * G).fill(-1)
    // kept cells are 0, fallen pieces 1..n, cut cells -1
    for (let k = 0; k < G * G; k++) if (before[k]) mark[k] = 0
    pieces.forEach((p, n) => {
      for (const k of p.cells) mark[k] = n + 1
    })
    for (let n = 0; n < pieces.length; n++) out.push(this.lift(pieces[n], mark, n + 1))
    this.version++
    return out
  }

  private lift(p: Piece, mark: Int16Array, id: number): Scrap {
    const R = this.R
    // box in wedge px, one cell of margin
    const x0 = Math.max(-PAD, p.i0 * CELL - CELL)
    const y0 = Math.max(-PAD, p.j0 * CELL - CELL)
    const x1 = Math.min(LEG + PAD, (p.i1 + 1) * CELL + CELL)
    const y1 = Math.min(LEG + PAD, (p.j1 + 1) * CELL + CELL)
    const X0 = Math.floor((x0 + PAD) * R)
    const Y0 = Math.floor((y0 + PAD) * R)
    const W = Math.max(1, Math.ceil((x1 + PAD) * R) - X0)
    const Hh = Math.max(1, Math.ceil((y1 + PAD) * R) - Y0)
    const src = this.g.getImageData(X0, Y0, W, Hh)
    const dst = new ImageData(W, Hh)
    const s = src.data
    const d = dst.data
    for (let py = 0; py < Hh; py++) {
      const wy = (Y0 + py + 0.5) / R - PAD
      const j = Math.floor(wy / CELL)
      for (let px = 0; px < W; px++) {
        const o = (py * W + px) * 4
        if (!s[o + 3]) continue
        const wx = (X0 + px + 0.5) / R - PAD
        const i = Math.floor(wx / CELL)
        let who = -2
        if (i >= 0 && j >= 0 && i < G && j < G && mark[j * G + i] >= 0) who = mark[j * G + i]
        else {
          // nearest labelled cell centre within one cell
          let best = 1e9
          // (two cells out: a thin piece on a fold can have nothing but cut cells beside the paper's margin)
          for (let dj = -2; dj <= 2; dj++)
            for (let di = -2; di <= 2; di++) {
              const a = i + di
              const b = j + dj
              if (a < 0 || b < 0 || a >= G || b >= G) continue
              const m = mark[b * G + a]
              if (m < 0) continue
              const ex = 1 + a * CELL - wx
              const ey = 1 + b * CELL - wy
              const dd = ex * ex + ey * ey
              if (dd < best) (best = dd), (who = m)
            }
        }
        if (who === -2) {
          // a stray edge pixel with only cut cells round it: dust, gone
          s[o + 3] = 0
          continue
        }
        if (who !== id) continue
        d[o] = s[o]
        d[o + 1] = s[o + 1]
        d[o + 2] = s[o + 2]
        d[o + 3] = s[o + 3]
        s[o + 3] = 0
      }
    }
    this.g.putImageData(src, X0, Y0)
    const c = makeCanvas(W, Hh)
    c.getContext('2d')!.putImageData(dst, 0, 0)
    let sx = 0
    let sy = 0
    for (const k of p.cells) {
      sx += 1 + (k % G) * CELL
      sy += 1 + Math.floor(k / G) * CELL
    }
    return { c, x: X0 / R - PAD, y: Y0 / R - PAD, cx: sx / p.cells.length, cy: sy / p.cells.length, cells: p.cells.length, r: R }
  }
}
