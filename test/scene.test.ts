import { describe, expect, test } from "bun:test"
import { renderScene, type CellSink } from "../src/scene"
import { computeLayout } from "../src/layout"
import { resolvePalette } from "../src/palette"

interface Rec {
  x: number; y: number; op: "cell" | "bg"
  char?: string; fg?: unknown; bold?: boolean; alpha?: number
}

function record(): { sink: CellSink; recs: Rec[] } {
  const recs: Rec[] = []
  return {
    recs,
    sink: {
      // record colors and alphas too — t-sensitivity shows up in float
      // alphas and fg values long before glyph positions change
      setCell: (x, y, char, fg, bold) => recs.push({ x, y, op: "cell", char, fg, bold }),
      blendBg: (x, y, rgb, alpha) => recs.push({ x, y, op: "bg", fg: rgb, alpha }),
    },
  }
}

const SLOTS = resolvePalette(new Array(16).fill(null)).slots

describe("renderScene", () => {
  test("deterministic for fixed (seed, t)", () => {
    const layout = computeLayout(100, 30)
    const a = record(); renderScene(a.sink, layout, SLOTS, 12.34, 1, true)
    const b = record(); renderScene(b.sink, layout, SLOTS, 12.34, 1, true)
    expect(a.recs).toEqual(b.recs)
    const c = record(); renderScene(c.sink, layout, SLOTS, 12.35, 1, true)
    expect(c.recs).not.toEqual(a.recs)
  })

  test("all writes in bounds; sprite glyphs appear inside invader boxes", () => {
    const layout = computeLayout(100, 30)
    const { sink, recs } = record()
    renderScene(sink, layout, SLOTS, 5, 1, true)
    for (const r of recs) {
      expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x).toBeLessThan(100)
      expect(r.y).toBeGreaterThanOrEqual(0); expect(r.y).toBeLessThan(30)
    }
    const inv = layout.invaders[0]
    const inside = recs.filter(
      (r) => r.op === "cell" && r.x >= inv.box.x && r.x < inv.box.x + inv.box.w &&
             r.y >= inv.box.y && r.y < inv.box.y + inv.box.h,
    )
    expect(inside.length).toBeGreaterThan(10)
  })

  test("renders every halo before the first invader glyph", () => {
    const { sink, recs } = record()
    renderScene(sink, computeLayout(100, 30), SLOTS, 5, 1, true)
    const firstGlyph = recs.findIndex((r) => r.op === "cell" && r.char !== "·")
    const lastHalo = recs.map((r) => r.op).lastIndexOf("bg")
    expect(firstGlyph).toBeGreaterThan(-1)
    expect(lastHalo).toBeLessThan(firstGlyph)
  })

  test("cell halos fade before their rectangle edges", () => {
    const layout = computeLayout(100, 30)
    const { sink, recs } = record()
    renderScene(sink, layout, SLOTS, 5, 1, true)
    const halo = layout.invaders[0].halo
    const firstHalo = recs.filter((r) => r.op === "bg").slice(0, halo.w * halo.h)
    const cy = halo.y + Math.floor(halo.h / 2)
    const center = firstHalo.find(
      (r) => r.x === halo.x + Math.floor(halo.w / 2) && r.y === cy,
    )!.alpha!
    const edge = firstHalo.find((r) => r.x === halo.x && r.y === cy)!.alpha!
    expect(edge).toBeLessThan(center / 50)
  })

  test("can omit cell background glow when another halo layer is active", () => {
    const layout = computeLayout(100, 30)
    const { sink, recs } = record()
    renderScene(sink, layout, SLOTS, 5, 1, false)
    expect(recs.some((r) => r.op === "bg")).toBe(false)
  })

  test("leaves the terminal background free of star glyphs", () => {
    const layout = computeLayout(100, 30)
    const { sink, recs } = record()
    renderScene(sink, layout, SLOTS, 5, 1, false)
    expect(recs.some((r) => r.char === "·")).toBe(false)
  })

  test("too-small layout renders only the message", () => {
    const layout = computeLayout(40, 10)
    const { sink, recs } = record()
    renderScene(sink, layout, SLOTS, 5, 1, true)
    expect(recs.every((r) => r.op === "cell" && r.y === 0)).toBe(true)
    const text = recs.map((r) => r.char).join("")
    expect(text).toContain("terminal too small")
  })

  test("tiny terminals clip the message and never write out of bounds", () => {
    const a = record()
    renderScene(a.sink, computeLayout(5, 3), SLOTS, 5, 1, true)
    expect(a.recs.length).toBe(5)
    expect(a.recs.every((r) => r.x < 5 && r.y === 0)).toBe(true)
    const b = record()
    renderScene(b.sink, computeLayout(10, 0), SLOTS, 5, 1, true)
    expect(b.recs.length).toBe(0)
  })

  test("frame snapshot is stable", () => {
    const layout = computeLayout(100, 30)
    const { sink, recs } = record()
    renderScene(sink, layout, SLOTS, 12.34, 1, true)
    expect(JSON.stringify(recs)).toMatchSnapshot()
  })
})
