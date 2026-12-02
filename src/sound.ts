// Snip and Unfold's sound (spec section 6), all synthesised with the shared AudioEngine. A falling piece makes no
// sound (it is paper).
import { audio } from './engine/AudioEngine'

const quiet = () => document.hidden
const jit = () => 0.96 + Math.random() * 0.08

export const sound = {
  unlock() {
    audio.unlock()
  },
  /** create the audio context while idle, so the first touch does not pay for it */
  prewarm() {
    audio.prewarm()
  },
  /** the blades closing: a bright tick and a ring; through eight layers, a thick band-passed crunch under it.
   *  Over the bare table the crunch is missing and it is half as loud. */
  snick(onPaper: boolean) {
    if (quiet()) return
    const k = onPaper ? 1 : 0.5
    audio.noise({ dur: 0.012, gain: 0.08 * k, filter: 'highpass', freq: 2500, q: 0.7, attack: 0.001 })
    audio.tone({ freq: 3400 * jit(), type: 'sine', dur: 0.03, gain: 0.08 * k, attack: 0.001, delay: 0.004 })
    if (onPaper) audio.noise({ dur: 0.025, gain: 0.09, filter: 'bandpass', freq: 800 * jit(), q: 1.4, attack: 0.002 })
  },
  /** one flip: a quick swell of paper air, each of the three a little higher */
  flip(k: number) {
    if (quiet()) return
    audio.noise({ dur: 0.09, gain: 0.09, filter: 'bandpass', freq: 1200 * (1 + k * 0.18), q: 1.1, attack: 0.045 })
  },
  /** the sheet comes apart: three soft flutters */
  apart() {
    if (quiet()) return
    for (let i = 0; i < 3; i++) audio.noise({ dur: 0.07, gain: 0.06, filter: 'bandpass', freq: 1500 - i * 200, q: 0.9, attack: 0.02, delay: i * 0.12 })
  },
  /** pressed onto the wet glass */
  pasted() {
    if (quiet()) return
    audio.tone({ freq: 120, type: 'sine', dur: 0.06, gain: 0.22, attack: 0.004 })
    audio.noise({ dur: 0.05, gain: 0.07, filter: 'lowpass', freq: 500, q: 0.7, attack: 0.003 })
  },
  /** the scrap pile rustles */
  rustle() {
    if (quiet()) return
    audio.noise({ dur: 0.12, gain: 0.05, filter: 'bandpass', freq: 2200 * jit(), q: 0.8, attack: 0.01 })
  },
  /** the brush rocks in the paste bowl: a dull enamel tock */
  brush() {
    if (quiet()) return
    audio.tone({ freq: 620 * jit(), type: 'triangle', dur: 0.05, gain: 0.07, attack: 0.002 })
  },
}
