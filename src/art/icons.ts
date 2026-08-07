import Phaser from 'phaser'
import { tone, ovalPx, rrPx, pxRect as px } from './palette'

// ===== Ikon UI pixel =====
// Kenapa digambar, bukan pakai aset Kenney: dua pack Kenney di repo ini
// (rpg-urban-pack & roguelike-modern-city) isinya TILESET LINGKUNGAN —
// bangunan, jalan, mobil, pohon, bangku. Ga ada satu pun ikon UI di sana
// (STR/AGI/LUCK/VIT, trofi, medali, centang, kunci). Jadi buat ngilangin
// emoji dari UI, ikonnya harus digambar. Audio Kenney tetap kepakai.
//
// Ukuran 16x16 biar enteng dan tajam waktu dipajang di HTML (data URL) maupun
// sebagai sprite Phaser.

export const ICON = 16

type Gambar = (ctx: CanvasRenderingContext2D) => void

const EMAS = tone('#ffd93d')
const PERAK = tone('#d8dce4')
const PERUNGGU = tone('#c98a4b')

// Garis diagonal pixel — dipakai centang, silang, panah
function garis(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, c: string) {
  ctx.fillStyle = c
  const dx = Math.abs(x1 - x0)
  const dy = Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx - dy
  let x = x0
  let y = y0
  for (let i = 0; i < 64; i++) {
    ctx.fillRect(x, y, w, w)
    if (x === x1 && y === y1) break
    const e2 = 2 * err
    if (e2 > -dy) { err -= dy; x += sx }
    if (e2 < dx) { err += dx; y += sy }
  }
}

const IKON: Record<string, Gambar> = {
  // ---- Stat ----
  str: (c) => {
    // Lengan berotot mengepal
    const k = tone('#e0a878')
    rrPx(c, 3, 6, 6, 6, 2, k.out)
    rrPx(c, 4, 7, 4, 4, 1, k.base)
    ovalPx(c, 10, 8, 4, 4, k.out)
    ovalPx(c, 10, 8, 3, 3, k.base)
    px(c, 8, 5, 5, 2, k.dark)
    px(c, 4, 8, 2, 1, k.light)
  },
  agi: (c) => {
    // Petir
    const t = EMAS
    c.fillStyle = t.out
    c.fillRect(8, 1, 5, 7); c.fillRect(4, 7, 6, 3); c.fillRect(3, 9, 6, 6)
    c.fillStyle = t.base
    c.fillRect(8, 2, 3, 5); c.fillRect(5, 7, 4, 2); c.fillRect(4, 9, 4, 5)
    px(c, 8, 2, 1, 4, t.light)
  },
  luck: (c) => {
    // Semanggi 4 daun
    const h = tone('#4dc95f')
    for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 2], [3, 2]]) {
      ovalPx(c, 8 + dx, 7 + dy, 3, 3, h.out)
      ovalPx(c, 8 + dx, 7 + dy, 2, 2, h.base)
    }
    px(c, 7, 10, 2, 5, tone('#2f7a3a').base)
    px(c, 4, 3, 1, 1, h.light)
  },
  vit: (c) => {
    // Perisai
    const b = tone('#5b8ad0')
    c.fillStyle = b.out
    for (let y = 0; y < 14; y++) {
      const t = y / 13
      const w = Math.round(6 * (1 - t * t * 0.9))
      c.fillRect(8 - w, 1 + y, w * 2, 1)
    }
    c.fillStyle = b.base
    for (let y = 1; y < 12; y++) {
      const t = y / 12
      const w = Math.round(5 * (1 - t * t * 0.9))
      c.fillRect(8 - w, 2 + y, w * 2, 1)
    }
    px(c, 5, 3, 2, 4, b.light)
  },

  // ---- Tombol / status ----
  check: (c) => {
    garis(c, 3, 8, 6, 12, 2, '#1a3a20')
    garis(c, 6, 12, 13, 3, 2, '#1a3a20')
    garis(c, 3, 7, 6, 11, 2, '#5ada6a')
    garis(c, 6, 11, 13, 2, 2, '#5ada6a')
  },
  cross: (c) => {
    garis(c, 3, 3, 12, 12, 2, '#4a1418')
    garis(c, 12, 3, 3, 12, 2, '#4a1418')
    garis(c, 3, 2, 12, 11, 2, '#ff6b6b')
    garis(c, 12, 2, 3, 11, 2, '#ff6b6b')
  },
  back: (c) => {
    garis(c, 2, 8, 8, 2, 2, '#e8e8f0')
    garis(c, 2, 8, 8, 14, 2, '#e8e8f0')
    px(c, 2, 7, 12, 2, '#e8e8f0')
  },
  refresh: (c) => {
    // Panah melingkar
    const t = tone('#5ad0c8')
    ovalPx(c, 8, 8, 6, 6, t.out)
    ovalPx(c, 8, 8, 4, 4, 'rgba(0,0,0,0)')
    c.globalCompositeOperation = 'destination-out'
    ovalPx(c, 8, 8, 4, 4, '#000')
    c.fillRect(8, 0, 8, 6)
    c.globalCompositeOperation = 'source-over'
    ovalPx(c, 8, 8, 6, 6, t.base)
    c.globalCompositeOperation = 'destination-out'
    ovalPx(c, 8, 8, 4, 4, '#000')
    c.fillRect(9, 0, 7, 5)
    c.globalCompositeOperation = 'source-over'
    // Mata panah
    px(c, 9, 1, 5, 2, t.base)
    px(c, 12, 0, 3, 5, t.base)
  },
  key: (c) => {
    const t = EMAS
    ovalPx(c, 5, 6, 4, 4, t.out)
    ovalPx(c, 5, 6, 3, 3, t.base)
    ovalPx(c, 5, 6, 1, 1, '#241c10')
    px(c, 7, 8, 7, 2, t.out)
    px(c, 7, 8, 6, 1, t.base)
    px(c, 11, 10, 2, 3, t.out)
    px(c, 13, 10, 2, 2, t.out)
  },
  crown: (c) => {
    const t = EMAS
    px(c, 2, 6, 12, 6, t.out)
    px(c, 3, 7, 10, 4, t.base)
    for (let i = 0; i < 3; i++) px(c, 2 + i * 5, 2, 2, 5, t.out)
    for (let i = 0; i < 3; i++) px(c, 2 + i * 5, 3, 2, 4, t.base)
    px(c, 7, 1, 2, 2, '#ff5a5a')
    px(c, 4, 8, 3, 1, t.light)
  },
  coin: (c) => {
    const t = EMAS
    ovalPx(c, 8, 8, 7, 7, t.out)
    ovalPx(c, 8, 8, 6, 6, t.base)
    ovalPx(c, 8, 8, 4, 4, t.dark)
    px(c, 5, 4, 3, 2, t.light)
  },
  star: (c) => {
    const t = EMAS
    px(c, 7, 1, 2, 13, t.base)
    px(c, 1, 7, 13, 2, t.base)
    garis(c, 3, 3, 12, 12, 2, t.base)
    garis(c, 12, 3, 3, 12, 2, t.base)
    ovalPx(c, 8, 8, 3, 3, t.light)
  },

  // ---- Tempat / menu ----
  house: (c) => {
    const d = tone('#c25a4a')
    const b = tone('#e8dcc0')
    c.fillStyle = d.out
    for (let y = 0; y < 6; y++) c.fillRect(2 + (5 - y), 2 + y, (y + 1) * 2, 1)
    c.fillStyle = d.base
    for (let y = 1; y < 6; y++) c.fillRect(3 + (5 - y), 2 + y, y * 2, 1)
    rrPx(c, 3, 8, 10, 7, 1, b.out)
    rrPx(c, 4, 9, 8, 5, 1, b.base)
    px(c, 7, 11, 3, 4, tone('#6a4a2a').base)
  },
  school: (c) => {
    const b = tone('#8fa8c8')
    rrPx(c, 2, 5, 12, 10, 1, b.out)
    rrPx(c, 3, 6, 10, 8, 1, b.base)
    px(c, 4, 7, 2, 2, '#2a3a50'); px(c, 7, 7, 2, 2, '#2a3a50'); px(c, 10, 7, 2, 2, '#2a3a50')
    px(c, 6, 11, 4, 4, '#4a3a2a')
    px(c, 7, 1, 2, 4, '#c8c8d0')
    px(c, 9, 1, 4, 3, '#ff5a5a')
  },
  cart: (c) => {
    const t = tone('#5ad0c8')
    px(c, 1, 3, 3, 2, t.base)
    c.fillStyle = t.out
    c.fillRect(4, 4, 10, 2); c.fillRect(4, 6, 2, 4); c.fillRect(12, 6, 2, 4); c.fillRect(4, 9, 10, 2)
    c.fillStyle = t.base
    c.fillRect(5, 6, 8, 4)
    ovalPx(c, 6, 13, 2, 2, '#2a2a3a')
    ovalPx(c, 12, 13, 2, 2, '#2a2a3a')
  },
  book: (c) => {
    const t = tone('#c9a961')
    rrPx(c, 2, 3, 12, 11, 1, t.out)
    rrPx(c, 3, 4, 5, 9, 1, '#f4ecd8')
    rrPx(c, 8, 4, 5, 9, 1, '#e8e0c8')
    px(c, 7, 3, 2, 11, t.dark)
    px(c, 4, 6, 3, 1, '#a8a090'); px(c, 4, 8, 3, 1, '#a8a090')
    px(c, 9, 6, 3, 1, '#a8a090'); px(c, 9, 8, 3, 1, '#a8a090')
  },
  map: (c) => {
    const t = tone('#d8c8a0')
    rrPx(c, 1, 3, 14, 10, 1, t.out)
    rrPx(c, 2, 4, 12, 8, 1, t.base)
    px(c, 5, 4, 1, 8, t.dark); px(c, 10, 4, 1, 8, t.dark)
    garis(c, 3, 10, 8, 5, 1, '#5a8a4a')
    garis(c, 8, 5, 13, 8, 1, '#5a8a4a')
    px(c, 11, 6, 2, 2, '#e04040')
  },
  party: (c) => {
    const a = tone('#5b8ad0')
    const b = tone('#e0a878')
    ovalPx(c, 5, 5, 3, 3, a.out); ovalPx(c, 5, 5, 2, 2, b.base)
    rrPx(c, 2, 8, 6, 6, 2, a.out); rrPx(c, 3, 9, 4, 5, 1, a.base)
    ovalPx(c, 11, 6, 3, 3, tone('#c95f5f').out); ovalPx(c, 11, 6, 2, 2, b.base)
    rrPx(c, 8, 9, 6, 5, 2, tone('#c95f5f').out); rrPx(c, 9, 10, 4, 4, 1, tone('#c95f5f').base)
  },
  food: (c) => {
    // Mangkuk isi + uap
    const m = tone('#e0e4ec')
    const k = tone('#e08a4a')
    ovalPx(c, 8, 8, 6, 3, k.out)
    ovalPx(c, 8, 8, 5, 2, k.base)
    c.fillStyle = m.out
    for (let y = 0; y < 6; y++) c.fillRect(2 + y, 8 + y, 12 - y * 2, 1)
    c.fillStyle = m.base
    for (let y = 0; y < 5; y++) c.fillRect(3 + y, 8 + y, 10 - y * 2, 1)
    px(c, 5, 2, 1, 4, 'rgba(255,255,255,0.5)')
    px(c, 8, 1, 1, 4, 'rgba(255,255,255,0.5)')
    px(c, 11, 2, 1, 4, 'rgba(255,255,255,0.5)')
  },
  shirt: (c) => {
    const t = tone('#c95f8a')
    c.fillStyle = t.out
    c.fillRect(2, 3, 12, 3); c.fillRect(3, 5, 10, 10)
    c.fillStyle = t.base
    c.fillRect(4, 6, 8, 8)
    px(c, 1, 4, 3, 5, t.out); px(c, 12, 4, 3, 5, t.out)
    px(c, 6, 3, 4, 2, t.dark)
    px(c, 5, 7, 2, 4, t.light)
  },
  // ---- Ikon efek status (buff & debuff) ----
  // Bentuknya dibedain tegas, bukan cuma warna — di baris HUD ukurannya
  // kecil, kalau cuma beda warna susah dibedain sekilas apalagi pas ramai.
  efek_jaring: (c) => {
    const t = tone('#e8ecf4')
    ovalPx(c, 8, 8, 7, 7, t.dark)
    ovalPx(c, 8, 8, 5, 5, t.base)
    c.fillStyle = '#ffffff'
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      for (let r = 2; r < 8; r++) c.fillRect(Math.round(8 + Math.cos(a) * r), Math.round(8 + Math.sin(a) * r), 1, 1)
    }
  },
  efek_racun: (c) => {
    // Tengkorak kecil di atas gelembung — racun
    const h = tone('#5fc46a')
    ovalPx(c, 8, 10, 6, 5, h.out)
    ovalPx(c, 8, 10, 5, 4, h.base)
    ovalPx(c, 5, 4, 2, 2, h.base)
    ovalPx(c, 11, 3, 2, 2, h.base)
    px(c, 6, 9, 2, 2, '#1e3a22')
    px(c, 9, 9, 2, 2, '#1e3a22')
    px(c, 7, 12, 3, 1, '#1e3a22')
  },
  efek_bakar: (c) => {
    const w = ['#ff5a1a', '#ff9a2a', '#ffe066']
    for (let i = 0; i < 3; i++) ovalPx(c, 8, 11 - i * 2, 6 - i * 1.5, 5 - i, w[i])
    px(c, 7, 2, 2, 3, '#ffe066')
  },
  efek_lemah: (c) => {
    // Panah turun — kekuatan berkurang
    const t = tone('#c9a7ff')
    px(c, 7, 2, 3, 8, t.base)
    garis(c, 3, 8, 8, 13, 2, t.base)
    garis(c, 13, 8, 8, 13, 2, t.base)
    px(c, 6, 1, 5, 1, t.light)
  },
  efek_gemetar: (c) => {
    // Garis zigzag — gerakan tersendat
    const t = tone('#ffd93d')
    for (let i = 0; i < 4; i++) {
      px(c, 2 + i * 3, 5 + (i % 2) * 4, 3, 3, t.base)
      px(c, 2 + i * 3, 5 + (i % 2) * 4, 2, 1, t.light)
    }
  },
  efek_kenyang: (c) => {
    // Hati — pemulihan
    const t = tone('#7ed957')
    ovalPx(c, 5, 6, 4, 4, t.out)
    ovalPx(c, 11, 6, 4, 4, t.out)
    ovalPx(c, 5, 6, 3, 3, t.base)
    ovalPx(c, 11, 6, 3, 3, t.base)
    c.fillStyle = t.out
    for (let i = 0; i < 8; i++) c.fillRect(2 + i, 8 + i, 12 - i * 2, 1)
    c.fillStyle = t.base
    for (let i = 0; i < 7; i++) c.fillRect(3 + i, 8 + i, 10 - i * 2, 1)
    px(c, 4, 5, 2, 2, t.light)
  },
  efek_gesit: (c) => {
    // Dua chevron menghadap kanan + garis laju di belakangnya.
    // Versi pertama (gumpalan + dua strip) ga kebaca apa-apa di ukuran HUD.
    const t = tone('#5ad0ff')
    for (const dx of [0, 5]) {
      garis(c, 6 + dx, 2, 11 + dx, 8, 2, t.out)
      garis(c, 11 + dx, 8, 6 + dx, 14, 2, t.out)
      garis(c, 6 + dx, 3, 10 + dx, 8, 2, t.base)
      garis(c, 10 + dx, 8, 6 + dx, 13, 2, t.base)
    }
    px(c, 0, 5, 5, 2, t.light)
    px(c, 0, 9, 4, 2, t.light)
  },
  efek_garang: (c) => {
    // Panah naik — kekuatan bertambah
    const t = tone('#ff6b6b')
    px(c, 7, 6, 3, 8, t.base)
    garis(c, 3, 7, 8, 2, 2, t.base)
    garis(c, 13, 7, 8, 2, 2, t.base)
    px(c, 6, 13, 5, 1, t.dark)
  },
  efek_tameng: (c) => {
    const b = tone('#8fa8ff')
    c.fillStyle = b.out
    for (let y = 0; y < 14; y++) {
      const t = y / 13
      const w = Math.round(6 * (1 - t * t * 0.9))
      c.fillRect(8 - w, 1 + y, w * 2, 1)
    }
    c.fillStyle = b.base
    for (let y = 1; y < 12; y++) {
      const t = y / 12
      const w = Math.round(5 * (1 - t * t * 0.9))
      c.fillRect(8 - w, 2 + y, w * 2, 1)
    }
    px(c, 6, 5, 4, 2, b.light)
    px(c, 7, 4, 2, 5, b.light)
  },

  sword: (c) => {
    const b = tone('#d8dce4')
    garis(c, 3, 13, 11, 3, 2, b.out)
    garis(c, 4, 12, 11, 4, 1, b.base)
    px(c, 11, 2, 3, 3, b.light)
    garis(c, 2, 9, 7, 14, 2, tone('#8a6a3a').out)
    px(c, 1, 12, 4, 4, tone('#8a6a3a').base)
  },
  trophy: (c) => {
    const t = EMAS
    rrPx(c, 4, 2, 8, 7, 2, t.out)
    rrPx(c, 5, 3, 6, 5, 1, t.base)
    px(c, 1, 3, 3, 4, t.out); px(c, 12, 3, 3, 4, t.out)
    px(c, 7, 9, 2, 3, t.dark)
    rrPx(c, 4, 12, 8, 3, 1, t.out)
    rrPx(c, 5, 12, 6, 2, 1, t.base)
    px(c, 6, 4, 2, 2, t.light)
  },
  medal1: (c) => medali(c, EMAS),
  medal2: (c) => medali(c, PERAK),
  medal3: (c) => medali(c, PERUNGGU),
  skull: (c) => {
    const b = tone('#e8e4d6')
    ovalPx(c, 8, 7, 6, 6, b.out)
    ovalPx(c, 8, 7, 5, 5, b.base)
    ovalPx(c, 6, 7, 2, 2, '#241c18')
    ovalPx(c, 10, 7, 2, 2, '#241c18')
    px(c, 7, 10, 2, 2, '#241c18')
    rrPx(c, 5, 12, 6, 3, 1, b.out)
    px(c, 6, 12, 1, 3, b.base); px(c, 8, 12, 1, 3, b.base)
  },
  // Hantu kecil — ganti emoji zombie di layar loading & judul
  ghost: (c) => {
    const b = tone('#9ad0a5')
    ovalPx(c, 8, 7, 6, 6, b.out)
    ovalPx(c, 8, 7, 5, 5, b.base)
    c.fillStyle = b.out
    for (let i = 0; i < 4; i++) c.fillRect(2 + i * 3, 11, 3, i % 2 === 0 ? 4 : 2)
    c.fillStyle = b.base
    for (let i = 0; i < 4; i++) c.fillRect(3 + i * 3, 11, 2, i % 2 === 0 ? 3 : 1)
    ovalPx(c, 6, 6, 2, 2, '#241c18')
    ovalPx(c, 10, 6, 2, 2, '#241c18')
  },
}

function medali(c: CanvasRenderingContext2D, t: ReturnType<typeof tone>) {
  px(c, 5, 1, 2, 5, '#c95f5f')
  px(c, 9, 1, 2, 5, '#5b8ad0')
  ovalPx(c, 8, 10, 5, 5, t.out)
  ovalPx(c, 8, 10, 4, 4, t.base)
  ovalPx(c, 8, 10, 2, 2, t.dark)
  px(c, 6, 8, 2, 1, t.light)
}

export const ICON_KEYS = Object.keys(IKON)
export const iconKey = (nama: string) => `ikon_${nama}`

export function generateIcons(scene: Phaser.Scene) {
  if (scene.textures.exists(iconKey('str'))) return
  for (const [nama, fn] of Object.entries(IKON)) {
    const cv = scene.textures.createCanvas(iconKey(nama), ICON, ICON)
    if (!cv) continue
    const ctx = cv.getContext()
    ctx.imageSmoothingEnabled = false
    fn(ctx)
    cv.refresh()
  }
}

// Data URL buat panel HTML (toko, job, stat) — di sana ga bisa pakai sprite
const cacheUrl = new Map<string, string>()
export function iconUrl(scene: Phaser.Scene, nama: string): string {
  const cached = cacheUrl.get(nama)
  if (cached) return cached
  const tex = scene.textures.get(iconKey(nama))
  const src = tex?.getSourceImage() as HTMLCanvasElement | undefined
  if (!src || typeof src.toDataURL !== 'function') return ''
  const url = src.toDataURL()
  cacheUrl.set(nama, url)
  return url
}

// <img> siap tempel di innerHTML
export function iconImg(scene: Phaser.Scene, nama: string, ukuran = 18): string {
  const url = iconUrl(scene, nama)
  if (!url) return ''
  return `<img src="${url}" width="${ukuran}" height="${ukuran}" style="image-rendering:pixelated;vertical-align:middle" alt="" />`
}
