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

// ===== Bentuk bulat, tetap pixel-perfect =====
// fillRect lurus doang bikin siluet kotak & kaku. Tiga helper ini menggambar
// bentuk bulat baris per baris (bukan arc bawaan canvas) — hasilnya tetap
// tajam per pixel, ga blur, tapi lekuknya kebaca bulat.
// Dipakai bareng hero (art/hero_hd.ts) & musuh (art/enemies.ts).

export function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

// Elips isi penuh, berpusat di (cx, cy)
export function ovalPx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string
) {
  ctx.fillStyle = color
  for (let y = -ry; y <= ry; y++) {
    const t = 1 - (y * y) / (ry * ry)
    if (t <= 0) continue
    const w = Math.round(rx * Math.sqrt(t))
    if (w <= 0) continue
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1)
  }
}

// Potongan elips: cuma baris dari -ry sampai sampaiY. Buat rambut/batok/kubah.
export function ovalTopPx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sampaiY: number,
  color: string
) {
  ctx.fillStyle = color
  for (let y = -ry; y <= sampaiY; y++) {
    const t = 1 - (y * y) / (ry * ry)
    if (t <= 0) continue
    const w = Math.round(rx * Math.sqrt(t))
    if (w <= 0) continue
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1)
  }
}

// Kotak sudut tumpul — badan, lengan, kaki
export function rrPx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string
) {
  ctx.fillStyle = color
  const rad = Math.min(r, Math.floor(w / 2), Math.floor(h / 2))
  for (let i = 0; i < h; i++) {
    let inset = 0
    if (i < rad) {
      const d = rad - i - 0.5
      inset = rad - Math.round(Math.sqrt(Math.max(0, rad * rad - d * d)))
    } else if (i >= h - rad) {
      const d = i - (h - rad) + 0.5
      inset = rad - Math.round(Math.sqrt(Math.max(0, rad * rad - d * d)))
    }
    const ww = w - inset * 2
    if (ww > 0) ctx.fillRect(x + inset, y + i, ww, 1)
  }
}
