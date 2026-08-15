import { describe, expect, test } from "bun:test"
import { computeLayout, type Box } from "../src/layout"

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe("computeLayout", () => {
  test("78 cols too narrow, 100x30 fits", () => {
    expect(computeLayout(78, 24).fits).toBe(false)
    expect(computeLayout(100, 30).fits).toBe(true)
  })

  test("properties across sizes", () => {
    for (const [cols, rows] of [[79, 20], [100, 30], [120, 40], [200, 50]] as const) {
      const l = computeLayout(cols, rows)
      expect(l.fits).toBe(true)
      expect(l.invaders.length).toBe(12)
      const solid = [...l.invaders.map((i) => i.box), l.shooter]
      for (const b of solid) {
        expect(b.x).toBeGreaterThanOrEqual(0)
        expect(b.y).toBeGreaterThanOrEqual(0)
        expect(b.x + b.w).toBeLessThanOrEqual(cols)
        expect(b.y + b.h).toBeLessThanOrEqual(rows)
      }
      for (let i = 0; i < solid.length; i++)
        for (let j = i + 1; j < solid.length; j++)
          expect(overlaps(solid[i], solid[j])).toBe(false)
      for (const inv of l.invaders) {
        expect(inv.halo.x).toBeLessThanOrEqual(inv.box.x)
        expect(inv.halo.y).toBeLessThanOrEqual(inv.box.y)
        expect(inv.halo.x + inv.halo.w).toBeGreaterThanOrEqual(inv.box.x + inv.box.w)
        expect(inv.halo.y + inv.halo.h).toBeGreaterThanOrEqual(inv.box.y + inv.box.h)
        expect(inv.halo.x).toBeGreaterThanOrEqual(0)
        expect(inv.halo.y).toBeGreaterThanOrEqual(0)
        expect(inv.halo.x + inv.halo.w).toBeLessThanOrEqual(cols)
        expect(inv.halo.y + inv.halo.h).toBeLessThanOrEqual(rows)
      }
      expect(l.invaders.slice(0, 6).map((i) => i.colorSlot)).toEqual([1, 2, 3, 4, 5, 6])
      expect(l.invaders.slice(0, 6).every((i) => !i.bright)).toBe(true)
      expect(l.invaders.slice(6).every((i) => i.bright)).toBe(true)
      expect(l.shotTop).toBeGreaterThan(l.invaders[6].box.y + l.invaders[6].box.h - 1)
      expect(l.shotBottom).toBeLessThan(l.shooter.y)
      expect(computeLayout(cols, rows)).toEqual(l)
    }
  })

  test("non-fitting shooter boxes are independent", () => {
    const first = computeLayout(78, 24)
    first.shooter.x = 9
    expect(computeLayout(78, 24).shooter).toEqual({ x: 0, y: 0, w: 0, h: 0 })
  })
})
