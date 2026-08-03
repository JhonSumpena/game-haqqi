// Helper warna buat pixel art HD.
// Kunci "HD" di sini bukan cuma resolusi — tapi tiap material digambar
// 4 tone: outline > shadow > base > highlight. Sumber cahaya dari kiri-atas.

export interface Rgb {
  r: number
  g: number
  b: number
}

export function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

// amt > 0 → terang, amt < 0 → gelap. Range wajar -0.6 .. 0.6
export function shade(hex: string, amt: number): string {
  const { r, g, b } = hexToRgb(hex)
  if (amt >= 0) {
    return rgbToHex({ r: r + (255 - r) * amt, g: g + (255 - g) * amt, b: b + (255 - b) * amt })
  }
  const k = 1 + amt
  return rgbToHex({ r: r * k, g: g * k, b: b * k })
}

// Outline gelap yang masih "nyawa" — dicampur warna materialnya, bukan hitam mati.
// Ini yang bikin sprite kelihatan hangat, bukan kayak stiker.
export function outlineOf(hex: string): string {
  const { r, g, b } = hexToRgb(hex)
  return rgbToHex({ r: r * 0.25 + 12, g: g * 0.25 + 12, b: b * 0.28 + 18 })
}

// Set 4 tone sekaligus — dipakai hampir semua fungsi gambar
export interface Tone {
  out: string
  dark: string
  base: string
  light: string
}

export function tone(hex: string): Tone {
  return {
    out: outlineOf(hex),
    dark: shade(hex, -0.3),
    base: hex,
    light: shade(hex, 0.28),
  }
}

// Outline netral buat bagian yang ga punya material jelas
export const INK = '#141019'
