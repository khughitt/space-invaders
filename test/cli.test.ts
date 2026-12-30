import { afterAll, describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { dumpFrame } from "../src/dump"

const MAIN = join(import.meta.dir, "../src/main.ts")
const HOME = mkdtempSync(join(tmpdir(), "space-invaders-test-"))
const ENV = { PATH: process.env.PATH ?? "", HOME, TERM: "xterm-256color", COLORTERM: "truecolor" }
const LEAVE_ALT_SCREEN = "\x1b[?1049l"

afterAll(() => rmSync(HOME, { recursive: true, force: true }))

async function run(...args: string[]) {
  const proc = Bun.spawn([process.execPath, MAIN, ...args], {
    env: ENV, stdin: "ignore", stdout: "pipe", stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited])
  return { stdout, stderr, code }
}

describe("--dump", () => {
  test("delivers the whole frame to a reader slower than the pipe buffer", async () => {
    const proc = Bun.spawn(["sh", "-c", '"$0" "$1" --dump --frame 370 | (sleep 0.5; cat)', process.execPath, MAIN], {
      env: ENV, stdin: "ignore", stdout: "pipe",
    })
    expect(await new Response(proc.stdout).text()).toBe(dumpFrame(370))
  })

  test("stays quiet when the reader closes early", async () => {
    const proc = Bun.spawn(["sh", "-c", '"$0" "$1" --dump | head -c 5', process.execPath, MAIN], {
      env: ENV, stdin: "ignore", stdout: "pipe", stderr: "pipe",
    })
    expect(await new Response(proc.stderr).text()).toBe("")
  })
})

describe("arguments", () => {
  test("--help prints usage and succeeds", async () => {
    const { stdout, code } = await run("--help")
    expect(code).toBe(0)
    expect(stdout).toContain("--dump")
  })

  test.each([
    [["--bogus"]],
    [["--dump", "--bogus"]],
    [["--dump", "--frame"]],
    [["--dump", "--frame", ""]],
    [["--dump", "--frame", "-1"]],
    [["--dump", "--frame", "1.5"]],
    [["--frame", "3"]],
  ])("rejects %j with a usage error", async (args) => {
    const { stdout, stderr, code } = await run(...args)
    expect(code).toBe(2)
    expect(stdout).toBe("")
    expect(stderr).toStartWith("space-invaders: ")
  })

  test("interactive mode refuses to start without a TTY", async () => {
    const { stderr, code } = await run()
    expect(code).toBe(1)
    expect(stderr).toContain("requires a TTY")
  })
})

// A pty that answers device-attribute queries, so startup does not wait for timeouts.
type Act = (
  screen: () => string,
  write: (keys: string) => void,
  resize: (cols: number, rows: number) => void,
) => Promise<void>

async function runInTerminal(act: Act, kitty = false) {
  let output = ""
  const decoder = new TextDecoder()
  const proc = Bun.spawn([process.execPath, MAIN], {
    env: ENV,
    terminal: {
      cols: 100,
      rows: 30,
      data(terminal, bytes) {
        const chunk = decoder.decode(bytes, { stream: true })
        output += chunk
        if (kitty)
          for (const [, id] of chunk.matchAll(/\x1b_G[^;\x1b]*?i=(\d+)[^;\x1b]*a=q[^\x1b]*\x1b\\/g))
            terminal.write(`\x1b_Gi=${id};OK\x1b\\`)
        for (const _ of chunk.matchAll(/\x1b\[0?c/g)) terminal.write("\x1b[?62;c")
      },
    },
  })
  const terminal = proc.terminal!
  await act(() => output, (keys) => terminal.write(keys), (cols, rows) => terminal.resize(cols, rows))
  const code = await proc.exited
  terminal.close()
  return { output, code }
}

async function until(condition: () => boolean, what: string): Promise<void> {
  const deadline = performance.now() + 4000
  while (!condition()) {
    if (performance.now() > deadline) throw new Error(`timed out waiting for ${what}`)
    await Bun.sleep(10)
  }
}

describe("interactive mode", () => {
  test("prints its notices after leaving the alternate screen", async () => {
    const { output, code } = await runInTerminal(async (screen, write) => {
      await until(() => screen().includes("█"), "the first frame")
      write("q")
    })
    expect(code).toBe(0)
    const left = output.lastIndexOf(LEAVE_ALT_SCREEN)
    expect(left).toBeGreaterThan(-1)
    expect(output.indexOf("palette entries unavailable")).toBeGreaterThan(left)
    expect(output.indexOf("kitty halo unavailable")).toBeGreaterThan(left)
  })

  test("uploads halos again after a resize and deletes them on exit", async () => {
    const uploads = (s: string) => s.split("a=t,").length - 1
    const { output, code } = await runInTerminal(async (screen, write, resize) => {
      await until(() => screen().includes("a=p,"), "halo placement")
      const before = screen().length
      for (let i = 0; i < 20; i++) resize(101 + i, 31)
      await until(() => screen().indexOf("a=p,", before) > -1 && uploads(screen()) >= 24, "halos after resize")
      write("q")
    }, true)
    expect(code).toBe(0)
    expect(uploads(output)).toBeLessThanOrEqual(12 * 4)
    const left = output.lastIndexOf(LEAVE_ALT_SCREEN)
    expect(output.lastIndexOf("a=d,d=I")).toBeGreaterThan(output.lastIndexOf("a=p,"))
    expect(output.lastIndexOf("a=d,d=I")).toBeLessThan(left)
  })
})
