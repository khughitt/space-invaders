import { describe, expect, test } from "bun:test"
import { STOCK_PALETTE, resolvePalette } from "../src/palette"
import { hexToOklab } from "../src/oklab"

describe("resolvePalette", () => {
  test("all-null reply substitutes everything from stock", () => {
    const { slots, substituted } = resolvePalette(new Array(16).fill(null))
    expect(substituted).toEqual([...Array(16).keys()])
    expect(slots[1]).toEqual(hexToOklab(STOCK_PALETTE[1]))
  })
  test("partial reply substitutes only the null entries", () => {
    const replies: (string | null)[] = new Array(16).fill(null)
    replies[1] = "#336699"
    replies[9] = "#ff0000"
    const { slots, substituted } = resolvePalette(replies)
    expect(substituted).not.toContain(1)
    expect(substituted).not.toContain(9)
    expect(substituted.length).toBe(14)
    expect(slots[1]).toEqual(hexToOklab("#336699"))
    expect(slots[9]).toEqual(hexToOklab("#ff0000"))
  })
  test("short reply array behaves like nulls beyond its end", () => {
    const { substituted } = resolvePalette(["#000000"])
    expect(substituted.length).toBe(15)
  })
  test("malformed non-null entry throws (opentui guarantees #rrggbb)", () => {
    const replies: (string | null)[] = new Array(16).fill(null)
    replies[3] = "rgb:cdcd/0000/0000"
    expect(() => resolvePalette(replies)).toThrow()
  })
})
