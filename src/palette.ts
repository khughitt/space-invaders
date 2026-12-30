import { hexToOklab, type Oklab } from "./oklab"

export const STOCK_PALETTE: string[] = [
  "#000000", "#cd0000", "#00cd00", "#cdcd00",
  "#0000ee", "#cd00cd", "#00cdcd", "#e5e5e5",
  "#7f7f7f", "#ff0000", "#00ff00", "#ffff00",
  "#5c5cff", "#ff00ff", "#00ffff", "#ffffff",
]

export interface ResolvedPalette {
  slots: Oklab[]
  substituted: number[]
}

// OpenTUI normalizes OSC 4 replies to "#rrggbb" | null; hexToOklab
// throws on anything else (fail early rather than re-parse defensively).
export function resolvePalette(replies: (string | null)[]): ResolvedPalette {
  const substituted: number[] = []
  const slots = STOCK_PALETTE.map((stock, i) => {
    const raw = replies[i]
    if (raw == null) {
      substituted.push(i)
      return hexToOklab(stock)
    }
    return hexToOklab(raw)
  })
  return { slots, substituted }
}
