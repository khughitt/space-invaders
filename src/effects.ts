import type { Oklab } from "./oklab"

export interface Ctx { t: number; seed: number; idx: number }
export type Mod = (ctx: Ctx) => (c: Oklab) => Oklab

const TAU = Math.PI * 2

export const compose = (...mods: Mod[]): Mod => (ctx) => (c) =>
  mods.reduce((acc, mod) => mod(ctx)(acc), c)

export function hash01(...ns: number[]): number {
  let h = 2166136261 >>> 0
  for (const n of ns) h = Math.imul(h ^ (n | 0), 16777619) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 0x5bd1e995) >>> 0
  h ^= h >>> 15
  return (h >>> 0) / 0xffffffff
}

function rotateHue(c: Oklab, rad: number): Oklab {
  const cos = Math.cos(rad), sin = Math.sin(rad)
  return { L: c.L, a: c.a * cos - c.b * sin, b: c.a * sin + c.b * cos }
}

export const drift: Mod = ({ t, seed, idx }) => (c) => {
  const phaseL = hash01(seed, idx, 11) * TAU
  const phaseH = hash01(seed, idx, 22) * TAU
  const dL = 0.04 * (0.5 + 0.5 * Math.sin((TAU * t) / 45 + phaseL))
  const dH = ((3 * Math.PI) / 180) * Math.sin((TAU * t) / 45 + phaseH)
  const rotated = rotateHue(c, dH)
  return { L: c.L + dL, a: rotated.a, b: rotated.b }
}

export const pulse: Mod = ({ t, seed, idx }) => (c) => {
  const phase = hash01(seed, idx, 33) * TAU
  const dL = 0.03 * (0.5 + 0.5 * Math.sin((TAU * t) / 7 + phase))
  return { ...c, L: c.L + dL }
}

const BREATHE_PERIOD = 2.5
const EASE_S = 0.15

export function frameOf(t: number, idx: number): { frame: 0 | 1; ease: number } {
  const local = t + hash01(idx, 44) * BREATHE_PERIOD
  const k = Math.floor(local / BREATHE_PERIOD)
  const into = local - k * BREATHE_PERIOD
  return { frame: ((k % 2 + 2) % 2) as 0 | 1, ease: Math.min(1, into / EASE_S) }
}

export function noise2(x: number, y: number, t: number, seed: number): number {
  const t0 = Math.floor(t)
  const f = t - t0
  const s = f * f * (3 - 2 * f)
  const a = hash01(seed, x, y, t0)
  const b = hash01(seed, x, y, t0 + 1)
  return a + (b - a) * s
}

const SHOT_DURATION = 2
const FIRST_SHOT = 8

export function shotState(t: number, seed: number): { y01: number; alpha: number } | null {
  let start = FIRST_SHOT
  for (let n = 0; start <= t; n++) {
    if (t < start + SHOT_DURATION) {
      const p = (t - start) / SHOT_DURATION
      return { y01: p, alpha: p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3 }
    }
    start += 20 + 20 * hash01(seed, n)
  }
  return null
}
