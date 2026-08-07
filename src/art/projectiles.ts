import Phaser from 'phaser'
import { tone, shade, INK, ovalPx, rrPx, pxRect as px } from './palette'

// ===== Proyektil musuh =====
// Dulu SEMUA musuh ranged nembak benda yang sama: satu lingkaran putih polos
// (add.circle) dengan ledakan putih polos juga. Enam musuh yang beda-beda —
// Kunti, Kuyang, Banaspati, Tengkorak Pemanah, Ular, Laba-laba — pelurunya
// ga kebedain sama sekali, jadi pemain ga bisa baca ancaman mana yang datang.
//
// Sekarang tiap jenis punya sprite sendiri (24x24, 4 frame animasi), warna
// jejak sendiri, dan bentuk ledakan sendiri.

export const PROJ = 24

export type TipeProyektil = 'api' | 'roh' | 'tulang' | 'bisa' | 'jaring' | 'darah'

export interface InfoProyektil {
  // Warna jejak/partikel & ledakan
  jejak: string
  kilau: string
  // Ikut arah terbang? (panah & bola api iya; roh/jaring melayang bebas)
  putar: boolean
  // Radius ledakan relatif
  ledak: number
}

export const PROJ_INFO: Record<TipeProyektil, InfoProyektil> = {
  api: { jejak: '#ff8a2a', kilau: '#ffe066', putar: true, ledak: 14 },
  roh: { jejak: '#9fd8ff', kilau: '#eaf6ff', putar: false, ledak: 13 },
  tulang: { jejak: '#e8e4d6', kilau: '#ffffff', putar: true, ledak: 10 },
  bisa: { jejak: '#5fc46a', kilau: '#c8ffb0', putar: false, ledak: 12 },
  jaring: { jejak: '#e8ecf4', kilau: '#ffffff', putar: false, ledak: 15 },
  darah: { jejak: '#b0424f', kilau: '#ff8a9a', putar: false, ledak: 12 },
}

const C = PROJ / 2

// ---- Bola api: inti terang, lidah api menjulur ke belakang ----
function gambarApi(ctx: CanvasRenderingContext2D, f: number) {
  const kedip = f % 2
  // Ekor api (arah terbang ke kanan, jadi ekornya ke kiri)
  for (let i = 0; i < 4; i++) {
    const t = i / 4
    const rx = 3 + i * 1.6
    const ry = 3 - t * 1.5 + (i === kedip ? 1 : 0)
    const warna = ['#ff5a1a', '#ff7a2a', '#ff9a3a', '#ffb84d'][i]
    ovalPx(ctx, C - 3 - i * 2, C + (i % 2 === 0 ? 0 : 1), rx * 0.5, ry, warna)
  }
  ovalPx(ctx, C + 2, C, 6, 6, '#ff5a1a')
  ovalPx(ctx, C + 2, C, 5, 5, '#ff9a2a')
  ovalPx(ctx, C + 2, C, 3, 3, '#ffe066')
  ovalPx(ctx, C + 1, C - 1, 2, 2, '#fff6c8')
}

// ---- Roh: wajah samar melayang + juntaian ----
function gambarRoh(ctx: CanvasRenderingContext2D, f: number) {
  const goyang = f % 2 === 0 ? 0 : 1
  ovalPx(ctx, C, C - 1 + goyang, 7, 7, 'rgba(120,190,240,0.35)')
  ovalPx(ctx, C, C - 1 + goyang, 6, 6, '#cfeaff')
  ovalPx(ctx, C, C - 1 + goyang, 5, 5, '#eaf6ff')
  // Rongga mata — bikin kebaca "roh", bukan sekadar bola
  ovalPx(ctx, C - 2, C - 2 + goyang, 1, 2, '#3a6a8a')
  ovalPx(ctx, C + 2, C - 2 + goyang, 1, 2, '#3a6a8a')
  // Juntaian bawah bergelombang
  for (let i = 0; i < 3; i++) {
    const x = C - 3 + i * 3
    const h = 3 + ((i + f) % 3)
    px(ctx, x, C + 4 + goyang, 2, h, i % 2 === 0 ? '#cfeaff' : '#a8d4ee')
  }
}

// ---- Panah tulang: batang + mata panah + sirip ----
function gambarTulang(ctx: CanvasRenderingContext2D, f: number) {
  const b = tone('#e8e4d6')
  // Batang (arah terbang ke kanan)
  px(ctx, C - 8, C - 1, 13, 3, b.out)
  px(ctx, C - 8, C - 1, 12, 1, b.base)
  px(ctx, C - 7, C, 11, 1, b.light)
  // Mata panah runcing
  for (let i = 0; i < 5; i++) px(ctx, C + 4 + i, C - 3 + i * 0.5, 2, Math.max(1, 6 - i), b.base)
  px(ctx, C + 5, C - 1, 3, 2, '#ffffff')
  // Sirip belakang — ikut bergetar tiap frame
  const g = f % 2
  px(ctx, C - 9, C - 4 + g, 4, 3, b.dark)
  px(ctx, C - 9, C + 1 - g, 4, 3, b.dark)
}

// ---- Bisa ular: gumpalan hijau + tetesan ----
function gambarBisa(ctx: CanvasRenderingContext2D, f: number) {
  const h = tone('#4fb35a')
  const gepeng = f % 2
  ovalPx(ctx, C, C, 7 - gepeng, 6 + gepeng, h.out)
  ovalPx(ctx, C, C, 6 - gepeng, 5 + gepeng, h.base)
  ovalPx(ctx, C - 2, C - 2, 2, 2, '#c8ffb0')
  // Tetesan jatuh — posisinya beda tiap frame
  px(ctx, C - 5 + f, C + 5, 2, 3, h.base)
  px(ctx, C + 3 - f, C + 6, 2, 2, h.dark)
  // Gelembung racun
  ovalPx(ctx, C + 3, C + 1, 2, 2, h.dark)
}

// ---- Jaring: bola benang + jala radial ----
function gambarJaring(ctx: CanvasRenderingContext2D, f: number) {
  const putar = (f * Math.PI) / 8
  ovalPx(ctx, C, C, 8, 8, 'rgba(230,236,244,0.25)')
  ovalPx(ctx, C, C, 6, 6, '#e8ecf4')
  ovalPx(ctx, C, C, 4, 4, '#c8ccd8')
  ctx.fillStyle = '#ffffff'
  // Benang radial — ikut berputar biar kebaca menggulung
  for (let i = 0; i < 6; i++) {
    const a = putar + (i * Math.PI) / 3
    for (let r = 2; r < 9; r++) {
      ctx.fillRect(Math.round(C + Math.cos(a) * r), Math.round(C + Math.sin(a) * r), 1, 1)
    }
  }
  // Cincin luar
  for (let i = 0; i < 12; i++) {
    const a = putar + (i * Math.PI) / 6
    ctx.fillRect(Math.round(C + Math.cos(a) * 8), Math.round(C + Math.sin(a) * 8), 1, 1)
  }
}

// ---- Darah/jeroan kuyang: gumpalan merah + serat ----
function gambarDarah(ctx: CanvasRenderingContext2D, f: number) {
  const m = tone('#a83a48')
  const gepeng = f % 2
  ovalPx(ctx, C, C, 7 - gepeng, 6 + gepeng, m.out)
  ovalPx(ctx, C, C, 6 - gepeng, 5 + gepeng, m.base)
  ovalPx(ctx, C - 2, C - 2, 2, 2, '#ff8a9a')
  // Serat menjuntai — panjangnya beda tiap frame
  for (let i = 0; i < 3; i++) {
    const x = C - 4 + i * 4
    px(ctx, x, C + 4, 2, 3 + ((i + f) % 3), m.dark)
  }
  px(ctx, C + 4, C - 3, 2, 2, m.dark)
}

const GAMBAR: Record<TipeProyektil, (c: CanvasRenderingContext2D, f: number) => void> = {
  api: gambarApi,
  roh: gambarRoh,
  tulang: gambarTulang,
  bisa: gambarBisa,
  jaring: gambarJaring,
  darah: gambarDarah,
}

export const projKey = (tipe: TipeProyektil) => `proj_${tipe}`

export function generateProjectileTextures(scene: Phaser.Scene) {
  if (scene.textures.exists(projKey('api'))) return
  for (const tipe of Object.keys(GAMBAR) as TipeProyektil[]) {
    const key = projKey(tipe)
    const canvas = scene.textures.createCanvas(key, PROJ * 4, PROJ)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    for (let f = 0; f < 4; f++) {
      ctx.save()
      ctx.translate(f * PROJ, 0)
      GAMBAR[tipe](ctx, f)
      ctx.restore()
    }
    canvas.refresh()
    scene.textures.addSpriteSheet(key, canvas, { frameWidth: PROJ, frameHeight: PROJ })
  }
}

export { shade, INK, rrPx }
