import { describe, expect, test } from "bun:test"
import { CliRenderEvents } from "@opentui/core"
import { createTerminalCapabilities, createTestRenderer } from "@opentui/core/testing"
import { deferExit, watchKittyActivation } from "../src/interactive"

describe("watchKittyActivation", () => {
  test("latches the first late Kitty capability once", async () => {
    const { renderer } = await createTestRenderer({ width: 10, height: 5 })
    const takeActivation = watchKittyActivation(renderer)

    renderer.emit(CliRenderEvents.CAPABILITIES, createTerminalCapabilities())
    expect(takeActivation()).toBe(false)

    renderer.emit(CliRenderEvents.CAPABILITIES, createTerminalCapabilities({ kitty_graphics: true }))
    renderer.emit(CliRenderEvents.CAPABILITIES, createTerminalCapabilities({ kitty_graphics: true }))
    expect(takeActivation()).toBe(true)
    expect(takeActivation()).toBe(false)

    renderer.destroy()
  })

  test("routes transition failures through render:error", async () => {
    const { renderer, renderOnce } = await createTestRenderer({ width: 10, height: 5 })
    const takeActivation = watchKittyActivation(renderer)
    const errors: string[] = []

    renderer.on(CliRenderEvents.RENDER_ERROR, (event) => {
      errors.push(event.error.message)
      renderer.destroy()
    })
    renderer.addPostProcessFn(() => {
      if (takeActivation()) throw new Error("transition write failed")
    })
    renderer.emit(CliRenderEvents.CAPABILITIES, createTerminalCapabilities({ kitty_graphics: true }))
    expect(errors).toEqual([])

    await renderOnce()
    expect(errors).toEqual(["transition write failed"])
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
