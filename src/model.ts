// Snip and Unfold / 剪窗花: the paper model, DOM-free (spec section 3). A square of 600 folded three times into a
// right triangle of eight layers. Wedge coordinates: origin M (the right angle), x toward K, y toward C (the
// sheet's centre). The paper is x >= 0, y >= 0, x + y <= 300. CM (x = 0) and CK (x + y = 300) are folds; MK
// (y = 0) is the open edge. Connectivity runs on a 150 x 150 grid of 2 px cells; the scissors erase every cell
// whose centre is within half the kerf of the path; the largest 4-connected piece stays and the rest fall.

export const LEG = 300
export const G = 150
export const CELL = 2
export const KERF = 3
/** cells of paper in a fresh wedge (cell centres with x + y <= 300) */
export const FULL = (G * (G + 1)) / 2
/** pieces smaller than this vanish without an animation */
export const SPECK = 6

export type Pt = readonly [number, number]
export type Poly = readonly Pt[]
export type Whole = 'whole' | 'four' | 'eight'

/** cell (i, j) has its centre at (1 + 2i, 1 + 2j) */
export const cx = (i: number) => 1 + CELL * i

export interface Piece {
  cells: number[]
  /** bounding box in cells */
  i0: number
  j0: number
  i1: number
  j1: number
}

export class Sheet {
  grid = new Uint8Array(G * G)
  paper = FULL
  constructor() {
    for (let j = 0; j < G; j++) for (let i = 0; i + j < G; i++) this.grid[j * G + i] = 1
  }

  clone() {
    const s = new Sheet()
    s.grid.set(this.grid)
    s.paper = this.paper
    return s
  }

  /** Erase the kerf along one segment (wedge px). Returns the number of paper cells removed. */
  cutSegment(x0: number, y0: number, x1: number, y1: number): number {
    const h = KERF / 2
    const h2 = h * h + 1e-9
    const ia = Math.max(0, Math.floor((Math.min(x0, x1) - h - 1) / CELL))
    const ib = Math.min(G - 1, Math.ceil((Math.max(x0, x1) + h - 1) / CELL))
    const ja = Math.max(0, Math.floor((Math.min(y0, y1) - h - 1) / CELL))
    const jb = Math.min(G - 1, Math.ceil((Math.max(y0, y1) + h - 1) / CELL))
    const dx = x1 - x0
    const dy = y1 - y0
    const L2 = dx * dx + dy * dy
    let n = 0
    for (let j = ja; j <= jb; j++) {
      const py = cx(j)
      for (let i = ia; i <= ib; i++) {
        const k = j * G + i
        if (!this.grid[k]) continue
        const px = cx(i)
        let t = L2 > 0 ? ((px - x0) * dx + (py - y0) * dy) / L2 : 0
        t = t < 0 ? 0 : t > 1 ? 1 : t
        const ex = x0 + t * dx - px
        const ey = y0 + t * dy - py
        if (ex * ex + ey * ey <= h2) {
          this.grid[k] = 0
          n++
        }
      }
    }
    this.paper -= n
    return n
  }

  /** a polyline through the kerf (no settling) */
  cutPoly(p: Poly): number {
    let n = 0
    if (p.length === 1) n += this.cutSegment(p[0][0], p[0][1], p[0][0], p[0][1])
    for (let k = 1; k < p.length; k++) n += this.cutSegment(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1])
    return n
  }

  /** Label the 4-connected pieces; the largest stays, the others are removed from the grid and returned
   *  (largest first). */
  settle(): Piece[] {
    const lab = new Int32Array(G * G).fill(-1)
    const pieces: Piece[] = []
    const stack: number[] = []
    for (let s = 0; s < G * G; s++) {
      if (!this.grid[s] || lab[s] >= 0) continue
      const id = pieces.length
      const p: Piece = { cells: [], i0: G, j0: G, i1: -1, j1: -1 }
      lab[s] = id
      stack.push(s)
      while (stack.length) {
        const k = stack.pop()!
        p.cells.push(k)
        const i = k % G
        const j = (k - i) / G
        if (i < p.i0) p.i0 = i
        if (i > p.i1) p.i1 = i
        if (j < p.j0) p.j0 = j
        if (j > p.j1) p.j1 = j
        if (i > 0 && this.grid[k - 1] && lab[k - 1] < 0) (lab[k - 1] = id), stack.push(k - 1)
        if (i < G - 1 && this.grid[k + 1] && lab[k + 1] < 0) (lab[k + 1] = id), stack.push(k + 1)
        if (j > 0 && this.grid[k - G] && lab[k - G] < 0) (lab[k - G] = id), stack.push(k - G)
        if (j < G - 1 && this.grid[k + G] && lab[k + G] < 0) (lab[k + G] = id), stack.push(k + G)
      }
      pieces.push(p)
    }
    if (pieces.length < 2) return []
    let big = 0
    for (let k = 1; k < pieces.length; k++) if (pieces[k].cells.length > pieces[big].cells.length) big = k
    const out = pieces.filter((_, k) => k !== big)
    for (const p of out) {
      for (const k of p.cells) this.grid[k] = 0
      this.paper -= p.cells.length
    }
    return out.sort((a, b) => b.cells.length - a.cells.length)
  }

  /** a whole cut: the polyline, then the largest-piece rule */
  cut(p: Poly): Piece[] {
    this.cutPoly(p)
    return this.settle()
  }

  /** percent of the wedge removed, 0 to 100 */
  gone() {
    return (100 * (FULL - this.paper)) / FULL
  }

  /** does the paper touch the fold CM (x = 0) / CK (x + y = 300)? */
  touches(): { cm: boolean; ck: boolean } {
    let cm = false
    let ck = false
    for (let j = 0; j < G; j++) {
      if (this.grid[j * G]) cm = true
      if (this.grid[j * G + (G - 1 - j)]) ck = true
    }
    return { cm, ck }
  }

  state(): Whole {
    const t = this.touches()
    return t.cm && t.ck ? 'whole' : t.cm || t.ck ? 'four' : 'eight'
  }

  /** the unfolded 600 px sheet on a 300 x 300 grid: the wedge's cells read through the eight mirrors */
  unfold(): Uint8Array {
    const N = 2 * G
    const u = new Uint8Array(N * N)
    for (let J = 0; J < N; J++) {
      const Y = Math.abs(-299 + CELL * J)
      for (let I = 0; I < N; I++) {
        const X = Math.abs(-299 + CELL * I)
        const a = X < Y ? X : Y
        const b = X < Y ? Y : X
        // wedge x = a, y = 300 - b
        u[J * N + I] = this.grid[((299 - b) / 2) * G + (a - 1) / 2]
      }
    }
    return u
  }

  /** pieces (4-connected paper) and holes (8-connected gaps that do not reach the sheet's border) once unfolded */
  counts(): { pieces: number; holes: number } {
    const N = 2 * G
    const u = this.unfold()
    const seen = new Uint8Array(N * N)
    const stack: number[] = []
    let pieces = 0
    let holes = 0
    for (let s = 0; s < N * N; s++) {
      if (seen[s]) continue
      const paper = u[s] === 1
      let border = false
      seen[s] = 1
      stack.push(s)
      while (stack.length) {
        const k = stack.pop()!
        const i = k % N
        const j = (k - i) / N
        if (i === 0 || j === 0 || i === N - 1 || j === N - 1) border = true
        for (let dj = -1; dj <= 1; dj++)
          for (let di = -1; di <= 1; di++) {
            if (!di && !dj) continue
            if (paper && di && dj) continue
            const a = i + di
            const b = j + dj
            if (a < 0 || b < 0 || a >= N || b >= N) continue
            const q = b * N + a
            if (seen[q] || u[q] !== u[s]) continue
            seen[q] = 1
            stack.push(q)
          }
      }
      if (paper) pieces++
      else if (!border) holes++
    }
    return { pieces, holes }
  }
}

// ---------- path helpers (wedge px) ----------

/** a closed circle of n points (the cut that removes a disc) */
export function circle(x: number, y: number, r: number, n = Math.max(16, Math.ceil(r * 1.2))): Pt[] {
  const p: Pt[] = []
  for (let k = 0; k <= n; k++) p.push([x + r * Math.cos((k / n) * 2 * Math.PI), y + r * Math.sin((k / n) * 2 * Math.PI)])
  return p
}

/** an arc about (x, y) from angle a0 to a1 (radians) */
export function arc(x: number, y: number, r: number, a0: number, a1: number, n = Math.max(8, Math.ceil((Math.abs(a1 - a0) * r) / 4))): Pt[] {
  const p: Pt[] = []
  for (let k = 0; k <= n; k++) {
    const a = a0 + ((a1 - a0) * k) / n
    p.push([x + r * Math.cos(a), y + r * Math.sin(a)])
  }
  return p
}

/** C, the sheet's centre, in wedge px */
export const C: Pt = [0, LEG]

/** Polar about C: angle 0 along CM (toward M, i.e. -y), angle 45 degrees along CK (toward K). */
export function polar(r: number, a: number): Pt {
  return [r * Math.sin(a), LEG - r * Math.cos(a)]
}

/** A pattern traced along the wedge in polar terms: (r, a) at the sample t in 0..1 */
export function trace(f: (t: number) => [number, number], n: number): Pt[] {
  const p: Pt[] = []
  for (let k = 0; k <= n; k++) {
    const [r, a] = f(k / n)
    p.push(polar(r, a))
  }
  return p
}

const Q8 = Math.PI / 4

/**
 * Grandma's flower (spec section 4): a scripted list of cuts through the same engine. Saw teeth (锯齿纹) on a
 * round border and inside the petals, rings of crescents (月牙纹) about the centre, an eight-petal centre.
 * Everything is laid out in polar terms about C, so each ring is even once unfolded.
 */
export function grandmaCuts(): Pt[][] {
  const cuts: Pt[][] = []
  const tri = (u: number) => {
    const f = u - Math.floor(u)
    return f < 0.5 ? f * 2 : 2 - f * 2
  }
  /** a closed band between an inner and an outer edge, r = f(a), across angles a0..a1 */
  const band = (a0: number, a1: number, inner: (a: number) => number, outer: (a: number) => number, n = 40): Pt[] => {
    const p: Pt[] = []
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n
      p.push(polar(outer(a), a))
    }
    for (let k = n; k >= 0; k--) {
      const a = a0 + ((a1 - a0) * k) / n
      p.push(polar(inner(a), a))
    }
    p.push(p[0])
    return p
  }
  /** a crescent (月牙) centred on angle a at radius r: a thick outer arc over a nearly flat inner one */
  const crescent = (r: number, a: number, half: number, th: number) => {
    const s = (x: number) => Math.sin(((x - (a - half)) / (2 * half)) * Math.PI)
    return th > 0
      ? band(a - half, a + half, (x) => r + th * 0.25 * s(x), (x) => r + th * s(x), 18)
      : band(a - half, a + half, (x) => r + th * s(x), (x) => r + th * 0.25 * s(x), 18)
  }
  // 1. the outline: eight round petals (centred on the folds) with fine saw teeth all round (锯齿纹)
  cuts.push(
    trace((t) => {
      const a = -0.04 + t * (Q8 + 0.08)
      const c = Math.abs(Math.cos(4 * a)) ** 0.7
      return [212 + 70 * c + 5 * tri((a / Q8) * 15), a]
    }, 220),
  )
  // 2. inside each petal, on its fold: a fan of fine saw teeth near the tip, points out
  for (const a0 of [0, Q8])
    for (let k = -2; k <= 2; k++) {
      const a = a0 + k * 0.058
      cuts.push([polar(228, a - 0.015), polar(247, a), polar(228, a + 0.015), polar(228, a - 0.015)])
    }
  // 3. under it a willow leaf (柳叶纹) along the fold, pointing out (a crescent there read as a grin under teeth)
  for (const a0 of [0, Q8]) {
    const p: Pt[] = []
    const w = (u: number) => 0.06 * Math.sin(u * Math.PI) ** 0.9
    // half a leaf, on the paper's side of its fold (the mirror makes the other half)
    const side = a0 === 0 ? 1 : -1
    for (let k = 0; k <= 16; k++) p.push(polar(176 + 40 * (k / 16), a0 + side * w(k / 16)))
    p.push(polar(176, a0))
    p.push(p[0])
    cuts.push(p)
  }
  // 4. a ring of crescents round the centre: big ones between the petals, horns out; small ones on the folds, horns in
  cuts.push(crescent(148, Q8 / 2, 0.16, 15))
  for (const a0 of [0, Q8]) cuts.push(crescent(160, a0, 0.09, -11))
  // 5. a ring of small round holes
  for (const a of [Q8 * 0.25, Q8 * 0.75]) cuts.push(circle(...polar(112, a), 5))
  // 6. the eight-petal centre: a petal-shaped hole between the folds, and the very centre cut round
  {
    const a = Q8 / 2
    const w = (r: number) => 0.22 * Math.sin(((r - 28) / 52) * Math.PI) ** 0.7
    const p: Pt[] = []
    const n = 20
    for (let k = 0; k <= n; k++) p.push(polar(28 + (52 * k) / n, a - w(28 + (52 * k) / n)))
    for (let k = n; k >= 0; k--) p.push(polar(28 + (52 * k) / n, a + w(28 + (52 * k) / n)))
    p.push(p[0])
    cuts.push(p)
  }
  cuts.push(arc(C[0], C[1], 12, -Math.PI / 2 - 0.3, -Math.PI / 4 + 0.3))
  return cuts
}
