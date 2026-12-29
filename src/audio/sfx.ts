import { isMusicMuted as musicMutedFlag, setMusicMuted as setMusicMutedFlag, startMusic } from './music'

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
  | 'research'
  | 'spyTheft'
  | 'salvage'
  | 'stellarCharge'
  | 'stellarFire'
  | 'stellarBoom'
  | 'launch'
  | 'colonize'

let ctx: AudioContext | null = null
let muted = false
let volume = 0.85

function AudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ?? null
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (!ctx) {
      const Ctor = AudioContextCtor()
      if (!Ctor) return null
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

export function unlockAudio() {
  const ac = audio()
  if (!ac) return
  if (ac.state === 'suspended') void ac.resume()
  try {
    const buffer = ac.createBuffer(1, 1, ac.sampleRate)
    const src = ac.createBufferSource()
    src.buffer = buffer
    src.connect(ac.destination)
    src.start(0)
  } catch {
    // iOS Safari can throw if the context is not yet allowed; resume() is enough.
  }
  startMusic(ac)
}

function envGain(ac: AudioContext, duration: number, peak = 0.12) {
  const gain = ac.createGain()
  const scaled = Math.max(0.0001, peak * volume)
  gain.gain.setValueAtTime(0.0001, ac.currentTime)
  gain.gain.exponentialRampToValueAtTime(scaled, ac.currentTime + 0.012)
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

export function setSfxVolume(next: number) {
  volume = Math.max(0, Math.min(1, next))
}

export function getSfxVolume() {
  return volume
}

export function setMusicMuted(next: boolean) {
  setMusicMutedFlag(next)
}

export function isMusicMuted() {
  return musicMutedFlag()
}

export { setMusicVolume, getMusicVolume } from './music'

export { setMusicMode, playColonizationFanfare, stopColonizationFanfare, playInvasionSting, stopInvasionSting } from './music'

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
      tone(880, 0.08, 'square', 0.05)
      tone(1174, 0.12, 'triangle', 0.06)
      tone(1568, 0.18, 'sine', 0.05)
      break
    case 'monster':
      tone(90, 0.35, 'sawtooth', 0.08, 40)
      noiseBurst(0.22, 0.1, 180)
      tone(220, 0.2, 'triangle', 0.05, 70)
      break
    case 'guardian':
      tone(140, 0.28, 'square', 0.07, 60)
      tone(420, 0.22, 'sawtooth', 0.06, 180)
      noiseBurst(0.18, 0.09, 300)
      break
    case 'research':
      tone(523, 0.12, 'sine', 0.07)
      window.setTimeout(() => tone(659, 0.14, 'triangle', 0.06), 90)
      window.setTimeout(() => tone(784, 0.24, 'sine', 0.07), 180)
      window.setTimeout(() => tone(1046, 0.28, 'triangle', 0.05), 280)
      break
    case 'spyTheft':
      tone(180, 0.18, 'sawtooth', 0.05, 90)
      window.setTimeout(() => tone(240, 0.12, 'square', 0.04), 80)
      window.setTimeout(() => tone(720, 0.16, 'triangle', 0.05, 420), 170)
      break
    case 'salvage':
      tone(196, 0.2, 'sine', 0.07)
      window.setTimeout(() => tone(247, 0.22, 'triangle', 0.06), 70)
      window.setTimeout(() => tone(330, 0.28, 'sine', 0.07), 150)
      noiseBurst(0.16, 0.05, 240)
      break
    case 'stellarCharge':
      tone(110, 1.6, 'sawtooth', 0.05, 420)
      tone(220, 1.8, 'sine', 0.04, 880)
      window.setTimeout(() => tone(660, 0.4, 'triangle', 0.05, 1320), 900)
      break
    case 'stellarFire':
      tone(180, 0.55, 'sawtooth', 0.08, 60)
      tone(980, 0.35, 'square', 0.05, 220)
      noiseBurst(0.28, 0.1, 500)
      break
    case 'stellarBoom':
      noiseBurst(0.7, 0.24, 80)
      tone(70, 0.6, 'triangle', 0.1, 32)
      tone(140, 0.4, 'sawtooth', 0.06, 40)
      break
    case 'launch':
      tone(180, 0.22, 'sawtooth', 0.06, 420)
      tone(90, 0.28, 'triangle', 0.05, 60)
      break
    case 'colonize':
      tone(330, 0.14, 'sine', 0.07)
      window.setTimeout(() => tone(440, 0.16, 'triangle', 0.06), 80)
      window.setTimeout(() => tone(554, 0.22, 'sine', 0.07), 170)
      break
    default:
      break
  }
}
