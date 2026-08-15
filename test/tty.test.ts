import { describe, expect, test } from "bun:test"
import { writeAll, type RawWriter } from "../src/tty"

describe("writeAll", () => {
  test("retries short writes until every byte lands", () => {
    const written: number[] = []
    const shortWriter: RawWriter = (_fd, data, offset, length) => {
      const n = Math.min(3, length)
      for (let i = 0; i < n; i++) written.push(data[offset + i])
      return n
    }
    const payload = "\x1b_Ga=t,i=7;AAAA\x1b\\"
    writeAll(payload, shortWriter)
    expect(Buffer.from(written).toString()).toBe(payload)
  })

  test("throws if the writer makes no progress", () => {
    const stuck: RawWriter = () => 0
    expect(() => writeAll("x", stuck)).toThrow()
  })
})
