type SfxName =
  | 'click'
  | 'turn'
  | 'laser'
  | 'plasma'
  | 'missile'
  | 'shield'
  | 'explode'
  | 'bombard'
  | 'gnn'
  | 'monster'
  | 'guardian'

let ctx: AudioContext | null = null
let muted = false

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function envGain(ac: AudioContext, duration: number, peak = 0.12) {
  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.0001, ac.currentTime)
  gain.gain.exponentialRampToValueAtTime(peak, ac.currentTime + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration)
  gain.connect(ac.destination)
  return gain
}

function tone(freq: number, duration: number, type: OscillatorType, peak = 0.1, slide?: number) {
  const ac = audio()
  if (!ac || muted) return
  const osc = ac.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, ac.currentTime)
  if (slide) osc.frequency.exponentialRampToValueAtTime(slide, ac.currentTime + duration)
  osc.connect(envGain(ac, duration, peak))
  osc.start()
  osc.stop(ac.currentTime + duration + 0.02)
}

function noiseBurst(duration: number, peak = 0.16, hp = 800) {
  const ac = audio()
  if (!ac || muted) return
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
  const src = ac.createBufferSource()
  src.buffer = buffer
  const filter = ac.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.value = hp
  src.connect(filter)
  filter.connect(envGain(ac, duration, peak))
  src.start()
}

export function setMuted(next: boolean) {
  muted = next
}

export function isMuted() {
  return muted
}

export function playSfx(name: SfxName) {
  if (muted) return
  switch (name) {
    case 'click':
      tone(740, 0.06, 'triangle', 0.05)
      break
    case 'turn':
      tone(392, 0.12, 'sine', 0.07)
      tone(587, 0.18, 'sine', 0.06)
      break
    case 'laser':
      tone(980, 0.12, 'sawtooth', 0.06, 220)
      break
    case 'plasma':
      tone(180, 0.2, 'square', 0.07, 70)
      noiseBurst(0.12, 0.08, 400)
      break
    case 'missile':
      tone(240, 0.28, 'sawtooth', 0.06, 90)
      noiseBurst(0.18, 0.07, 600)
      break
    case 'shield':
      tone(520, 0.16, 'sine', 0.08, 880)
      break
    case 'explode':
      noiseBurst(0.35, 0.2, 120)
      tone(90, 0.3, 'triangle', 0.08, 40)
      break
    case 'bombard':
      tone(140, 0.32, 'sawtooth', 0.08, 50)
      noiseBurst(0.28, 0.14, 200)
      break
    case 'gnn':
      tone(660, 0.1, 'square', 0.05)
      tone(880, 0.14, 'triangle', 0.06)
      tone(1320, 0.22, 'sine', 0.05, 990)
      break
    case 'monster':
      tone(90, 0.35, 'sawtooth', 0.08, 40)
      noiseBurst(0.22, 0.1, 180)
      tone(210, 0.18, 'square', 0.05, 70)
      break
    case 'guardian':
      tone(140, 0.28, 'triangle', 0.07, 420)
      tone(520, 0.2, 'sine', 0.06, 180)
      noiseBurst(0.16, 0.08, 500)
      break
    default:
      break
  }
}
