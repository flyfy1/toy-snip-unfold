// Snip and Unfold / 剪窗花 (snip.integ.life): a square of red paper folded into eight layers, and scissors. Cut,
// press Unfold, and the flower goes on the window under Grandma's.
import { useEffect, useRef, useState } from 'react'
import { Hint } from './components/Hint'
import { applyMeta, t, tx } from './i18n'
import { live, trackLanding } from './share'
import { startAnalytics, track } from './analytics'
import { MoreMenu } from './components/MoreMenu'
import { type GameApi, type Mode, startGame } from './game'

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
const OG = SHOT === 'og'

type Line = { text: string; id: number; ms: number }

/** light pills (snip joins LIGHT_TOYS in the shared MoreMenu at launch) */
const PILL = 'inline-flex min-h-[40px] items-center rounded-full border border-[#3A1410]/12 bg-[#FFFDF6]/85 px-[14px] text-[15px] font-medium leading-none text-[#3A1410]/90 shadow-[inset_0_1px_0_rgba(255,255,255,.7),0_4px_14px_rgba(58,20,16,.16)] backdrop-blur-md'
const ACTION = 'pointer-events-auto inline-flex min-h-[48px] items-center rounded-full bg-[#C8161D] px-7 text-[17px] font-semibold tracking-wide text-[#FFF6E6] shadow-[inset_0_1px_0_rgba(255,255,255,.25),0_6px_18px_rgba(120,10,14,.35)] active:scale-95 transition-transform'

/** Where the hint goes: its default place (80 px from the bottom, centred) runs into the saucer of paste. It goes
 *  level with the saucer and to the left of it (`right` narrows the strip it is centred in), so a three-line hint
 *  reaches neither the saucer nor the scissors above it. */
const hintTopFor = (): { top: number; right: number } =>
  window.innerWidth < 600
    ? { top: Math.round(window.innerHeight * 0.79), right: 140 }
    : { top: Math.round(window.innerHeight * 0.78), right: 300 }

export default function App() {
  const ref = useRef<HTMLCanvasElement>(null)
  const game = useRef<GameApi | null>(null)
  const [cnt, setCnt] = useState<{ c: number; h: number; n: number; mode: Mode }>({ c: 0, h: 0, n: 0, mode: 'cut' })
  const [pill, setPill] = useState<'none' | 'unfold' | 'again'>('none')
  const [touched, setTouched] = useState(false)
  const [hintTop, setHintTop] = useState(hintTopFor)
  useEffect(() => {
    const on = () => setHintTop(hintTopFor())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const [line, setLine] = useState<Line | null>(null)
  const [card, setCard] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    applyMeta('snip')
    if (!SHOT) {
      startAnalytics('snip')
      trackLanding()
    }
    const g = startGame(
      ref.current!,
      {
        onCount: (c, h, n, mode) => setCnt({ c, h, n, mode }),
        onPill: setPill,
        onReady: () => {
          if (SHOT === 'card') {
            void import('./card').then(async (m) => {
              const cd = await m.makeCard('snip', { snap: live.snap?.() ?? null, data: live.data?.() ?? { n: 1, c: 5, h: 21, g: 18, st: 1 } })
              setCard(cd.url)
              document.body.dataset.ready = '1'
            })
            return
          }
          document.body.dataset.ready = '1'
        },
        onFirst() {
          setTouched(true)
          track('play_start')
        },
        onLine(key, vars, ms) {
          if (!key) return setLine(null)
          setLine({ text: tx(key, vars), id: performance.now(), ms })
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setLine(null), ms)
        },
      },
      { upper: t('snip_tape_grandma'), lower: t('snip_tape_yours') },
      t('snip_tape_friend'),
    )
    game.current = g
    return () => g.dispose()
  }, [])

  const count = cnt.mode === 'cut' ? t(cnt.c === 1 ? 'snip_count_one' : 'snip_count', { c: cnt.c, h: cnt.h }) : t('snip_flower', { n: cnt.n })

  return (
    <>
      <canvas ref={ref} />
      {OG && (
        <div className="pointer-events-none fixed inset-y-0 left-0 flex w-[42%] flex-col justify-center gap-3 pl-[5%] text-[#3A1410]">
          <div className="text-[68px] font-extrabold leading-none tracking-tight">{t('name_snip')}</div>
          <div className="max-w-[17ch] text-[26px] leading-snug text-[#3A1410]/80">{t('snip_first')}</div>
          <div className="mt-2 font-mono text-[18px] text-[#C8161D]">snip.integ.life</div>
        </div>
      )}
      {card && <img src={card} alt="" className="fixed inset-0 z-30 m-auto max-h-full max-w-full bg-[#E6E0D2] object-contain" />}
      {!OG && !card && (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-10 flex justify-center select-none">
          <span className={`${PILL} tabular-nums`}>{count}</span>
        </div>
      )}
      {line && !OG && (
        <div key={line.id} style={{ animationDuration: `${line.ms}ms` }} className={`${SHOT ? '' : 'snip-line'} pointer-events-none fixed inset-x-0 top-[4.25rem] z-10 flex justify-center px-6 select-none`}>
          <span className="max-w-[340px] rounded-2xl bg-[#FFFDF6]/94 px-3.5 py-1.5 text-center text-[16px] font-medium tracking-wide text-[#3A1410] shadow-[0_4px_14px_rgba(58,20,16,.18)]">{line.text}</span>
        </div>
      )}
      {pill !== 'none' && !OG && SHOT !== 'card' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[84px] z-10 flex justify-center select-none">
          <button type="button" className={ACTION} onClick={() => (pill === 'unfold' ? game.current?.unfold() : game.current?.again())}>
            {t(pill === 'unfold' ? 'snip_unfold' : 'snip_again')}
          </button>
        </div>
      )}
      {!SHOT && <Hint text={t('hint_snip')} hidden={touched} light {...hintTop} />}
      {!(SHOT && (Q.has('bare') || OG || SHOT === 'card')) && <MoreMenu current="snip" />}
    </>
  )
}
