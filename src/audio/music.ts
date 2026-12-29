type MusicMode = 'galaxy' | 'combat'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let galaxyBus: GainNode | null = null
let combatBus: GainNode | null = null
let fanfareBus: GainNode | null = null
let started = false
let muted = false
let volume = 0.9
let mode: MusicMode = 'galaxy'
let timer = 0
let nextGalaxy = 0
let nextCombat = 0
let galaxyStep = 0
let combatStep = 0
let fanfareUntil = 0
let fanfareTimer = 0

const D_DORIAN = [146.83, 164.81, 174.61, 196.0, 220.0, 246.94, 261.63, 293.66, 329.63, 349.23, 392.0]
const GALAXY_CHORDS = [
  [146.83, 174.61, 220.0, 261.63],
  [196.0, 246.94, 293.66, 329.63],
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 349.23],
]
const COMBAT_PULSE = [110.0, 130.81, 146.83, 164.81, 196.0, 164.81, 146.83, 130.81]

function now() {
  return ctx?.currentTime ?? 0
}

function envTone(
  ac: AudioContext,
  dest: AudioNode,
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType,
  peak: number,
  attack = 0.04,
  release = 0.4,
  filterFreq = 1400,
) {
  const osc = ac.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  const filter = ac.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(filterFreq, start)
  filter.Q.value = 0.7
  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + attack)
  gain.gain.setValueAtTime(peak, start + Math.max(attack + 0.05, dur - release))
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(start)
  osc.stop(start + dur + 0.05)
}

function delaySend(ac: AudioContext, dest: AudioNode, time: number, feedback = 0.28) {
  const delay = ac.createDelay(1.2)
  delay.delayTime.value = time
  const fb = ac.createGain()
  fb.gain.value = feedback
  const wet = ac.createGain()
  wet.gain.value = 0.35
  delay.connect(fb)
  fb.connect(delay)
  delay.connect(wet)
  wet.connect(dest)
  return delay
}

function playGalaxyPhrase(ac: AudioContext, t: number) {
  if (!galaxyBus) return
  const chord = GALAXY_CHORDS[galaxyStep % GALAXY_CHORDS.length]!
  const swell = 5.6
  chord.forEach((freq, i) => {
    envTone(ac, galaxyBus!, freq, t, swell, i % 2 === 0 ? 'sine' : 'triangle', 0.045 - i * 0.006, 1.4, 2.1, 720)
    envTone(ac, galaxyBus!, freq * 2, t + 0.2, swell - 0.4, 'sine', 0.012, 1.6, 2.0, 980)
  })
  const motifAt = t + 1.8
  const notes = [0, 2, 4, 3, 5, 4].map((n) => D_DORIAN[(n + galaxyStep) % D_DORIAN.length]!)
  const echo = delaySend(ac, galaxyBus, 0.38, 0.32)
  notes.forEach((freq, i) => {
    const start = motifAt + i * 0.42
    envTone(ac, galaxyBus!, freq * 2, start, 1.15, 'sine', 0.028, 0.01, 0.9, 2400)
    envTone(ac, echo, freq * 2, start, 1.15, 'triangle', 0.012, 0.01, 0.9, 1800)
  })
  galaxyStep += 1
}

function playCombatBar(ac: AudioContext, t: number) {
  if (!combatBus) return
  const beat = 0.28
  for (let i = 0; i < 8; i += 1) {
    const start = t + i * beat
    const root = COMBAT_PULSE[(combatStep + i) % COMBAT_PULSE.length]!
    envTone(ac, combatBus, root, start, 0.22, 'sawtooth', 0.03, 0.01, 0.12, 640)
    envTone(ac, combatBus, root * 2, start, 0.16, 'square', 0.012, 0.008, 0.1, 1100)
    if (i % 2 === 0) envTone(ac, combatBus, root * 4, start + 0.04, 0.12, 'triangle', 0.018, 0.005, 0.08, 2200)
  }
  envTone(ac, combatBus, 73.42, t, 2.1, 'sawtooth', 0.035, 0.04, 0.4, 280)
  combatStep += 1
}

const FANFARE_MELODY = [392.0, 493.88, 587.33, 659.25, 587.33, 783.99, 659.25, 587.33, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25]
const FANFARE_BASS = [196.0, 246.94, 220.0, 196.0, 174.61, 196.0, 246.94, 293.66]

function playColonizationPhrase(ac: AudioContext, t: number) {
  if (!fanfareBus) return
  const beat = 0.46
  FANFARE_BASS.forEach((freq, i) => {
    envTone(ac, fanfareBus!, freq, t + i * beat * 2, beat * 1.9, 'triangle', 0.05, 0.04, 0.28, 520)
    envTone(ac, fanfareBus!, freq * 1.5, t + i * beat * 2, beat * 1.7, 'sine', 0.022, 0.06, 0.3, 780)
  })
  const echo = delaySend(ac, fanfareBus, 0.29, 0.22)
  FANFARE_MELODY.forEach((freq, i) => {
    const start = t + 0.18 + i * beat
    envTone(ac, fanfareBus!, freq, start, 0.52, 'sawtooth', 0.034, 0.012, 0.28, 1800)
    envTone(ac, fanfareBus!, freq * 2, start, 0.38, 'triangle', 0.014, 0.01, 0.22, 2600)
    envTone(ac, echo, freq, start, 0.48, 'sine', 0.012, 0.01, 0.3, 1600)
  })
  envTone(ac, fanfareBus, 98.0, t, 7.2, 'sine', 0.04, 0.3, 1.4, 240)
  envTone(ac, fanfareBus, 146.83, t + 7.4, 8.4, 'triangle', 0.036, 0.4, 1.6, 280)
  envTone(ac, fanfareBus, 196.0, t + 15.2, 2.6, 'sine', 0.03, 0.08, 1.4, 420)
  envTone(ac, fanfareBus, 392.0, t + 15.4, 2.4, 'triangle', 0.028, 0.04, 1.5, 1400)
  envTone(ac, fanfareBus, 587.33, t + 15.55, 2.2, 'sine', 0.02, 0.03, 1.4, 2200)
}

function restoreAfterFanfare() {
  fanfareUntil = 0
  if (fanfareTimer) {
    window.clearTimeout(fanfareTimer)
    fanfareTimer = 0
  }
  if (!ctx) return
  fadeBus(fanfareBus, 0, 0.45)
  if (mode === 'combat') {
    fadeBus(combatBus, 1, 0.8)
    nextCombat = ctx.currentTime + 0.08
  } else {
    fadeBus(galaxyBus, 1, 0.9)
    nextGalaxy = ctx.currentTime + 0.35
  }
}

function tick() {
  if (!ctx || !started) return
  const t = now()
  if (fanfareUntil > 0) {
    if (t >= fanfareUntil) restoreAfterFanfare()
    return
  }
  if (mode === 'galaxy') {
    if (t >= nextGalaxy - 0.05) {
      playGalaxyPhrase(ctx, Math.max(t + 0.02, nextGalaxy))
      nextGalaxy = Math.max(t + 0.02, nextGalaxy) + 8.4
    }
  } else if (t >= nextCombat - 0.05) {
    playCombatBar(ctx, Math.max(t + 0.02, nextCombat))
    nextCombat = Math.max(t + 0.02, nextCombat) + 2.24
  }
}

function fadeBus(bus: GainNode | null, value: number, seconds = 0.9) {
  if (!bus || !ctx) return
  bus.gain.cancelScheduledValues(ctx.currentTime)
  bus.gain.setTargetAtTime(value, ctx.currentTime, seconds / 3)
}

export function startMusic(ac: AudioContext) {
  ctx = ac
  if (started) return
  started = true
  master = ac.createGain()
  master.gain.value = muted ? 0 : volume
  master.connect(ac.destination)
  galaxyBus = ac.createGain()
  combatBus = ac.createGain()
  fanfareBus = ac.createGain()
  galaxyBus.gain.value = mode === 'galaxy' ? 1 : 0
  combatBus.gain.value = mode === 'combat' ? 1 : 0
  fanfareBus.gain.value = 0
  galaxyBus.connect(master)
  combatBus.connect(master)
  fanfareBus.connect(master)
  nextGalaxy = ac.currentTime + 0.15
  nextCombat = ac.currentTime + 0.15
  timer = window.setInterval(tick, 80)
  tick()
}

export function setMusicMuted(next: boolean) {
  muted = next
  if (master && ctx) {
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(next ? 0 : volume, ctx.currentTime, 0.12)
  }
}

export function isMusicMuted() {
  return muted
}

export function setMusicVolume(next: number) {
  volume = Math.max(0, Math.min(1, next))
  if (master && ctx && !muted) {
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(volume, ctx.currentTime, 0.08)
  }
}

export function getMusicVolume() {
  return volume
}

export function playColonizationFanfare() {
  if (!ctx || !started || !fanfareBus) return
  if (fanfareTimer) window.clearTimeout(fanfareTimer)
  fadeBus(galaxyBus, 0, 0.35)
  fadeBus(combatBus, 0, 0.35)
  fadeBus(fanfareBus, 1, 0.2)
  const start = ctx.currentTime + 0.06
  playColonizationPhrase(ctx, start)
  fanfareUntil = start + 18.2
  fanfareTimer = window.setTimeout(() => restoreAfterFanfare(), 18600)
}

export function stopColonizationFanfare() {
  if (fanfareUntil <= 0 && !fanfareTimer) return
  restoreAfterFanfare()
}

const INVASION_WIN = [392.0, 493.88, 587.33, 783.99, 987.77, 783.99, 987.77]
const INVASION_LOSS = [349.23, 311.13, 261.63, 233.08, 196.0, 174.61]

function playInvasionPhrase(ac: AudioContext, t: number, won: boolean) {
  if (!fanfareBus) return
  const notes = won ? INVASION_WIN : INVASION_LOSS
  const beat = won ? 0.16 : 0.2
  notes.forEach((freq, i) => {
    const start = t + i * beat
    envTone(ac, fanfareBus!, freq, start, beat * 1.35, won ? 'triangle' : 'sine', won ? 0.05 : 0.042, 0.012, 0.12, won ? 2400 : 900)
    envTone(ac, fanfareBus!, freq * (won ? 2 : 0.5), start, beat * 1.1, 'sine', 0.018, 0.01, 0.1, won ? 3200 : 420)
  })
  const last = notes[notes.length - 1]!
  envTone(ac, fanfareBus, last, t + notes.length * beat, won ? 0.7 : 0.9, won ? 'triangle' : 'sine', 0.04, 0.02, 0.45, won ? 1800 : 600)
}

export function playInvasionSting(attackerWon: boolean) {
  if (!ctx || !started || !fanfareBus) return
  if (fanfareTimer) window.clearTimeout(fanfareTimer)
  fadeBus(galaxyBus, 0, 0.25)
  fadeBus(combatBus, 0, 0.25)
  fadeBus(fanfareBus, 1, 0.12)
  const start = ctx.currentTime + 0.04
  playInvasionPhrase(ctx, start, attackerWon)
  const hold = attackerWon ? 2.1 : 2.4
  fanfareUntil = start + hold
  fanfareTimer = window.setTimeout(() => restoreAfterFanfare(), Math.round(hold * 1000) + 80)
}

export function stopInvasionSting() {
  if (fanfareUntil <= 0 && !fanfareTimer) return
  restoreAfterFanfare()
}

export function setMusicMode(next: MusicMode) {
  if (mode === next) return
  mode = next
  if (!ctx) return
  if (fanfareUntil > 0) return
  if (next === 'combat') {
    fadeBus(galaxyBus, 0, 1.1)
    fadeBus(combatBus, 1, 1.1)
    nextCombat = ctx.currentTime + 0.05
  } else {
    fadeBus(combatBus, 0, 1.2)
    fadeBus(galaxyBus, 1, 1.2)
    nextGalaxy = ctx.currentTime + 0.4
  }
}

export function stopMusic() {
  if (timer) window.clearInterval(timer)
  timer = 0
}
