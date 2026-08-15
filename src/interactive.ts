import { CliRenderEvents, type CliRenderer, type TerminalCapabilities } from "@opentui/core"

export function watchKittyActivation(renderer: CliRenderer): () => boolean {
  let seen = false
  let pending = false
  const update = (capabilities: TerminalCapabilities) => {
    if (seen || !capabilities.kitty_graphics) return
    seen = true
    pending = true
  }
  renderer.on(CliRenderEvents.CAPABILITIES, update)
  if (renderer.capabilities) update(renderer.capabilities)
  return () => {
    if (!pending) return false
    pending = false
    return true
  }
}

export function deferExit(code: number, exit: (code: number) => void = process.exit): void {
  setImmediate(() => exit(code))
}
