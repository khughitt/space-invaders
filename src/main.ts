import { dumpFrame } from "./dump"

const args = process.argv.slice(2)

if (args.includes("--dump")) {
  const frameIndex = args.indexOf("--frame")
  const frameNo = frameIndex >= 0 ? Number(args[frameIndex + 1]) : 0
  if (!Number.isInteger(frameNo) || frameNo < 0) {
    console.error(`space-invaders: --frame must be a non-negative integer, got ${args[frameIndex + 1]}`)
    process.exit(2)
  }
  process.stdout.write(dumpFrame(frameNo))
  process.exit(0)
}

console.error("space-invaders: interactive mode not implemented yet")
process.exit(1)
