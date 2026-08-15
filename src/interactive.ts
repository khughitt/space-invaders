import { CliRenderEvents, type CliRenderer, type TerminalCapabilities } from "@opentui/core"

export function onKittyAvailable(renderer: CliRenderer, enable: () => void): void {
  let enabled = false
  const update = (capabilities: TerminalCapabilities) => {
    if (enabled || !capabilities.kitty_graphics) return
    enabled = true
    enable()
  }
  renderer.on(CliRenderEvents.CAPABILITIES, update)
  if (renderer.capabilities) update(renderer.capabilities)
}

export function deferExit(code: number, exit: (code: number) => void = process.exit): void {
  setImmediate(() => exit(code))
}
