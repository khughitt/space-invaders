export interface Oklab { L: number; a: number; b: number }
export interface Rgb { r: number; g: number; b: number }

const srgbToLinear = (u: number) => (u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4)
const linearToSrgb = (u: number) => (u <= 0.0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - 0.055)

export function hexToOklab(hex: string): Oklab {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) throw new Error(`invalid hex color: ${JSON.stringify(hex)}`)
  const n = parseInt(m[1], 16)
  const r = srgbToLinear(((n >> 16) & 0xff) / 255)
  const g = srgbToLinear(((n >> 8) & 0xff) / 255)
  const b = srgbToLinear((n & 0xff) / 255)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m2 = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return {
    L: 0.2104542553 * l + 0.793617785 * m2 - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m2 + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m2 - 0.808675766 * s,
  }
}

export function oklabToRgb(c: Oklab): Rgb {
  const l = (c.L + 0.3963377774 * c.a + 0.2158037573 * c.b) ** 3
  const m = (c.L - 0.1055613458 * c.a - 0.0638541728 * c.b) ** 3
  const s = (c.L - 0.0894841775 * c.a - 1.291485548 * c.b) ** 3
  const to255 = (u: number) => Math.round(255 * Math.min(1, Math.max(0, linearToSrgb(u))))
  return {
    r: to255(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: to255(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: to255(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  }
}
