// Snip and Unfold: the table. An old newspaper spread out (the mid-value ground that makes the red read), the
// enamel bowl of flour paste with its brush, and the black-handled tailor's scissors. Baked once per resize,
// except the scissors, which are drawn each frame (a few paths).
import { BOWL, DESIGN_H, DESIGN_W, type View, makeCanvas, rng } from './geom'

const CH = '的一是了我不人在他有这个上们来到时大地为子中你说生国年着就那和要她出也得里后自以会家可下而过天去能对小多然于心学么之都好看起发当没成只如事把还用第样道想作种开美总从无情己面最女但现前些所同日手又行意动方期它头经长儿回位分爱老因很给名法间斯知世什两次使身者被高已亲其进此话常与活正感见明问力理尔点文几定本公特做外孩相西果走将月十实向声车全信重三机工物气每并别真打太新比才便夫再书部水像眼等体却加电主界门利海受听表德少克代员许稜先口由死安写性马光白或住难望教命花结乐色更拉东神记处让母父应直字场平报友关放至张认接告入笑内英军候民岁往何度山觉路带万男边风解叫任金快原吃妈变通师立象数四失满战远格士音轻目条呢春节雪年货窗花福红纸剪刀'

/** The newspaper, baked at device resolution over the whole view (so a desktop gets a wider spread). */
export function bakeNewspaper(v: View): HTMLCanvasElement {
  const c = makeCanvas(v.w * v.dpr, v.h * v.dpr)
  const g = c.getContext('2d')!
  const r = rng(29)
  g.scale(v.dpr, v.dpr)
  // the table's edge shows round a phone-sized sheet only on desktop; the paper fills a phone
  g.fillStyle = '#D9D2C0'
  g.fillRect(0, 0, v.w, v.h)
  g.translate(v.ox, v.oy)
  g.scale(v.s, v.s)
  // design-space extent of the view
  const X0 = -v.ox / v.s
  const Y0 = -v.oy / v.s
  const X1 = (v.w - v.ox) / v.s
  const Y1 = (v.h - v.oy) / v.s
  // yellowing: soft blotches
  for (let k = 0; k < 40; k++) {
    const x = X0 + r() * (X1 - X0)
    const y = Y0 + r() * (Y1 - Y0)
    const rad = 60 + r() * 160
    const gr = g.createRadialGradient(x, y, 0, x, y, rad)
    gr.addColorStop(0, r() < 0.5 ? 'rgba(190,170,120,0.10)' : 'rgba(255,252,240,0.10)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  // pages: on a phone one page; columns of small grey characters, set vertically spaced rows
  const pageW = 360
  const page0 = Math.floor((X0 - 15) / pageW) * pageW + 15
  for (let px = page0; px < X1; px += pageW) {
    // the headline block on this page, blurred (the type is too big to read at this distance... and it's upside down)
    const hy = 46 + ((Math.abs(Math.round(px / pageW)) * 137) % 300)
    g.save()
    g.filter = 'blur(1.6px)'
    g.fillStyle = 'rgba(40,36,32,0.32)'
    g.font = `900 34px "PingFang SC","Noto Sans SC","Heiti SC",sans-serif`
    g.save()
    g.translate(px + 300, hy + 40)
    g.rotate(Math.PI)
    g.fillText(['瑞雪兆丰年', '年货市场人头攒动', '返乡车票今起开售'][Math.abs(Math.round(px / pageW)) % 3], 0, 0)
    g.restore()
    g.restore()
    g.filter = 'none'
    // a photo block, a soft grey picture gone flat in the print
    const phy = hy + 70
    g.save()
    g.beginPath()
    g.rect(px + 196, phy, 140, 96)
    g.clip()
    g.fillStyle = 'rgba(90,86,80,0.14)'
    g.fillRect(px + 196, phy, 140, 96)
    g.filter = 'blur(6px)'
    for (let k = 0; k < 14; k++) {
      g.fillStyle = `rgba(60,56,52,${0.05 + r() * 0.08})`
      g.beginPath()
      g.ellipse(px + 196 + r() * 140, phy + 40 + r() * 56, 10 + r() * 26, 8 + r() * 20, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
    // columns of text: each character a tiny glyph, grey
    g.font = `4.6px "PingFang SC","Noto Sans SC","Heiti SC",sans-serif`
    g.textBaseline = 'top'
    const cols = [px + 6, px + 66, px + 126, px + 186, px + 246, px + 306]
    for (let ci = 0; ci < cols.length; ci++) {
      const cx = cols[ci]
      for (let y = Y0 - 10; y < Y1 + 10; y += 8.2) {
        // leave the headline and photo clear
        if (y > hy - 4 && y < hy + 52) continue
        if (cx >= px + 186 && y > phy - 6 && y < phy + 102) continue
        if (r() < 0.04) continue
        const n = r() < 0.12 ? 3 + Math.floor(r() * 6) : 9
        let s = ''
        for (let k = 0; k < n; k++) s += CH[Math.floor(r() * CH.length)]
        g.fillStyle = `rgba(50,46,42,${0.24 + r() * 0.08})`
        g.save()
        g.translate(cx + 52, y + 5)
        g.rotate(Math.PI)
        g.fillText(s, 0, 0)
        g.restore()
      }
      // column rule
      if (ci) {
        g.fillStyle = 'rgba(60,56,52,0.18)'
        g.fillRect(cx - 4, Y0, 0.5, Y1 - Y0)
      }
    }
  }
  // the fold crease down the middle of the spread: a light ridge and its shadow
  const fx = 196
  const cg = g.createLinearGradient(fx - 10, 0, fx + 10, 0)
  cg.addColorStop(0, 'rgba(0,0,0,0)')
  cg.addColorStop(0.42, 'rgba(255,255,248,0.22)')
  cg.addColorStop(0.5, 'rgba(255,255,250,0.35)')
  cg.addColorStop(0.56, 'rgba(70,60,50,0.16)')
  cg.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = cg
  g.fillRect(fx - 10, Y0, 20, Y1 - Y0)
  // a cross fold
  const hg = g.createLinearGradient(0, 418, 0, 432)
  hg.addColorStop(0, 'rgba(0,0,0,0)')
  hg.addColorStop(0.45, 'rgba(255,255,248,0.18)')
  hg.addColorStop(0.55, 'rgba(70,60,50,0.12)')
  hg.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = hg
  g.fillRect(X0, 418, X1 - X0, 14)
  // paper grain
  g.setTransform(1, 0, 0, 1, 0, 0)
  const im = g.getImageData(0, 0, c.width, c.height)
  const d = im.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 10
    d[i] += n
    d[i + 1] += n
    d[i + 2] += n
  }
  g.putImageData(im, 0, 0)
  return c
}

/** The enamel bowl of flour paste and its worn brush (design px; drawn into the table bake). */
export function drawBowl(g: CanvasRenderingContext2D, rock = 0) {
  const { x, y, r } = BOWL
  g.save()
  // shadow
  g.fillStyle = 'rgba(40,30,20,0.22)'
  g.beginPath()
  g.ellipse(x + 5, y + 6, r + 4, r + 3, 0, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(40,30,20,0.12)'
  g.beginPath()
  g.ellipse(x + 8, y + 9, r + 8, r + 7, 0, 0, Math.PI * 2)
  g.fill()
  // white enamel outside, blue rim
  const og = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.2, x, y, r)
  og.addColorStop(0, '#FBFAF6')
  og.addColorStop(1, '#D9D8D2')
  g.fillStyle = og
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = '#27497A'
  g.lineWidth = 3
  g.beginPath()
  g.arc(x, y, r - 1.5, 0, Math.PI * 2)
  g.stroke()
  // a chip in the enamel at the rim: black iron
  g.fillStyle = '#2A2826'
  g.beginPath()
  g.ellipse(x + r * 0.72, y - r * 0.66, 2.6, 1.8, 0.7, 0, Math.PI * 2)
  g.fill()
  // inside wall
  const ig = g.createRadialGradient(x + 4, y + 4, r * 0.3, x, y, r - 3)
  ig.addColorStop(0, '#F4F2EC')
  ig.addColorStop(1, '#C9C7C0')
  g.fillStyle = ig
  g.beginPath()
  g.arc(x, y, r - 3, 0, Math.PI * 2)
  g.fill()
  // the paste: off-white, matt, a little translucent at the edge
  const pr = r - 9
  g.fillStyle = '#EDE6D4'
  g.beginPath()
  g.arc(x + 1, y + 1, pr, 0, Math.PI * 2)
  g.fill()
  const pg = g.createRadialGradient(x - 6, y - 6, 2, x, y, pr)
  pg.addColorStop(0, 'rgba(255,253,245,0.55)')
  pg.addColorStop(1, 'rgba(200,190,165,0.25)')
  g.fillStyle = pg
  g.fill()
  // one brush mark: a swirl of grooves
  g.strokeStyle = 'rgba(170,158,130,0.55)'
  g.lineWidth = 1.1
  for (let k = 0; k < 4; k++) {
    g.beginPath()
    g.arc(x - 3, y + 2, 7 + k * 2.6, -0.3 + k * 0.1, 2.2 + k * 0.15)
    g.stroke()
  }
  g.strokeStyle = 'rgba(255,255,250,0.6)'
  g.lineWidth = 0.7
  for (let k = 0; k < 4; k++) {
    g.beginPath()
    g.arc(x - 3.6, y + 1.4, 7 + k * 2.6, -0.3 + k * 0.1, 2.2 + k * 0.15)
    g.stroke()
  }
  // the brush across the bowl: a worn bamboo handle and a stubby bristle head, paste on it
  g.translate(x, y)
  g.rotate(-0.62 + rock)
  g.fillStyle = 'rgba(40,30,20,0.25)'
  g.beginPath()
  g.roundRect(-46 + 4, -3.5 + 6, 84, 7, 3.5)
  g.fill()
  const hg = g.createLinearGradient(0, -3.5, 0, 3.5)
  hg.addColorStop(0, '#D9B77A')
  hg.addColorStop(0.45, '#C29A55')
  hg.addColorStop(1, '#8E6A33')
  g.fillStyle = hg
  g.beginPath()
  g.roundRect(-46, -3.2, 64, 6.4, 3.2)
  g.fill()
  // bamboo nodes
  g.fillStyle = 'rgba(110,80,40,0.6)'
  g.fillRect(-30, -3.2, 1.2, 6.4)
  g.fillRect(-8, -3.2, 1.2, 6.4)
  // the ferrule (tin) and the bristles
  const fg = g.createLinearGradient(0, -4.5, 0, 4.5)
  fg.addColorStop(0, '#C9CCD0')
  fg.addColorStop(0.5, '#8C9096')
  fg.addColorStop(1, '#5C6066')
  g.fillStyle = fg
  g.fillRect(18, -4.4, 8, 8.8)
  g.fillStyle = '#B79F78'
  g.beginPath()
  g.moveTo(26, -4.6)
  g.lineTo(40, -5.4)
  g.quadraticCurveTo(43, 0, 40, 5.4)
  g.lineTo(26, 4.6)
  g.closePath()
  g.fill()
  g.fillStyle = 'rgba(240,234,218,0.85)'
  g.beginPath()
  g.moveTo(32, -5)
  g.lineTo(40, -5.4)
  g.quadraticCurveTo(43, 0, 40, 5.4)
  g.lineTo(31, 5)
  g.quadraticCurveTo(29, 0, 32, -5)
  g.fill()
  g.strokeStyle = 'rgba(90,70,40,0.35)'
  g.lineWidth = 0.4
  for (let k = -4; k <= 4; k += 1.3) {
    g.beginPath()
    g.moveTo(26, k * 0.9)
    g.lineTo(34, k)
    g.stroke()
  }
  g.restore()
}

export interface ScissorsPose {
  /** the tip, where the blades meet (design px) */
  x: number
  y: number
  /** direction the blades point (radians) */
  ang: number
  /** opening, 0 closed to 1 wide */
  open: number
  /** lift off the table (px): the shadow moves away */
  lift: number
}

/** scissors geometry in their own frame: tip at (0, 0), pointing along -x... drawn pointing along +x from the pivot */
const BLADE = 80
const PIV = 80
/** the handle loops: centre, radii, turn (the upper a round thumb ring, the lower a long oval for three fingers) */
const LOOP_U = [-43, -14, 15, 11, -0.3] as const
const LOOP_L = [-52, 16, 24, 12.5, 0.28] as const
const LOOP_TH = 6

/**
 * Black-handled tailor's scissors (the kind in every Chinese drawer): plain steel blades with one long highlight,
 * a domed screw, black enamelled loops. About 150 px long. Drawn with their short shadow.
 */
export function drawScissors(g: CanvasRenderingContext2D, p: ScissorsPose) {
  const half = (p.open * 22 * Math.PI) / 180 / 2
  g.save()
  // the pivot sits PIV behind the tip along the blades
  const px = p.x - Math.cos(p.ang) * PIV
  const py = p.y - Math.sin(p.ang) * PIV
  // shadow: two soft offset passes
  const sh = 5 + p.lift
  for (const [o, a] of [
    [sh, 0.16],
    [sh * 1.6, 0.1],
  ] as const) {
    g.save()
    g.translate(px + o * 0.8, py + o)
    g.rotate(p.ang)
    g.fillStyle = `rgba(30,20,10,${a})`
    halfPath(g, -half, true)
    g.fill()
    halfPath(g, half, false)
    g.fill()
    g.restore()
  }
  g.translate(px, py)
  g.rotate(p.ang)
  // the lower half first (it lies under), then the upper
  drawHalf(g, half, false)
  drawHalf(g, -half, true)
  // the screw
  const sg = g.createRadialGradient(-1.2, -1.2, 0.3, 0, 0, 4.6)
  sg.addColorStop(0, '#F2F3F4')
  sg.addColorStop(0.5, '#9EA3A8')
  sg.addColorStop(1, '#4C5156')
  g.fillStyle = sg
  g.beginPath()
  g.arc(0, 0, 4.4, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(30,32,36,0.6)'
  g.lineWidth = 0.6
  g.beginPath()
  g.moveTo(-2.6, 0.8)
  g.lineTo(2.6, -0.8)
  g.stroke()
  g.restore()
}

/** one half (blade and its handle loop) as a single path, for the shadow */
function halfPath(g: CanvasRenderingContext2D, rot: number, upper: boolean) {
  g.save()
  g.rotate(rot)
  g.beginPath()
  bladeOutline(g, upper)
  g.restore()
  g.save()
  g.rotate(rot)
  loopOutline(g, !upper)
  g.restore()
}

function bladeOutline(g: CanvasRenderingContext2D, upper: boolean) {
  const s = upper ? -1 : 1
  g.moveTo(-8, 0)
  g.lineTo(-6, s * 9)
  g.quadraticCurveTo(BLADE * 0.55, s * 8.5, BLADE, s * 0.8)
  g.lineTo(BLADE + 0.8, 0)
  g.lineTo(-8, 0)
  g.closePath()
}

function loopOutline(g: CanvasRenderingContext2D, upper: boolean) {
  const s = upper ? -1 : 1
  // shank from the pivot back to the loop
  g.moveTo(-4, 0)
  g.lineTo(-31, s * 5)
  g.lineTo(-31, s * 12)
  g.lineTo(-6, s * 5.5)
  g.closePath()
  // the loop: the upper one a small round ring, the lower a long oval for three fingers
  const [lx, ly, rx, ry, ra] = upper ? LOOP_U : LOOP_L
  g.moveTo(lx + rx, ly)
  g.ellipse(lx, ly, rx, ry, ra, 0, Math.PI * 2)
}

function drawHalf(g: CanvasRenderingContext2D, rot: number, upper: boolean) {
  const s = upper ? -1 : 1
  // ---- the blade: plain steel ----
  g.save()
  g.rotate(rot)
  g.beginPath()
  bladeOutline(g, upper)
  const bg = g.createLinearGradient(0, 0, 0, s * 9)
  bg.addColorStop(0, '#E9ECEE')
  bg.addColorStop(0.2, '#B8BDC2')
  bg.addColorStop(0.55, '#8D9399')
  bg.addColorStop(1, '#5E646B')
  g.fillStyle = bg
  g.fill()
  g.strokeStyle = 'rgba(30,34,40,0.55)'
  g.lineWidth = 0.6
  g.stroke()
  // the one long highlight along the back of the blade
  g.strokeStyle = 'rgba(255,255,255,0.85)'
  g.lineWidth = 1.1
  g.beginPath()
  g.moveTo(2, s * 6.6)
  g.quadraticCurveTo(BLADE * 0.55, s * 6.1, BLADE - 6, s * 1.4)
  g.stroke()
  // the ground edge: a thin bright bevel at the cutting edge
  g.strokeStyle = 'rgba(245,248,250,0.7)'
  g.lineWidth = 0.7
  g.beginPath()
  g.moveTo(4, s * 0.5)
  g.lineTo(BLADE - 1, s * 0.25)
  g.stroke()
  g.restore()
  // ---- the handle: black enamelled iron. A half is one rigid piece crossing at the screw: the blade on one
  // side of the axis, its handle on the other, so the pair opens like scissors and not like tongs ----
  g.save()
  g.rotate(rot)
  // the shank, bare steel going black
  g.beginPath()
  g.moveTo(-4, 0)
  g.lineTo(-31, -s * 5)
  g.lineTo(-31, -s * 12)
  g.lineTo(-6, -s * 5.5)
  g.closePath()
  const kg = g.createLinearGradient(-4, 0, -31, 0)
  kg.addColorStop(0, '#7A8087')
  kg.addColorStop(0.5, '#2B2D30')
  kg.addColorStop(1, '#161618')
  g.fillStyle = kg
  g.fill()
  // the loop: a ring of black enamel
  const [lx, ly, rx, ry, ra] = upper ? LOOP_L : LOOP_U
  const th = LOOP_TH
  g.beginPath()
  g.ellipse(lx, ly, rx, ry, ra, 0, Math.PI * 2)
  g.ellipse(lx, ly, rx - th, ry - th, ra, 0, Math.PI * 2, true)
  g.fillStyle = '#141416'
  g.fill('evenodd')
  // enamel gloss: a highlight on the top left of the ring, and a faint rim light opposite
  g.save()
  g.beginPath()
  g.ellipse(lx, ly, rx, ry, ra, 0, Math.PI * 2)
  g.ellipse(lx, ly, rx - th, ry - th, ra, 0, Math.PI * 2, true)
  g.clip('evenodd')
  g.strokeStyle = 'rgba(255,255,255,0.55)'
  g.lineWidth = 1.2
  g.beginPath()
  g.ellipse(lx, ly, rx - th * 0.45, ry - th * 0.45, ra, Math.PI * 1.05, Math.PI * 1.55)
  g.stroke()
  g.strokeStyle = 'rgba(255,255,255,0.16)'
  g.lineWidth = 1
  g.beginPath()
  g.ellipse(lx, ly, rx - th * 0.5, ry - th * 0.5, ra, Math.PI * 0.1, Math.PI * 0.6)
  g.stroke()
  g.restore()
  g.restore()
}

/** a design-space canvas the size of the view, for things baked into the table (bowl, scraps) */
export function viewCanvas(v: View) {
  const c = makeCanvas(v.w * v.dpr, v.h * v.dpr)
  const g = c.getContext('2d')!
  g.setTransform(v.s * v.dpr, 0, 0, v.s * v.dpr, v.ox * v.dpr, v.oy * v.dpr)
  return { c, g }
}

export const STAGE = { w: DESIGN_W, h: DESIGN_H }
