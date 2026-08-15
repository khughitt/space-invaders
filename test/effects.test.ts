import { describe, expect, test } from "bun:test"
import { compose, drift, pulse, frameOf, hash01, noise2, shotState, type Ctx } from "../src/effects"
import type { Oklab } from "../src/oklab"

const BASE: Oklab = { L: 0.6, a: 0.1, b: -0.05 }
const chroma = (c: Oklab) => Math.hypot(c.a, c.b)
const hue = (c: Oklab) => Math.atan2(c.b, c.a)

describe("drift", () => {
  test("bounded: dL in [0, 0.041], |dHue| <= 3.1deg, chroma preserved", () => {
    for (let i = 0; i < 500; i++) {
      const ctx: Ctx = { t: i * 0.377, seed: 1, idx: i % 12 }
      const out = drift(ctx)(BASE)
      expect(out.L - BASE.L).toBeGreaterThanOrEqual(0)
      expect(out.L - BASE.L).toBeLessThanOrEqual(0.041)
      let dh = hue(out) - hue(BASE)
      if (dh > Math.PI) dh -= 2 * Math.PI
      if (dh < -Math.PI) dh += 2 * Math.PI
      expect(Math.abs(dh)).toBeLessThanOrEqual((3.1 * Math.PI) / 180)
      expect(chroma(out)).toBeCloseTo(chroma(BASE), 6)
    }
  })
  test("45s periodic", () => {
    const ctx = (t: number): Ctx => ({ t, seed: 1, idx: 3 })
    const a = drift(ctx(7.2))(BASE)
    const b = drift(ctx(7.2 + 45))(BASE)
    expect(a.L).toBeCloseTo(b.L, 6)
    expect(a.a).toBeCloseTo(b.a, 6)
  })
  test("per-idx phases differ", () => {
    const a = drift({ t: 10, seed: 1, idx: 0 })(BASE)
    const b = drift({ t: 10, seed: 1, idx: 1 })(BASE)
    expect(a.L === b.L && a.a === b.a).toBe(false)
  })
})

describe("pulse", () => {
  test("bounded and 7s periodic", () => {
    for (let i = 0; i < 300; i++) {
      const out = pulse({ t: i * 0.211, seed: 2, idx: i % 12 })(BASE)
      expect(out.L - BASE.L).toBeGreaterThanOrEqual(0)
      expect(out.L - BASE.L).toBeLessThanOrEqual(0.031)
    }
    const a = pulse({ t: 3, seed: 2, idx: 5 })(BASE)
    const b = pulse({ t: 10, seed: 2, idx: 5 })(BASE)
    expect(a.L).toBeCloseTo(b.L, 6)
  })
})

describe("compose", () => {
  test("applies left to right and sums lightness deltas", () => {
    const ctx: Ctx = { t: 1.5, seed: 1, idx: 0 }
    const both = compose(drift, pulse)(ctx)(BASE)
    const manual = pulse(ctx)(drift(ctx)(BASE))
    expect(both).toEqual(manual)
  })
})

describe("frameOf", () => {
  test("returns a valid frame before zero", () => {
    for (const t of [-2.5, -5]) expect([0, 1]).toContain(frameOf(t, 0).frame)
  })

  test("alternates with period 2.5 and eases over 150ms", () => {
    const { frame } = frameOf(0.1, 0)
    expect(frameOf(0.1 + 2.5, 0).frame).toBe(frame === 0 ? 1 : 0)
    expect(frameOf(0.1 + 5.0, 0).frame).toBe(frame)
    for (let idx = 0; idx < 3; idx++) {
      let prev = frameOf(0, idx).frame
      for (let t = 0.01; t < 6; t += 0.01) {
        const f = frameOf(t, idx)
        if (f.frame !== prev) {
          expect(f.ease).toBeLessThan(0.2)
          expect(frameOf(t + 0.2, idx).ease).toBe(1)
          break
        }
        prev = f.frame
      }
    }
  })
})

describe("noise2 / hash01", () => {
  test("deterministic, in range, time-smooth", () => {
    expect(hash01(1, 2, 3)).toBe(hash01(1, 2, 3))
    for (let i = 0; i < 200; i++) {
      const v = noise2(i % 17, i % 13, i * 0.05, 7)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    }
    const d = Math.abs(noise2(3, 4, 1.0, 7) - noise2(3, 4, 1.01, 7))
    expect(d).toBeLessThan(0.1)
  })
})

describe("shotState", () => {
  test("null before 8s, active during first shot, gaps in 20..40s", () => {
    expect(shotState(4, 1)).toBeNull()
    const mid = shotState(9, 1)
    expect(mid).not.toBeNull()
    expect(mid!.y01).toBeGreaterThan(0)
    expect(mid!.y01).toBeLessThan(1)
    const starts: number[] = []
    let inShot = false
    for (let t = 0; t < 600; t += 0.05) {
      const s = shotState(t, 1)
      if (s && !inShot) { starts.push(t); inShot = true }
      if (!s) inShot = false
    }
    expect(starts.length).toBeGreaterThan(10)
    for (let i = 1; i < starts.length; i++) {
      const gap = starts[i] - starts[i - 1]
      expect(gap).toBeGreaterThanOrEqual(19.9)
      expect(gap).toBeLessThanOrEqual(42.2)
    }
  })
  test("alpha fades only in last 30%", () => {
    expect(shotState(8.2, 1)!.alpha).toBe(1)
    expect(shotState(9.9, 1)!.alpha).toBeLessThan(1)
  })
})
