// Snip and Unfold / 剪窗花: a square of red paper folded three times into a triangle of eight layers, on an old
// newspaper. Drag the scissors through it; whatever a cut separates from the largest piece falls to the scrap
// pile. Press Unfold: three flips, and every cut is there eight times. The flower goes on the window, in the
// pane under Grandma's.
import { BOWL, DESIGN_H, DESIGN_W, FLOWER_PX, LEGPX, LOWER, M, PILE, SCISSORS_REST, UPPER, type View, clamp, easeInOut, lerp, makeCanvas, rng, smooth } from './geom'
import { LEG, type Pt, type Whole, arc, circle, grandmaCuts } from './model'
import { BACK, PAD, Paper, type Scrap, bakeFibre } from './paper'
import { type Mat, bakeFlower, bakeShadow, copiesAfter, drawCopy, mul, partial, D, V } from './unfold'
import { bakeNewspaper, drawBowl, drawScissors, type ScissorsPose } from './table'
import { type Flake, type Tapes, bakeWindow, drawSnow, makeSnow } from './window'
import { runLoop, setupCanvas } from './engine/juice'
import { live } from './share'

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
const DEV = import.meta.env.DEV

// ?seed=<n> makes every random choice repeatable (dev, and the gate stills)
if (Q.has('seed') && (DEV || SHOT)) {
  let a = Number(Q.get('seed')) >>> 0 || 1
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
/** the scissor tip's top speed (px/s): it trails a fast finger */
const TIP_MAX = 520
/** on touch the tip sits above-left of the finger so the finger does not hide it */
const TOUCH_OFF = { x: -34, y: -46 }
/** px of travel per open-and-close of the blades */
const SNICK_PX = 22
const LABEL_MS = 120
/** the scissors at rest point left, their handles up to the right, clear of the bowl */
const REST_ANG = Math.PI - 0.15
// the unfold timeline (ms): three flips of 350 with beats of 250, then the camera settles
const FLIP = 350
const BEAT = 250
const flipAt = (k: number) => k * (FLIP + BEAT)
const UNFOLD_END = flipAt(2) + FLIP + 300
const FADE = [900, 1500]
const PASTE = 520
const PAT = 160
const FLUTTER = 900
/** the camera at the end of each flip: the centre C on screen (design px) and the scale */
const CAM = [
  { x: M.x, y: M.y + LEGPX, s: 1 },
  { x: M.x, y: M.y + LEGPX, s: 1 },
  { x: 195, y: 500, s: 0.6 },
  { x: 195, y: 430, s: 330 / 600 },
]
const UPPER_C = { x: 195, y: (UPPER.y0 + UPPER.y1) / 2 }
const LOWER_C = { x: 195, y: (LOWER.y0 + LOWER.y1) / 2 }

export type Mode = 'cut' | 'unfold' | 'window'

export interface GameHooks {
  onCount(cuts: number, holes: number, flowers: number, mode: Mode): void
  /** the pill: hidden, Unfold, or Cut another */
  onPill(p: 'none' | 'unfold' | 'again'): void
  onReady(): void
  onFirst?(): void
  onLine?(key: string, vars: Record<string, string | number>, ms: number): void
}

export interface GameApi {
  unfold(): void
  again(): void
  dispose(): void
}

interface Flying {
  s: Scrap
  t0: number
  /** start: the piece's centre (design px) */
  x0: number
  y0: number
  /** landing: centre, turn, scale */
  x1: number
  y1: number
  rot: number
  k: number
}

interface Flutter {
  copies: Mat[]
  /** centre in sheet coords */
  cx: number
  cy: number
  vx: number
  spin: number
  flip: number
  ph: number
}

export function startGame(canvas: HTMLCanvasElement, hooks: GameHooks, tapes: Tapes): GameApi {
  const view: View = { s: 1, ox: 0, oy: 0, w: 0, h: 0, dpr: 1, desktop: false }
  const dprCap = (DEV || SHOT) && Q.get('dpr') ? Number(Q.get('dpr')) : 2
  let R = 2
  let table: HTMLCanvasElement | null = null
  let win: HTMLCanvasElement | null = null
  let pile: HTMLCanvasElement | null = null
  let flapLayer: HTMLCanvasElement | null = null
  const piled: { s: Scrap; x: number; y: number; rot: number; k: number }[] = []

  // ---------- state ----------
  let fibre: HTMLCanvasElement | null = null
  let paper: Paper
  let shadow: { c: HTMLCanvasElement; pad: number } | null = null
  let shadowV = -1
  let mode: Mode = 'cut'
  let modeAt = 0
  let cuts = 0
  let holes = 0
  let flowers = 0
  let state: Whole = 'whole'
  const flying: Flying[] = []
  let flutters: Flutter[] = []
  const sc: ScissorsPose = { x: SCISSORS_REST.x, y: SCISSORS_REST.y, ang: REST_ANG, open: 0, lift: 0 }
  let travel = 0
  let target: { x: number; y: number } | null = null
  /** the finger is down; `hop`: the scissors are still on their way to it, lifted */
  let down = false
  let hop = false
  let stroke: Pt[] = []
  let strokeCut = 0
  let lastLabel = 0
  let removedAny = false
  let touched = false
  // the window
  let upperF: HTMLCanvasElement | null = null
  let lowerF: HTMLCanvasElement | null = null
  let oldLower: { f: HTMLCanvasElement; at: number } | null = null
  let newF: HTMLCanvasElement | null = null
  let grandma: Paper | null = null
  const snow: Flake[] = makeSnow(rng(3))
  let frozen = false
  /** a frozen unfold time for the stills (ms), or -1 */
  let freezeT = -1

  const { stage, dispose: disposeCanvas } = setupCanvas(
    canvas,
    (s) => {
      view.w = s.w
      view.h = s.h
      view.dpr = s.dpr
      view.desktop = s.w > s.h * 1.1
      view.s = view.desktop ? Math.min(s.h / (DESIGN_H + 20), s.w / (DESIGN_W + 200)) : Math.min(s.w / DESIGN_W, s.h / DESIGN_H)
      view.ox = (s.w - DESIGN_W * view.s) / 2
      view.oy = (s.h - DESIGN_H * view.s) / 2
      R = Math.min(dprCap, view.s * view.dpr)
      table = bakeTable()
      win = null
      pile = makeCanvas(view.w * view.dpr, view.h * view.dpr)
      for (const p of piled) drawPiled(p)
      flapLayer = makeCanvas(view.w * view.dpr, view.h * view.dpr)
    },
    dprCap,
  )

  function bakeTable() {
    const c = bakeNewspaper(view)
    const g = c.getContext('2d')!
    g.setTransform(view.s * view.dpr, 0, 0, view.s * view.dpr, view.ox * view.dpr, view.oy * view.dpr)
    drawBowl(g)
    return c
  }
  const windowBg = () => (win ??= bakeWindow(view, tapes))

  fibre = bakeFibre(LEG + PAD * 2, LEG + PAD * 2, R, [200, 22, 29], 11)
  paper = new Paper(R, fibre)

  // ---------- coordinates ----------
  const toDesign = (cx: number, cy: number) => ({ x: (cx - view.ox) / view.s, y: (cy - view.oy) / view.s })
  const toWedge = (x: number, y: number): Pt => [x - M.x, y - M.y]

  // ---------- cutting ----------
  function cutAt(x: number, y: number) {
    stroke.push(toWedge(x, y))
    const n = paper.cut(stroke)
    strokeCut += n
  }

  function label(now: number) {
    lastLabel = now
    const fell = paper.settle()
    for (const s of fell) {
      if (s.cells < 6) continue
      launch(s, now)
    }
    return fell.length
  }

  function launch(s: Scrap, now: number) {
    const r = Math.random
    const big = Math.max(s.c.width, s.c.height) / R
    const k = Math.min(1, 96 / big)
    const a = r() * Math.PI * 2
    const d = 6 + r() * 26
    flying.push({ s, t0: now, x0: M.x + s.cx, y0: M.y + s.cy, x1: PILE.x + Math.cos(a) * d * 1.3, y1: PILE.y + Math.sin(a) * d * 0.7, rot: (r() - 0.5) * 2.4, k })
  }

  function land(f: Flying) {
    const p = { s: f.s, x: f.x1, y: f.y1, rot: f.rot, k: f.k }
    piled.push(p)
    drawPiled(p)
  }

  function drawPiled(p: { s: Scrap; x: number; y: number; rot: number; k: number }) {
    if (!pile) return
    const g = pile.getContext('2d')!
    g.setTransform(view.s * view.dpr, 0, 0, view.s * view.dpr, view.ox * view.dpr, view.oy * view.dpr)
    scrapAt(g, p.s, p.x, p.y, p.rot, p.k, 0)
  }

  /** a scrap drawn with its centre at (x, y), turned and scaled, `lift` px off the table */
  function scrapAt(g: CanvasRenderingContext2D, s: Scrap, x: number, y: number, rot: number, k: number, lift: number) {
    const w = s.c.width / R
    const h = s.c.height / R
    const ox = s.cx - s.x
    const oy = s.cy - s.y
    g.save()
    g.translate(x, y)
    g.rotate(rot)
    g.scale(k, k)
    // its shadow: the scrap's own shape, dark and soft
    g.save()
    g.globalAlpha = 0.3
    g.filter = 'brightness(0) blur(1.5px)'
    g.drawImage(s.c, -ox + 2 + lift * 0.6, -oy + 2.5 + lift, w, h)
    g.restore()
    g.drawImage(s.c, -ox, -oy, w, h)
    g.restore()
  }

  // ---------- input ----------
  function onDown(e: PointerEvent) {
    if (frozen) return
    if (!touched) {
      touched = true
      hooks.onFirst?.()
    }
    if (mode !== 'cut') return
    canvas.setPointerCapture?.(e.pointerId)
    down = true
    hop = true
    setTarget(e)
  }
  function setTarget(e: PointerEvent) {
    const p = toDesign(e.clientX, e.clientY)
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen'
    target = { x: p.x + (touch ? TOUCH_OFF.x : 0), y: p.y + (touch ? TOUCH_OFF.y : 0) }
  }
  function onMove(e: PointerEvent) {
    if (!down || mode !== 'cut') return
    setTarget(e)
  }
  function onUp() {
    if (!down) return
    down = false
    if (hop && target) {
      // a tap: the scissors still poke where they were going
      sc.x = target.x
      sc.y = target.y
      hop = false
      stroke = []
      cutAt(sc.x, sc.y)
    }
    endStroke(performance.now())
    target = null
  }

  function endStroke(now: number) {
    paper.finish(stroke)
    label(now)
    if (strokeCut > 0) {
      cuts++
      removedAny = true
      holes = paper.sheet.counts().holes
      hooks.onCount(cuts, holes, flowers, mode)
      hooks.onPill('unfold')
    }
    stroke = []
    strokeCut = 0
    if (!SHOT) window.setTimeout(prebake, 250)
  }

  /** the flower for the paste, baked in the pause after a stroke, so pressing Unfold does not stall on it */
  let baked: { v: number; f: HTMLCanvasElement } | null = null
  function prebake() {
    if (down || mode !== 'cut' || baked?.v === paper.version || paper.sheet.state() !== 'whole') return
    baked = { v: paper.version, f: bakeFlower(paper, 330 * view.s, view.dpr) }
  }

  // ---------- the unfold ----------
  function unfold() {
    if (mode !== 'cut' || !removedAny) return
    if (down) {
      down = false
      endStroke(performance.now())
    }
    for (const f of flying.splice(0)) land(f)
    state = paper.sheet.state()
    mode = 'unfold'
    modeAt = performance.now()
    hooks.onPill('none')
    prepWindow()
    if (state === 'whole') newF = baked?.v === paper.version ? baked.f : bakeFlower(paper, 330 * view.s, view.dpr)
    else flutters = makeFlutters(state)
    baked = null
  }

  function prepWindow() {
    if (!grandma) {
      grandma = new Paper(R, fibre!)
      for (const c of grandmaCuts()) {
        grandma.cutPoly(c)
        grandma.settle()
      }
    }
    upperF ??= bakeFlower(grandma, FLOWER_PX * view.s, view.dpr)
  }

  function makeFlutters(st: Whole): Flutter[] {
    const all = copiesAfter(3)
    const used = new Set<number>()
    const out: Flutter[] = []
    const t = paper.sheet.touches()
    const same = (a: Mat, b: Mat) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9)
    // the kept piece's centre in sheet coords, for each copy
    let sx = 0
    let sy = 0
    let n = 0
    const g = paper.sheet.grid
    for (let k = 0; k < g.length; k += 7)
      if (g[k]) {
        sx += 1 + (k % 150) * 2
        sy += 1 + Math.floor(k / 150) * 2 - LEG
        n++
      }
    const c0 = [sx / Math.max(1, n), sy / Math.max(1, n)]
    const r = Math.random
    all.forEach((m, i) => {
      if (used.has(i)) return
      used.add(i)
      const copies = [m]
      if (st === 'four') {
        const partner = mul(m, t.ck ? D : V)
        const j = all.findIndex((q, jj) => !used.has(jj) && same(q, partner))
        if (j >= 0) {
          used.add(j)
          copies.push(all[j])
        }
      }
      let cx = 0
      let cy = 0
      for (const q of copies) {
        cx += q[0] * c0[0] + q[2] * c0[1]
        cy += q[1] * c0[0] + q[3] * c0[1]
      }
      cx /= copies.length
      cy /= copies.length
      out.push({ copies, cx, cy, vx: cx * 0.18 + (r() - 0.5) * 50, spin: (r() - 0.5) * 3, flip: 5 + r() * 5, ph: r() * 6 })
    })
    return out
  }

  function again() {
    if (mode !== 'window') return
    paper.reset()
    shadowV = -1
    cuts = 0
    holes = 0
    removedAny = false
    flutters = []
    mode = 'cut'
    modeAt = performance.now()
    sc.x = SCISSORS_REST.x
    sc.y = SCISSORS_REST.y
    sc.ang = REST_ANG
    hooks.onCount(0, 0, flowers, mode)
    hooks.onPill('none')
  }

  // ---------- drawing ----------
  const g = stage.ctx
  const designT = () => g.setTransform(view.s * view.dpr, 0, 0, view.s * view.dpr, view.ox * view.dpr, view.oy * view.dpr)

  function ensureShadow() {
    if (shadowV !== paper.version) {
      shadow = bakeShadow(paper)
      shadowV = paper.version
    }
  }

  function drawWedge() {
    designT()
    if (shadow) {
      g.globalAlpha = 0.35
      const s = LEG + shadow.pad * 2
      g.drawImage(shadow.c, M.x - shadow.pad + 3, M.y - shadow.pad + 3, s, s)
      g.globalAlpha = 1
    }
    g.drawImage(paper.c, M.x - PAD, M.y - PAD, LEG + PAD * 2, LEG + PAD * 2)
  }

  /** the camera for unfold time t (ms) */
  function camAt(t: number) {
    let k = 0
    while (k < 2 && t > flipAt(k + 1)) k++
    const a = CAM[k + (t >= flipAt(k) ? 0 : 0)]
    const b = CAM[k + 1]
    const u = easeInOut(clamp((t - flipAt(k)) / (k === 2 ? FLIP + 300 : FLIP + BEAT), 0, 1))
    return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), s: lerp(a.s, b.s, u) }
  }

  /** draw the opening sheet at unfold time t */
  function drawSheet(t: number) {
    const cam = camAt(t)
    let k = 0
    while (k < 2 && t >= flipAt(k + 1)) k++
    const p = clamp((t - flipAt(k)) / FLIP, 0, 1)
    const e = REDUCED ? (p < 0.5 ? 0 : 1) : easeInOut(p)
    const f = 1 - 2 * e
    const done = p >= 1
    const base = copiesAfter(done ? k + 1 : k)
    const flap = done ? [] : base.map((c) => mul(partial(k, f), c))
    ensureShadow()
    designT()
    g.translate(cam.x, cam.y)
    g.scale(cam.s, cam.s)
    const shadowCopy = (m: Mat, dx: number, dy: number, a: number) => {
      if (!shadow) return
      g.save()
      g.globalAlpha = a
      g.translate(dx, dy)
      drawCopy(g, shadow.c, m, shadow.pad)
      g.restore()
    }
    for (const m of base) shadowCopy(m, 3 / cam.s, 3 / cam.s, 0.35)
    for (const m of base) drawCopy(g, paper.c, m)
    if (!flap.length) return
    // the flap's soft shadow, widest when it stands upright
    const up = 1 - Math.abs(f)
    for (const m of flap) shadowCopy(m, (3 + up * 10) / cam.s, (3 + up * 14) / cam.s, 0.35 * (0.6 + up * 0.4))
    // the flap: its paler back shows once it has passed upright, and takes the light again as it lands
    const back = f < 0 ? smooth(0, 0.12, -f) * (1 - smooth(0.55, 1, -f)) : 0
    const lit = f > 0 ? up * 0.12 : 0
    if (back <= 0.01 && lit <= 0.01) {
      for (const m of flap) drawCopy(g, paper.c, m)
      return
    }
    const L = flapLayer!
    const lg = L.getContext('2d')!
    lg.setTransform(1, 0, 0, 1, 0, 0)
    lg.clearRect(0, 0, L.width, L.height)
    lg.setTransform(g.getTransform())
    for (const m of flap) drawCopy(lg, paper.c, m)
    lg.setTransform(1, 0, 0, 1, 0, 0)
    lg.globalCompositeOperation = 'source-atop'
    lg.fillStyle = back > 0 ? BACK : '#FF6A5A'
    lg.globalAlpha = back > 0 ? back * 0.55 : lit
    lg.fillRect(0, 0, L.width, L.height)
    lg.globalAlpha = 1
    lg.globalCompositeOperation = 'source-over'
    g.save()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.drawImage(L, 0, 0)
    g.restore()
  }

  function drawFlutter(t: number) {
    const cam = CAM[3]
    const u = t / 1000
    ensureShadow()
    designT()
    for (const fl of flutters) {
      const x = cam.x + (fl.cx + fl.vx * u) * cam.s
      const y = cam.y + fl.cy * cam.s + 0.5 * 900 * u * u
      // a slow tumble: the piece turns over about a tilted axis, so it narrows and widens as it falls
      const c = Math.cos(fl.ph + fl.flip * u)
      const sx = Math.sign(c || 1) * Math.max(0.18, Math.abs(c))
      g.save()
      g.translate(x, y)
      g.rotate(fl.spin * u)
      g.scale(sx, 1)
      g.scale(cam.s, cam.s)
      g.translate(-fl.cx, -fl.cy)
      // its shadow on the glass, further off the more it has fallen away from it
      if (shadow)
        for (const m of fl.copies) {
          g.save()
          g.globalAlpha = 0.22 * (1 - u * 0.6)
          g.translate((12 + u * 40) / cam.s, (16 + u * 40) / cam.s)
          drawCopy(g, shadow.c, m, shadow.pad)
          g.restore()
        }
      for (const m of fl.copies) drawCopy(g, paper.c, m)
      g.restore()
    }
  }

  function drawFlying(now: number) {
    designT()
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i]
      const u = clamp((now - f.t0) / 600, 0, 1)
      if (u >= 1 && !frozen) {
        flying.splice(i, 1)
        land(f)
        continue
      }
      const e = easeInOut(u)
      const lift = Math.sin(u * Math.PI) * 14
      const x = lerp(f.x0, f.x1, e) + Math.sin(u * Math.PI) * 18
      const y = lerp(f.y0, f.y1, e) - lift
      scrapAt(g, f.s, x, y, f.rot * e, lerp(1, f.k, e) * (1 + Math.sin(u * Math.PI) * 0.05), lift)
    }
  }

  function drawWindowFlowers(now: number, alpha: number, t: number) {
    designT()
    g.globalAlpha = alpha
    drawSnow(g, snow, frozen ? 0 : 1 / 60, now, 1)
    const size = FLOWER_PX
    if (upperF) g.drawImage(upperF, UPPER_C.x - size / 2, UPPER_C.y - size / 2, size, size)
    if (oldLower) {
      const u = clamp((now - oldLower.at) / 500, 0, 1)
      if (u < 1) {
        g.save()
        g.globalAlpha = alpha * (1 - u)
        g.translate(LOWER_C.x + u * 30, LOWER_C.y + u * u * 260)
        g.rotate(u * 0.5)
        g.drawImage(oldLower.f, -size / 2, -size / 2, size, size)
        g.restore()
      } else oldLower = null
    }
    if (lowerF && !(mode === 'unfold' && t < UNFOLD_END + PASTE + PAT)) g.drawImage(lowerF, LOWER_C.x - size / 2, LOWER_C.y - size / 2, size, size)
    g.globalAlpha = 1
  }

  function render(now: number) {
    g.setTransform(1, 0, 0, 1, 0, 0)
    const t = mode === 'unfold' ? (freezeT >= 0 ? freezeT : now - modeAt) : 0
    // the background: the table, the window, or the one fading into the other
    let winA = 0
    if (mode === 'unfold') winA = smooth(FADE[0], FADE[1], t)
    else if (mode === 'window') winA = 1
    else if (mode === 'cut' && modeAt && now - modeAt < 600) winA = 1 - (now - modeAt) / 600
    if (winA < 1) {
      g.drawImage(table!, 0, 0)
      g.drawImage(pile!, 0, 0)
    }
    if (winA > 0) {
      g.globalAlpha = winA
      g.drawImage(windowBg(), 0, 0)
      g.globalAlpha = 1
      drawWindowFlowers(now, winA, t)
    }
    if (mode === 'cut') {
      if (!down) ensureShadow()
      drawWedge()
      drawFlying(now)
      designT()
      drawScissors(g, sc)
    } else if (mode === 'unfold') {
      if (winA < 1) {
        // the scissors stay on the table as it fades
        designT()
        g.globalAlpha = 1 - winA
        drawScissors(g, sc)
        g.globalAlpha = 1
      }
      if (t < UNFOLD_END) drawSheet(t)
      else if (state === 'whole') drawPaste(t - UNFOLD_END)
      else drawFlutter(t - UNFOLD_END)
    }
  }

  function drawPaste(u: number) {
    if (!newF) return
    const p = clamp(u / PASTE, 0, 1)
    const e = easeInOut(p)
    const pat = p >= 1 ? 1 + 0.035 * Math.sin(clamp((u - PASTE) / PAT, 0, 1) * Math.PI) : 1
    const size = lerp(330, FLOWER_PX, e) * pat
    const x = lerp(CAM[3].x, LOWER_C.x, e)
    const y = lerp(CAM[3].y, LOWER_C.y, e)
    designT()
    // the lifted flower's shadow on the glass, gone as it is pressed flat
    g.save()
    g.globalAlpha = 0.25 * (1 - e)
    g.filter = 'brightness(0) blur(3px)'
    g.drawImage(newF, x - size / 2 + 8 * (1 - e), y - size / 2 + 10 * (1 - e), size, size)
    g.restore()
    g.drawImage(newF, x - size / 2, y - size / 2, size, size)
  }

  // ---------- the loop ----------
  function step(dt: number, now: number) {
    if (mode === 'cut' && !frozen) {
      // the scissors follow the target (or go back to rest)
      if (target) {
        const dx = target.x - sc.x
        const dy = target.y - sc.y
        const d = Math.hypot(dx, dy)
        const max = (hop ? 2400 : TIP_MAX) * dt
        if (d > 0.01) {
          const m = Math.min(d, max)
          const nx = sc.x + (dx / d) * m
          const ny = sc.y + (dy / d) * m
          if (!hop) {
            // turn the blades toward the direction of travel, gently
            const want = Math.atan2(dy, dx)
            let da = want - sc.ang
            da = Math.atan2(Math.sin(da), Math.cos(da))
            sc.ang += da * Math.min(1, dt * 10) * Math.min(1, m / 2)
          }
          sc.x = nx
          sc.y = ny
          if (!hop) {
            travel += m
            sc.open = 0.5 - 0.5 * Math.cos((travel / SNICK_PX) * Math.PI * 2)
            cutAt(sc.x, sc.y)
          }
        }
        if (hop && d < 1) {
          hop = false
          stroke = []
          cutAt(sc.x, sc.y)
        }
        sc.lift = hop ? 10 : 0
        if (down && !hop && now - lastLabel > LABEL_MS) label(now)
      } else {
        sc.open *= Math.max(0, 1 - dt * 8)
        sc.lift = 0
      }
    }
    if (mode === 'unfold' && freezeT < 0) {
      const t = now - modeAt
      const end = state === 'whole' ? UNFOLD_END + PASTE + PAT : UNFOLD_END + FLUTTER
      if (t >= end) {
        mode = 'window'
        modeAt = now
        if (state === 'whole') {
          flowers++
          if (lowerF) oldLower = { f: lowerF, at: now }
          // the flower baked for the paste (330 px) is the one that stays: drawn at 220, no second bake
          lowerF = newF
          newF = null
        }
        hooks.onCount(cuts, holes, flowers, 'window')
        hooks.onPill('again')
      }
    }
    render(now)
  }

  /** dev: the cost of each frame's step and draw (ms, CPU side), with the mode */
  const rts: [number, Mode][] = []
  const stopLoop = runLoop((dt, now) => {
    if (frozen && SHOT) return
    const t0 = DEV ? performance.now() : 0
    step(dt, now)
    if (DEV && rts.length < 5000) rts.push([performance.now() - t0, mode])
  })

  canvas.addEventListener('pointerdown', onDown)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)

  // ---------- scripted cuts (the stills, and dev) ----------
  /** a cut through the game's own path: the tip walks the polyline in steps of 2 px, the rule runs at the end */
  function scriptCut(p: readonly Pt[], settle = true, now = performance.now()) {
    stroke = []
    strokeCut = 0
    let last: Pt | null = null
    for (const q of p) {
      const x = q[0] + M.x
      const y = q[1] + M.y
      if (last) {
        const lx = last[0] + M.x
        const ly = last[1] + M.y
        const d = Math.hypot(x - lx, y - ly)
        const n = Math.max(1, Math.ceil(d / 2))
        for (let k = 1; k <= n; k++) cutAt(lerp(lx, x, k / n), lerp(ly, y, k / n))
        sc.ang = Math.atan2(y - ly, x - lx)
        travel += d
      } else cutAt(x, y)
      last = q
    }
    sc.x = (last?.[0] ?? 0) + M.x
    sc.y = (last?.[1] ?? 0) + M.y
    if (settle) endStroke(now)
  }
  /** land every scrap at once */
  const landAll = () => {
    for (const f of flying.splice(0)) land(f)
  }

  const H = 1.5
  const disc = (x: number, y: number, r: number) => circle(x, y, r - H)
  const tip = (r: number) => arc(0, LEG, r - H, -Math.PI / 2 - 0.2, -Math.PI / 4 + 0.2)
  const tri = (a: Pt, b: Pt, c: Pt): Pt[] => [a, b, c, a]
  const ROW9 = (): Pt[][] => [disc(0, 150, 40), tri([129, 179], [115, 115], [179, 129]), tip(45), disc(70, 80, 24), disc(0, 60, 25)]
  const ROW11 = (): Pt[][] => [disc(0, 150, 48), disc(0, 50, 40), disc(85, 100, 40), disc(150, 150, 46), disc(215, 60, 40), disc(130, 15, 34), disc(60, 200, 22), disc(170, 95, 20), tip(60)]
  const ROW14 = (): Pt[][] => [
    [[24 - H, -6], [24 - H, 290]],
    [[-6, 282 + H * Math.SQRT2], [282 + H * Math.SQRT2, -6]],
  ]

  function pasteNow(cutList: Pt[][]) {
    for (const c of cutList) scriptCut(c)
    landAll()
    state = paper.sheet.state()
    prepWindow()
    flowers++
    lowerF = bakeFlower(paper, FLOWER_PX * view.s, view.dpr)
    mode = 'window'
    hooks.onCount(cuts, holes, flowers, 'window')
    hooks.onPill('again')
  }

  /** the share card's picture: the casement with both panes and both tapes, from the canvas as drawn */
  function snapshot(): HTMLCanvasElement {
    const d = view.dpr
    const x0 = Math.round((view.ox + 14 * view.s) * d)
    const y0 = Math.round((view.oy + 104 * view.s) * d)
    const w = Math.round(362 * view.s * d)
    const h = Math.round(566 * view.s * d)
    const c = makeCanvas(w, h)
    c.getContext('2d')!.drawImage(canvas, x0, y0, w, h, 0, 0, w, h)
    return c
  }

  async function runShot(name: string) {
    frozen = true
    const now = performance.now()
    if (name === 'fold') {
      hooks.onCount(0, 0, 0, 'cut')
    } else if (name === 'cut') {
      // rows 3 and 4: the half-disc has landed on the pile, the V notch is still in the air
      scriptCut(disc(0, 150, 40), true, now - 2000)
      landAll()
      scriptCut(tri([129, 179], [115, 115], [179, 129]), true, now - Number(Q.get('ms') ?? 240))
      // the third cut in progress: a disc at (70, 80), traced two-thirds of the way round
      const c = disc(70, 80, 24)
      scriptCut(c.slice(0, Math.round(c.length * 0.62)), false)
      sc.open = 0.55
      hooks.onCount(cuts, holes, 0, 'cut')
      hooks.onPill('unfold')
    } else if (name === 'open') {
      for (const c of ROW9()) scriptCut(c)
      landAll()
      sc.x = SCISSORS_REST.x
      sc.y = SCISSORS_REST.y
      sc.ang = REST_ANG
      sc.open = 0
      unfold()
      // flip 1 at 67%: the flap has passed upright and shows its paler back
      freezeT = flipAt(0) + FLIP * Number(Q.get('p') ?? 0.67)
    } else if (name === 'window' || name === 'granny') {
      pasteNow(ROW9())
    } else if (name === 'card') {
      pasteNow(ROW9())
      render(performance.now())
      const snap = snapshot()
      const data = { n: flowers, c: cuts, h: holes, g: Math.round(paper.sheet.gone()), st: 1 }
      live.snap = () => snap
      live.data = () => data
    } else if (name === 'heavy') {
      pasteNow(ROW11())
    } else if (name === 'eight') {
      for (const c of ROW14()) scriptCut(c)
      landAll()
      unfold()
      freezeT = UNFOLD_END + Number(Q.get('ms') ?? 300)
    }
    render(performance.now())
    requestAnimationFrame(() => requestAnimationFrame(() => hooks.onReady()))
  }

  if (DEV)
    (window as unknown as { __snip: unknown }).__snip = {
      get: () => ({ mode, cuts, holes, flowers, state: paper.sheet.state(), gone: paper.sheet.gone() }),
      cut: (p: Pt[]) => scriptCut(p),
      rts: () => rts.splice(0),
      /** the paper canvas (or Grandma's), for looking at in dev */
      sheet: (which: 'mine' | 'grandma' = 'mine') => (which === 'grandma' ? grandma : paper)?.c.toDataURL(),
      unfold,
      again,
    }

  if (SHOT) void runShot(SHOT)
  else {
    hooks.onCount(0, 0, 0, 'cut')
    requestAnimationFrame(() => hooks.onReady())
    // bake the window and Grandma's flower while nobody is cutting yet, one at a time, so the unfold does not
    // stall on them (unless the finger is down: then wait for the next pause)
    const idle = (f: () => void, ms: number) => {
      const go = () => (down ? window.setTimeout(go, 300) : f())
      window.setTimeout(go, ms)
    }
    idle(() => void windowBg(), 700)
    idle(prepWindow, 1400)
  }

  return {
    unfold,
    again,
    dispose() {
      stopLoop()
      disposeCanvas()
      canvas.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    },
  }
}

void BOWL
