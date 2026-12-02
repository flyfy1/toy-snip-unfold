// node --test test/  (Node 23+ strips the types). Spec section 3's table, row by row, through the real cutting
// code: polylines with a 3 px kerf on the 150-cell grid, the largest-piece rule after each cut, then the sheet
// unfolded through its eight mirrors and counted. Pieces, holes and the touches are exact; the percent removed
// is within 2.5 points. Each shape is cut half a kerf inside its outline, so what is removed is the shape itself
// (the designer's script removed the shapes directly).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KERF, Sheet, arc, circle, grandmaCuts, type Pt } from '../src/model.ts'

const H = KERF / 2
const tri = (a: Pt, b: Pt, c: Pt): Pt[] => [a, b, c, a]
/** a disc cut whose centre may sit on a fold or past the edge: the whole circle, outside parts do nothing */
const disc = (x: number, y: number, r: number) => circle(x, y, r - H)
/** everything within r of the y = 300 end: an arc about C from beyond CM to beyond CK */
const tip = (r: number) => arc(0, 300, r - H, -Math.PI / 2 - 0.2, -Math.PI / 4 + 0.2)

type Row = { name: string; cuts: Pt[][]; gone: number; cm: boolean; ck: boolean; pieces: number; holes: number }

const teeth = [60, 130, 200].map((x) => [[x - 20, -4], [x - 20, 0.5], [x, 36], [x + 20, 0.5], [x + 20, -4]] as Pt[])

const ROWS: Row[] = [
  { name: '1 none', cuts: [], gone: 0, cm: true, ck: true, pieces: 1, holes: 0 },
  { name: '2 a slit from the open edge', cuts: [[[150, -6], [150, 110]]], gone: 1, cm: true, ck: true, pieces: 1, holes: 0 },
  { name: '3 a half-disc on CM', cuts: [disc(0, 150, 40)], gone: 6, cm: true, ck: true, pieces: 1, holes: 4 },
  { name: '4 a V notch on CK', cuts: [tri([129, 179], [115, 115], [179, 129])], gone: 4, cm: true, ck: true, pieces: 1, holes: 4 },
  { name: '5 the tip cut off', cuts: [tip(45)], gone: 2, cm: true, ck: true, pieces: 1, holes: 1 },
  { name: '6 the corner at K cut off', cuts: [[[240, -6], [240, 66]]], gone: 4, cm: true, ck: true, pieces: 1, holes: 0 },
  { name: '7 three teeth on the open edge', cuts: teeth, gone: 5, cm: true, ck: true, pieces: 1, holes: 0 },
  { name: '8 an inner disc', cuts: [disc(90, 110, 30)], gone: 6, cm: true, ck: true, pieces: 1, holes: 8 },
  {
    name: '9 five cuts',
    cuts: [disc(0, 150, 40), tri([129, 179], [115, 115], [179, 129]), tip(45), disc(70, 80, 24), disc(0, 60, 25)],
    gone: 18,
    cm: true,
    ck: true,
    pieces: 1,
    holes: 21,
  },
  {
    name: '10 six discs and the tip',
    cuts: [disc(0, 150, 45), disc(0, 50, 38), disc(80, 100, 34), disc(150, 150, 40), disc(210, 60, 36), disc(120, 20, 30), tip(50)],
    gone: 42,
    cm: true,
    ck: true,
    pieces: 1,
    holes: 25,
  },
  {
    name: '11 nine cuts, larger',
    cuts: [disc(0, 150, 48), disc(0, 50, 40), disc(85, 100, 40), disc(150, 150, 46), disc(215, 60, 40), disc(130, 15, 34), disc(60, 200, 22), disc(170, 95, 20), tip(60)],
    gone: 57,
    cm: true,
    ck: true,
    pieces: 1,
    holes: 21,
  },
  { name: '12 an arc from fold to fold', cuts: [tip(170)], gone: 26, cm: true, ck: true, pieces: 1, holes: 1 },
  { name: '13 a strip off CM', cuts: [[[24 - H, -6], [24 - H, 290]]], gone: 17, cm: false, ck: true, pieces: 4, holes: 0 },
  {
    name: '14 strips off both folds',
    cuts: [[[24 - H, -6], [24 - H, 290]], [[-6, 282 + H * Math.SQRT2], [282 + H * Math.SQRT2, -6]]],
    gone: 30,
    cm: false,
    ck: false,
    pieces: 8,
    holes: 0,
  },
]

function run(cuts: Pt[][]) {
  const s = new Sheet()
  for (const c of cuts) s.cut(c)
  return s
}

for (const row of ROWS)
  test(`row ${row.name}`, () => {
    const s = run(row.cuts)
    const t = s.touches()
    const c = s.counts()
    const got = { cm: t.cm, ck: t.ck, pieces: c.pieces, holes: c.holes }
    assert.deepEqual(got, { cm: row.cm, ck: row.ck, pieces: row.pieces, holes: row.holes }, `${row.name}: ${JSON.stringify(got)} gone ${s.gone().toFixed(1)}`)
    assert.ok(Math.abs(s.gone() - row.gone) <= 2.5, `${row.name}: gone ${s.gone().toFixed(1)}% vs ${row.gone}%`)
    assert.equal(s.state(), row.cm && row.ck ? 'whole' : row.cm || row.ck ? 'four' : 'eight')
  })

test('a 3 px kerf separates at every angle', () => {
  for (let d = 0; d < 180; d += 7) {
    const a = (d * Math.PI) / 180
    const s = new Sheet()
    // a long straight cut through the middle of the wedge, both ends outside the paper
    const ox = 100
    const oy = 120
    const L = 400
    s.cutPoly([[ox - L * Math.cos(a), oy - L * Math.sin(a)], [ox + L * Math.cos(a), oy + L * Math.sin(a)]])
    const fell = s.settle()
    assert.ok(fell.length >= 1, `angle ${d}: nothing fell`)
  }
})

test("Grandma's flower is whole and lacy", () => {
  const s = run(grandmaCuts())
  const c = s.counts()
  assert.equal(s.state(), 'whole')
  assert.equal(c.pieces, 1)
  assert.ok(c.holes >= 50, `holes ${c.holes}`)
  assert.ok(s.gone() > 25 && s.gone() < 60, `gone ${s.gone().toFixed(1)}`)
})
