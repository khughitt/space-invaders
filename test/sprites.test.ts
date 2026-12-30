import { describe, expect, test } from "bun:test"
import { INVADERS, SHOOTER, SHOT_GLYPH, ROW_PATTERN } from "../src/sprites"

describe("sprites", () => {
  test("three invaders, widths 11/12/8, 4 rows per frame, frames congruent", () => {
    expect(INVADERS.length).toBe(3)
    const widths = [11, 12, 8]
    INVADERS.forEach((sprite, i) => {
      for (const frame of sprite.frames) {
        expect(frame.length).toBe(4)
        for (const row of frame) expect([...row].length).toBe(widths[i])
      }
    })
  })
  test("shooter is 3 rows of 11", () => {
    expect(SHOOTER.length).toBe(3)
    for (const row of SHOOTER) expect([...row].length).toBe(11)
  })
  test("shot glyph and row pattern", () => {
    expect(SHOT_GLYPH).toBe("▌")
    expect(ROW_PATTERN).toEqual([0, 1, 2, 0, 1, 2])
  })
})
