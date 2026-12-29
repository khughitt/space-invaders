import { parseArgs } from "node:util"

const USAGE = `Usage: bun run src/main.ts [--dump [--frame N]]

  --dump      write one 100x30 frame as ANSI text and exit (no TTY needed)
  --frame N   frame number to dump, at 30 frames per second (default 0)
  --help      show this help

Without options, runs the interactive poster. Quit with q, Esc, or Ctrl-C.`

function parseCommand(): { help: boolean; dump: boolean; frame: number } {
  const { values } = parseArgs({
    options: {
      help: { type: "boolean", default: false },
      dump: { type: "boolean", default: false },
      frame: { type: "string" },
    },
  })
  if (values.frame !== undefined && !values.dump) throw new Error("--frame requires --dump")
  const frame = values.frame ?? "0"
  if (!/^\d+$/.test(frame) || !Number.isSafeInteger(Number(frame)))
    throw new Error(`--frame must be a non-negative integer, got ${JSON.stringify(frame)}`)
  return { help: values.help, dump: values.dump, frame: Number(frame) }
}

async function main(): Promise<void> {
  let command: ReturnType<typeof parseCommand>
  try {
    command = parseCommand()
  } catch (err) {
    console.error(`space-invaders: ${(err as Error).message}\n\n${USAGE}`)
    process.exitCode = 2
    return
  }

  if (command.help) {
    console.log(USAGE)
    return
  }

  // Return instead of calling process.exit(), which would drop whatever a slow
  // pipe reader has not consumed yet.
  if (command.dump) {
    const { dumpFrame } = await import("./dump")
    process.stdout.on("error", (err: NodeJS.ErrnoException) => {
      if (err.code !== "EPIPE") throw err // `| head` closing early is fine
    })
    process.stdout.write(dumpFrame(command.frame))
    return
  }

  if (!process.stdout.isTTY || !process.stdin.isTTY) {
    console.error("space-invaders: interactive mode requires a TTY (use --dump for non-TTY output)")
    process.exitCode = 1
    return
  }

  const { runInteractive } = await import("./interactive")
  await runInteractive()
}

await main()
