// Snip and Unfold: the window, where the flowers go. Daylight; an old wooden casement painted green with the
// paint chipped at the corners; two panes of frosted glass with ice ferns growing in from the corners and a
// blurred snowy yard beyond. Baked once per resize (and when a tape label changes); snow and flowers on top.
import { DESIGN_H, LOWER, PANE_X0, PANE_X1, UPPER, type View, blurred, makeCanvas, rng } from './geom'

const GREEN = '#3F6B57'
const FRAME = { x0: 20, x1: 370, y0: 110, y1: 662 }
const MULL = { y0: UPPER.y1, y1: LOWER.y0 }

export interface Tapes {
  upper: string
  lower: string
  /** the upper tape at the top of its pane (a friend's flower may be square to the edges and cover it low) */
  upperTop?: boolean
}

export const HAND = '"Kaiti SC","STKaiti","KaiTi","Xingkai SC","Baoli SC","LXGW WenKai",cursive'

const panes = [UPPER, LOWER]

/** the ice: fern-like feathers growing in from a corner (white at 60%) */
function fern(g: CanvasRenderingContext2D, r: () => number, x: number, y: number, a: number, len: number, w: number, depth: number) {
  let px = x
  let py = y
  let ang = a
  const steps = Math.max(3, Math.round(len / 5))
  for (let k = 0; k < steps; k++) {
    ang += (r() - 0.5) * 0.18
    const nx = px + Math.cos(ang) * (len / steps)
    const ny = py + Math.sin(ang) * (len / steps)
    g.lineWidth = w * (1 - k / steps) + 0.25
    g.beginPath()
    g.moveTo(px, py)
    g.lineTo(nx, ny)
    g.stroke()
    // side barbs, both sides, swept forward
    if (depth > 0 && k % 1 === 0) {
      const bl = (len / steps) * (1.4 + r() * 1.6) * (1 - k / steps) + 1.5
      for (const s of [-1, 1]) {
        const ba = ang + s * (0.75 + r() * 0.35)
        if (depth > 1 && r() < 0.32) fern(g, r, nx, ny, ba, bl * 2.2, w * 0.55, depth - 1)
        else {
          g.lineWidth = 0.35
          g.beginPath()
          g.moveTo(nx, ny)
          g.lineTo(nx + Math.cos(ba) * bl, ny + Math.sin(ba) * bl)
          g.stroke()
        }
      }
    }
    px = nx
    py = ny
  }
}

export function bakeWindow(v: View, tapes: Tapes): HTMLCanvasElement {
  const c = makeCanvas(v.w * v.dpr, v.h * v.dpr)
  const g = c.getContext('2d')!
  const r = rng(41)
  g.scale(v.dpr, v.dpr)
  // the wall: whitewashed lime, a little uneven
  g.fillStyle = '#E6E0D2'
  g.fillRect(0, 0, v.w, v.h)
  g.translate(v.ox, v.oy)
  g.scale(v.s, v.s)
  const X0 = -v.ox / v.s
  const Y0 = -v.oy / v.s
  const X1 = (v.w - v.ox) / v.s
  const Y1 = (v.h - v.oy) / v.s
  for (let k = 0; k < 60; k++) {
    const x = X0 + r() * (X1 - X0)
    const y = Y0 + r() * (Y1 - Y0)
    const rad = 30 + r() * 120
    const gr = g.createRadialGradient(x, y, 0, x, y, rad)
    gr.addColorStop(0, r() < 0.6 ? 'rgba(180,168,140,0.07)' : 'rgba(255,255,250,0.10)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  // daylight from the window falls on the wall around it
  const glow = g.createRadialGradient(195, 390, 120, 195, 390, 460)
  glow.addColorStop(0, 'rgba(255,255,255,0.18)')
  glow.addColorStop(1, 'rgba(120,110,95,0.10)')
  g.fillStyle = glow
  g.fillRect(X0, Y0, X1 - X0, Y1 - Y0)

  // the casement's shadow on the wall (the glass is drawn over it)
  blurred(g, 5 * v.s * v.dpr, (h) => {
    h.fillStyle = 'rgba(60,50,40,0.18)'
    h.fillRect(FRAME.x0 + 3, FRAME.y0 + 5, FRAME.x1 - FRAME.x0, FRAME.y1 - FRAME.y0)
  })

  // ---- the glass: yard beyond, frost, ferns ----
  for (const p of panes) {
    const w = PANE_X1 - PANE_X0
    const h = p.y1 - p.y0
    g.save()
    g.beginPath()
    g.rect(PANE_X0, p.y0, w, h)
    g.clip()
    // the yard: sky white, snow on the ground, two soft grey-blue shapes (a wall, a tree), all out of focus
    const sky = g.createLinearGradient(0, UPPER.y0, 0, LOWER.y1)
    sky.addColorStop(0, '#FAFCFD')
    sky.addColorStop(0.55, '#EEF2F5')
    sky.addColorStop(1, '#F6F8FA')
    g.fillStyle = sky
    g.fillRect(PANE_X0, p.y0, w, h)
    blurred(g, 14 * v.s * v.dpr, (h) => {
      h.fillStyle = 'rgba(122,140,160,0.2)'
      h.beginPath()
      h.ellipse(110, 300, 70, 120, 0.1, 0, Math.PI * 2)
      h.fill()
      h.fillStyle = 'rgba(140,152,170,0.16)'
      h.fillRect(170, 455, 220, 80)
      h.fillStyle = 'rgba(255,255,255,0.8)'
      h.fillRect(PANE_X0 - 20, 520, w + 40, 160)
    })
    // the frost over it: white-blue, thicker toward the edges
    g.fillStyle = 'rgba(238,243,246,0.55)'
    g.fillRect(PANE_X0, p.y0, w, h)
    const fg = g.createRadialGradient(195, (p.y0 + p.y1) / 2, 60, 195, (p.y0 + p.y1) / 2, 210)
    fg.addColorStop(0, 'rgba(232,238,242,0)')
    fg.addColorStop(1, 'rgba(236,242,246,0.7)')
    g.fillStyle = fg
    g.fillRect(PANE_X0, p.y0, w, h)
    // ice ferns from the corners and the lower edge
    g.strokeStyle = 'rgba(255,255,255,0.6)'
    g.lineCap = 'round'
    const corners: [number, number, number][] = [
      [PANE_X0, p.y1, -0.9],
      [PANE_X1, p.y1, -2.25],
      [PANE_X0, p.y0, 0.75],
      [PANE_X1, p.y0, 2.4],
    ]
    for (const [x, y, a] of corners) for (let k = 0; k < 5; k++) fern(g, r, x, y, a + (r() - 0.5) * 1.1, 40 + r() * 60, 1.3, 2)
    for (let k = 0; k < 6; k++) fern(g, r, PANE_X0 + 20 + r() * (w - 40), p.y1, -Math.PI / 2 + (r() - 0.5) * 1.2, 20 + r() * 40, 1, 2)
    // a frost haze on the ferns
    g.fillStyle = 'rgba(255,255,255,0.08)'
    g.fillRect(PANE_X0, p.y0, w, h)
    // the glass catches the light: one faint diagonal sheen
    const sh = g.createLinearGradient(PANE_X0, p.y0, PANE_X1, p.y1)
    sh.addColorStop(0.25, 'rgba(255,255,255,0)')
    sh.addColorStop(0.32, 'rgba(255,255,255,0.18)')
    sh.addColorStop(0.4, 'rgba(255,255,255,0)')
    g.fillStyle = sh
    g.fillRect(PANE_X0, p.y0, w, h)
    // the inner shadow of the frame on the glass
    g.strokeStyle = 'rgba(30,50,40,0.18)'
    g.lineWidth = 6
    g.strokeRect(PANE_X0 - 1, p.y0 - 1, w + 2, h + 2)
    g.restore()
  }

  // ---- the casement ----
  g.save()
  const framePath = new Path2D()
  framePath.rect(FRAME.x0, FRAME.y0, FRAME.x1 - FRAME.x0, FRAME.y1 - FRAME.y0)
  for (const p of panes) framePath.rect(PANE_X1, p.y0, PANE_X0 - PANE_X1, p.y1 - p.y0)
  g.clip(framePath, 'evenodd')
  g.fillStyle = GREEN
  g.fillRect(FRAME.x0, FRAME.y0, FRAME.x1 - FRAME.x0, FRAME.y1 - FRAME.y0)
  // brush marks in the paint, along the wood
  for (let k = 0; k < 500; k++) {
    const vert = r() < 0.5
    const x = FRAME.x0 + r() * (FRAME.x1 - FRAME.x0)
    const y = FRAME.y0 + r() * (FRAME.y1 - FRAME.y0)
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,20,10,0.07)'
    if (vert) g.fillRect(x, y, 0.8, 8 + r() * 30)
    else g.fillRect(x, y, 8 + r() * 30, 0.8)
  }
  // bevels: light on the top-left faces, dark on the bottom-right, round each opening and the outside
  const bevel = (x0: number, y0: number, x1: number, y1: number, inner: boolean) => {
    const d = 3
    g.fillStyle = inner ? 'rgba(10,30,20,0.35)' : 'rgba(255,255,240,0.22)'
    g.fillRect(x0, y0 - (inner ? d : 0), x1 - x0, d)
    g.fillRect(x0 - (inner ? d : 0), y0, d, y1 - y0)
    g.fillStyle = inner ? 'rgba(255,255,240,0.2)' : 'rgba(10,30,20,0.3)'
    g.fillRect(x0, y1 - (inner ? 0 : d), x1 - x0, d)
    g.fillRect(x1 - (inner ? 0 : d), y0, d, y1 - y0)
  }
  bevel(FRAME.x0, FRAME.y0, FRAME.x1, FRAME.y1, false)
  for (const p of panes) bevel(PANE_X0, p.y0, PANE_X1, p.y1, true)
  // joints of the frame (a hairline where the rails meet the stiles)
  g.fillStyle = 'rgba(10,25,18,0.35)'
  g.fillRect(PANE_X0 - 1, FRAME.y0, 0.7, UPPER.y0 - FRAME.y0)
  g.fillRect(PANE_X1, FRAME.y0, 0.7, UPPER.y0 - FRAME.y0)
  g.fillRect(PANE_X0 - 1, LOWER.y1, 0.7, FRAME.y1 - LOWER.y1)
  g.fillRect(PANE_X1, LOWER.y1, 0.7, FRAME.y1 - LOWER.y1)
  // chipped paint at the corners: the grey primer and the bare wood under it
  const chip = (x: number, y: number, s: number) => {
    const n = 7 + Math.floor(r() * 4)
    const pts: [number, number][] = []
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      const rr = s * (0.55 + r() * 0.6)
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7])
    }
    g.fillStyle = '#9C9A88'
    g.beginPath()
    pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b)))
    g.closePath()
    g.fill()
    g.fillStyle = '#8A6A48'
    g.beginPath()
    pts.forEach(([a, b], k) => (k ? g.lineTo(x + (a - x) * 0.55, y + (b - y) * 0.55) : g.moveTo(x + (a - x) * 0.55, y + (b - y) * 0.55)))
    g.closePath()
    g.fill()
    g.strokeStyle = 'rgba(20,40,30,0.5)'
    g.lineWidth = 0.6
    g.beginPath()
    pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b)))
    g.closePath()
    g.stroke()
  }
  chip(FRAME.x0 + 6, FRAME.y0 + 5, 7)
  chip(FRAME.x1 - 8, FRAME.y0 + 8, 5)
  chip(FRAME.x0 + 7, FRAME.y1 - 9, 9)
  chip(FRAME.x1 - 6, FRAME.y1 - 7, 6)
  chip(PANE_X1 + 9, MULL.y0 + 9, 4)
  chip(PANE_X0 - 9, MULL.y1 - 6, 4)
  // the latch on the mullion, black iron
  g.fillStyle = '#26282A'
  g.fillRect(PANE_X1 - 30, MULL.y0 + 5, 22, 9)
  g.fillStyle = 'rgba(255,255,255,0.25)'
  g.fillRect(PANE_X1 - 30, MULL.y0 + 5, 22, 1.5)
  g.restore()
  // the sill
  g.fillStyle = '#D6CFBE'
  g.fillRect(FRAME.x0 - 14, FRAME.y1, FRAME.x1 - FRAME.x0 + 28, 14)
  g.fillStyle = 'rgba(80,70,55,0.25)'
  g.fillRect(FRAME.x0 - 14, FRAME.y1 + 14, FRAME.x1 - FRAME.x0 + 28, 5)
  g.fillStyle = 'rgba(255,255,255,0.4)'
  g.fillRect(FRAME.x0 - 14, FRAME.y1, FRAME.x1 - FRAME.x0 + 28, 1.5)

  // ---- the tape labels ----
  // Grandma's tape low on her pane, yours high on yours: both labels sit by the join, where the card looks.
  // A friend's flower can reach the pane's corners, so its tape goes on the frame above, like yours on the mullion.
  tape(g, r, PANE_X0 - 12, tapes.upperTop ? UPPER.y0 - 10 : UPPER.y1 - 30, -0.05, tapes.upper)
  tape(g, r, PANE_X0 - 12, LOWER.y0 - 10, 0.035, tapes.lower)

  // daylight grain
  void DESIGN_H
  return c
}

/** a strip of masking tape, torn at both ends, with a handwritten label */
function tape(g: CanvasRenderingContext2D, r: () => number, x: number, y: number, rot: number, text: string) {
  g.save()
  g.font = `600 17px ${HAND}`
  const tw = g.measureText(text).width
  const w = Math.max(70, tw + 26)
  const h = 25
  g.translate(x, y)
  g.rotate(rot)
  const p = new Path2D()
  // torn ends: zigzag
  p.moveTo(0, 0)
  p.lineTo(w, 0)
  for (let k = 1; k <= 6; k++) p.lineTo(w + (k % 2 ? 2.2 : -0.5) + r() * 1.2, (k / 6) * h)
  p.lineTo(0, h)
  for (let k = 5; k >= 0; k--) p.lineTo((k % 2 ? -2 : 0.6) - r() * 1.2, (k / 6) * h)
  p.closePath()
  g.fillStyle = 'rgba(40,30,20,0.18)'
  g.translate(1, 1.5)
  g.fill(p)
  g.translate(-1, -1.5)
  g.fillStyle = 'rgba(236,224,190,0.93)'
  g.fill(p)
  // crepe texture of masking tape
  g.save()
  g.clip(p)
  for (let k = 0; k < 40; k++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(150,130,90,0.08)'
    g.fillRect(r() * w, 0, 0.8 + r(), h)
  }
  g.restore()
  // the writing: a marker, by hand
  g.fillStyle = '#23201C'
  g.textBaseline = 'middle'
  let cx = 13
  for (const ch of text) {
    g.save()
    g.translate(cx, h / 2 + 1 + (r() - 0.5) * 1.6)
    g.rotate((r() - 0.5) * 0.12)
    g.fillText(ch, 0, 0)
    g.restore()
    cx += g.measureText(ch).width
  }
  g.restore()
}

export interface Flake {
  x: number
  y: number
  r: number
  v: number
  ph: number
}

export function makeSnow(r: () => number): Flake[] {
  const f: Flake[] = []
  for (let k = 0; k < 26; k++) f.push({ x: PANE_X0 + r() * (PANE_X1 - PANE_X0), y: UPPER.y0 + r() * (LOWER.y1 - UPPER.y0), r: 1 + r() * 2.2, v: 10 + r() * 16, ph: r() * 6 })
  return f
}

/** snow outside, seen through the frost (so faint), only on the panes */
export function drawSnow(g: CanvasRenderingContext2D, flakes: Flake[], dt: number, t: number, alpha: number) {
  g.save()
  g.beginPath()
  for (const p of panes) g.rect(PANE_X0, p.y0, PANE_X1 - PANE_X0, p.y1 - p.y0)
  g.clip()
  g.fillStyle = `rgba(255,255,255,${0.75 * alpha})`
  for (const f of flakes) {
    f.y += f.v * dt
    if (f.y > LOWER.y1 + 4) f.y = UPPER.y0 - 4
    const x = f.x + Math.sin(t * 0.0008 + f.ph) * 6
    g.beginPath()
    g.arc(x, f.y, f.r, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
}
