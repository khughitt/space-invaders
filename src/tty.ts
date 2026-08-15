import { writeSync } from "node:fs"

export type RawWriter = (fd: number, data: Uint8Array, offset: number, length: number) => number

const defaultWriter: RawWriter = (fd, data, offset, length) =>
  writeSync(fd, data, offset, length)

export function writeAll(data: string, writer: RawWriter = defaultWriter): void {
  const buf = Buffer.from(data, "utf8")
  let offset = 0
  while (offset < buf.length) {
    const n = writer(1, buf, offset, buf.length - offset)
    if (n <= 0) throw new Error(`writeAll: writer made no progress at offset ${offset}/${buf.length}`)
    offset += n
  }
}
