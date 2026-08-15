import { describe, expect, test } from "bun:test"
import { dumpFrame } from "../src/dump"

describe("dumpFrame", () => {
  test("deterministic and frame-sensitive", () => {
    expect(dumpFrame(370)).toBe(dumpFrame(370))
    expect(dumpFrame(370)).not.toBe(dumpFrame(400))
  })

  test("30 lines, each reset-terminated", () => {
    const lines = dumpFrame(0).split("\n").filter((line) => line.length > 0)
    expect(lines.length).toBe(30)
    for (const line of lines) expect(line.endsWith("\x1b[0m")).toBe(true)
  })

  test("contains sprite glyphs and truecolor escapes", () => {
    const out = dumpFrame(0)
    expect(out).toContain("█")
    expect(out).toContain("\x1b[38;2;")
  })
})
