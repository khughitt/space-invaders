import { describe, expect, test } from "bun:test"
import { CliRenderEvents } from "@opentui/core"
import { createTerminalCapabilities, createTestRenderer } from "@opentui/core/testing"
import { deferExit, onKittyAvailable } from "../src/interactive"

describe("onKittyAvailable", () => {
  test("activates once when a late capability response enables Kitty graphics", async () => {
    const { renderer } = await createTestRenderer({ width: 10, height: 5 })
    let activations = 0

    onKittyAvailable(renderer, () => activations++)
    renderer.emit(CliRenderEvents.CAPABILITIES, createTerminalCapabilities())
    expect(activations).toBe(0)

    renderer.emit(CliRenderEvents.CAPABILITIES, createTerminalCapabilities({ kitty_graphics: true }))
    renderer.emit(CliRenderEvents.CAPABILITIES, createTerminalCapabilities({ kitty_graphics: true }))
    expect(activations).toBe(1)

    renderer.destroy()
  })
})

describe("deferExit", () => {
  test("lets a render-error destroy finish before exiting", async () => {
    const { renderer, renderOnce } = await createTestRenderer({ width: 10, height: 5 })
    const order: string[] = []

    renderer.on(CliRenderEvents.DESTROY, () => order.push("destroy"))
    renderer.on(CliRenderEvents.RENDER_ERROR, () => {
      renderer.destroy()
      deferExit(1, (code) => order.push(`exit:${code}`))
    })
    renderer.addPostProcessFn(() => {
      throw new Error("boom")
    })

    await renderOnce()
    expect(order).toEqual(["destroy"])
    await new Promise<void>((resolve) => setImmediate(resolve))
    expect(order).toEqual(["destroy", "exit:1"])
  })
})
