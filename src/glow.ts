import type { Box } from "./layout"
import type { Rgb } from "./oklab"

export const IMAGE_ID_BASE = 0x490000
export const HALO_COUNT = 12

export function haloPixels(w: number, h: number, rgb: Rgb, peakAlpha = 0.18): Uint8Array {
  const px = new Uint8Array(w * h * 4)
  const cx = (w - 1) / 2, cy = (h - 1) / 2
  const sx = w / 6, sy = h / 6
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gauss = Math.exp(-(((x - cx) ** 2) / (2 * sx * sx) + ((y - cy) ** 2) / (2 * sy * sy)))
      const o = (y * w + x) * 4
      px[o] = rgb.r; px[o + 1] = rgb.g; px[o + 2] = rgb.b
      px[o + 3] = Math.round(255 * peakAlpha * gauss)
    }
  }
  return px
}

const CHUNK = 4096

export function transmitEscapes(id: number, w: number, h: number, pixels: Uint8Array): string[] {
  const b64 = Buffer.from(pixels).toString("base64")
  const chunks: string[] = []
  for (let i = 0; i < b64.length; i += CHUNK) chunks.push(b64.slice(i, i + CHUNK))
  return chunks.map((chunk, i) => {
    const meta = i === 0 ? `a=t,f=32,i=${id},s=${w},v=${h},q=2,` : ""
    const m = i < chunks.length - 1 ? 1 : 0
    return `\x1b_G${meta}m=${m};${chunk}\x1b\\`
  })
}

export function placeEscape(id: number, box: Box): string {
  return (
    `\x1b7\x1b[${box.y + 1};${box.x + 1}H` +
    `\x1b_Ga=p,i=${id},p=1,c=${box.w},r=${box.h},z=-1,q=2,C=1\x1b\\` +
    `\x1b8`
  )
}

export function deleteEscape(id: number): string {
  return `\x1b_Ga=d,d=I,i=${id},q=2\x1b\\`
}
