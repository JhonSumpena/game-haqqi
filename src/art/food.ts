import Phaser from 'phaser'
import { tone, rrPx, ovalPx, ovalTopPx } from './palette'

// ===== Jajanan jalanan Jakarta, HD 32x32 (dulu 16x16 bulet-bulet doang) =====
// Tiap makanan sekarang punya bentuk wadah sendiri (piring, mangkok, gelas,
// pincuk daun, tusuk sate), jadi bisa dibedain sekilas tanpa baca nama.

export const FOOD_SIZE = 32
export const CHEST_SIZE = 32
export const COIN_SIZE = 20

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}

function ellipse(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, c: string) {
  ctx.fillStyle = c
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

// Mangkok keramik — dipakai bakso/soto/sop/rujak
function bowl(ctx: CanvasRenderingContext2D, hex: string, kuah: string) {
  const t = tone(hex)
  // Kuah di dalam
  ellipse(ctx, 16, 17, 11, 5, tone(kuah).dark)
  ellipse(ctx, 16, 16, 10, 4, kuah)
  // Badan mangkok
  ctx.fillStyle = t.out
  ctx.beginPath()
  ctx.moveTo(4, 16)
  ctx.lineTo(28, 16)
  ctx.lineTo(24, 27)
  ctx.lineTo(8, 27)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = t.base
  ctx.beginPath()
  ctx.moveTo(6, 18)
  ctx.lineTo(26, 18)
  ctx.lineTo(23, 26)
  ctx.lineTo(9, 26)
  ctx.closePath()
  ctx.fill()
  px(ctx, 7, 19, 4, 5, t.light)
  // Kaki mangkok
  px(ctx, 12, 27, 8, 2, t.out)
  // Uap
  px(ctx, 11, 6, 2, 4, 'rgba(255,255,255,0.45)')
  px(ctx, 19, 4, 2, 5, 'rgba(255,255,255,0.35)')
}

const FOOD_ART: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  // Cimol — bola-bola goreng di kantong kertas
  cimol: (ctx) => {
    const bag = tone('#e8dcc0')
    rrPx(ctx, 8, 14, 16, 15, 3, bag.out)
    rrPx(ctx, 9, 15, 14, 13, 2, bag.base)
    px(ctx, 10, 16, 4, 11, bag.light)
    // Garis kantong
    px(ctx, 15, 16, 1, 12, bag.dark)
    const b = tone('#e8a13c')
    for (const [x, y] of [[11, 9], [17, 7], [21, 11], [14, 5], [19, 14]] as const) {
      ellipse(ctx, x + 2, y + 2, 4, 4, b.out)
      ellipse(ctx, x + 2, y + 2, 3, 3, b.base)
      px(ctx, x + 1, y + 1, 2, 2, b.light)
    }
    // Tusuk
    px(ctx, 22, 3, 2, 12, '#8b5a2b')
  },
  // Es teler — gelas plastik + sedotan + isi warna-warni
  esteler: (ctx) => {
    const g = tone('#cfe4f0')
    // Gelas
    ctx.fillStyle = g.out
    ctx.beginPath()
    ctx.moveTo(8, 8)
    ctx.lineTo(24, 8)
    ctx.lineTo(21, 29)
    ctx.lineTo(11, 29)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#f6efe0'
    ctx.beginPath()
    ctx.moveTo(10, 10)
    ctx.lineTo(22, 10)
    ctx.lineTo(19, 27)
    ctx.lineTo(13, 27)
    ctx.closePath()
    ctx.fill()
    // Isi: kelapa, nangka, alpukat
    px(ctx, 12, 14, 4, 3, '#ffffff')
    px(ctx, 17, 16, 4, 3, '#f2c14e')
    px(ctx, 13, 20, 5, 3, '#8fbf6f')
    px(ctx, 17, 23, 3, 3, '#ffffff')
    // Es serut atas
    px(ctx, 11, 10, 10, 3, '#ffffff')
    // Sedotan merah
    px(ctx, 18, 2, 3, 10, '#e63946')
    px(ctx, 18, 2, 1, 10, '#ff7a85')
    // Kilau gelas
    px(ctx, 11, 12, 1, 12, 'rgba(255,255,255,0.7)')
  },
  // Nasi uduk — pincuk daun pisang + telur + kerupuk
  nasuduk: (ctx) => {
    const d = tone('#2d6a4f')
    // Daun kerucut
    ctx.fillStyle = d.out
    ctx.beginPath()
    ctx.moveTo(16, 3)
    ctx.lineTo(29, 26)
    ctx.lineTo(3, 26)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = d.base
    ctx.beginPath()
    ctx.moveTo(16, 6)
    ctx.lineTo(26, 24)
    ctx.lineTo(6, 24)
    ctx.closePath()
    ctx.fill()
    px(ctx, 15, 8, 2, 15, d.dark)
    // Nasi
    ellipse(ctx, 16, 19, 7, 4, '#f7f3e8')
    ellipse(ctx, 16, 18, 6, 3, '#ffffff')
    // Telur balado
    ellipse(ctx, 12, 17, 3, 2.5, '#e07a5f')
    // Kerupuk
    px(ctx, 19, 14, 5, 4, '#f2d0a4')
    px(ctx, 20, 15, 3, 2, '#ffe8c8')
  },
  // Sate — 2 tusuk daging + bumbu kacang
  sate: (ctx) => {
    const m = tone('#8a4a2a')
    for (const ox of [0, 7] as const) {
      px(ctx, 6 + ox, 4, 2, 24, '#a0783c')
      px(ctx, 6 + ox, 4, 1, 24, '#c9a05c')
      for (let i = 0; i < 3; i++) {
        const y = 8 + i * 6
        px(ctx, 3 + ox, y, 8, 6, m.out)
        px(ctx, 4 + ox, y + 1, 6, 4, m.base)
        px(ctx, 4 + ox, y + 1, 3, 2, m.light)
        // Bekas bakaran
        px(ctx, 5 + ox, y + 4, 4, 1, '#3a1e10')
      }
    }
    // Cipratan bumbu kacang
    px(ctx, 20, 22, 8, 5, '#a05a2c')
    px(ctx, 21, 23, 6, 3, '#c07a3c')
  },
  // Bakso — mangkok kuah + bola bakso + mie
  bakso: (ctx) => {
    bowl(ctx, '#e8e4dc', '#e8b96a')
    const b = tone('#d8c4a8')
    for (const [x, y] of [[11, 13], [16, 12], [21, 14]] as const) {
      ellipse(ctx, x, y, 3.5, 3.5, b.out)
      ellipse(ctx, x, y, 2.8, 2.8, b.base)
      px(ctx, x - 2, y - 2, 2, 2, b.light)
    }
    // Mie kuning
    px(ctx, 9, 17, 14, 1, '#f2d24e')
    px(ctx, 11, 19, 11, 1, '#e8c43e')
    // Daun bawang
    px(ctx, 13, 15, 2, 1, '#3f8f4f')
    px(ctx, 19, 17, 2, 1, '#3f8f4f')
  },
  // Pecel lele — piring + lele goreng + sambal + lalapan
  pecel: (ctx) => {
    const p = tone('#ece6da')
    ellipse(ctx, 16, 20, 13, 7, p.out)
    ellipse(ctx, 16, 20, 12, 6, p.base)
    px(ctx, 7, 18, 5, 2, p.light)
    // Lele goreng
    const l = tone('#6b4423')
    ctx.fillStyle = l.out
    ctx.beginPath()
    ctx.ellipse(15, 17, 9, 4, -0.15, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = l.base
    ctx.beginPath()
    ctx.ellipse(15, 17, 8, 3, -0.15, 0, Math.PI * 2)
    ctx.fill()
    px(ctx, 9, 15, 4, 2, l.light)
    // Ekor
    px(ctx, 23, 14, 4, 5, l.out)
    px(ctx, 24, 15, 2, 3, l.base)
    // Mata lele
    px(ctx, 9, 16, 2, 2, '#1a1a1a')
    // Sambal
    ellipse(ctx, 22, 22, 4, 2.5, '#c0261f')
    ellipse(ctx, 22, 21, 3, 1.8, '#e63946')
    // Lalapan (timun + kemangi)
    px(ctx, 7, 22, 5, 3, '#7fbf5f')
    px(ctx, 8, 22, 3, 1, '#a8e08a')
  },
  // Soto Betawi — mangkok kuah santan putih + daging + emping
  sotobetawi: (ctx) => {
    bowl(ctx, '#f0ece4', '#f4ecd8')
    const d = tone('#b5714a')
    for (const [x, y] of [[12, 13], [19, 14], [15, 16]] as const) {
      px(ctx, x - 3, y - 2, 6, 5, d.out)
      px(ctx, x - 2, y - 1, 4, 3, d.base)
    }
    // Tomat
    px(ctx, 21, 11, 4, 4, '#d93a3a')
    // Emping nyender
    px(ctx, 23, 15, 5, 5, '#e8d8b0')
    px(ctx, 24, 16, 3, 3, '#f4e8c8')
    // Bawang goreng
    px(ctx, 11, 11, 2, 1, '#c98a3c')
    px(ctx, 17, 11, 2, 1, '#c98a3c')
  },
  // Sop buntut — mangkok + tulang buntut menonjol
  sopbuntut: (ctx) => {
    bowl(ctx, '#e4ddd0', '#c98f52')
    // Potongan buntut dengan tulang di tengah
    const m = tone('#8a4a2a')
    for (const [x, y] of [[12, 12], [20, 13]] as const) {
      ellipse(ctx, x, y, 5, 4, m.out)
      ellipse(ctx, x, y, 4, 3, m.base)
      ellipse(ctx, x, y, 1.8, 1.5, '#f0e8d8') // tulang
    }
    // Wortel & kentang
    px(ctx, 15, 17, 4, 3, '#e08a3c')
    px(ctx, 21, 17, 3, 3, '#e8d8a0')
    // Daun seledri
    px(ctx, 10, 15, 2, 1, '#3f8f4f')
  },
  // Rujak — piring buah campur + saus gula merah
  rujak: (ctx) => {
    const p = tone('#e0d8c8')
    ellipse(ctx, 16, 21, 13, 7, p.out)
    ellipse(ctx, 16, 21, 12, 6, p.base)
    // Potongan buah warna-warni
    px(ctx, 8, 15, 6, 5, '#8fbf4f')   // mangga muda
    px(ctx, 9, 16, 4, 2, '#b8e07a')
    px(ctx, 15, 13, 6, 5, '#f2c14e')  // nanas
    px(ctx, 16, 14, 4, 2, '#ffe08a')
    px(ctx, 21, 16, 5, 5, '#e8607a')  // jambu air
    px(ctx, 22, 17, 3, 2, '#ff96a8')
    px(ctx, 12, 19, 5, 4, '#f0e8d8')  // bengkuang
    // Saus gula merah
    ellipse(ctx, 17, 24, 7, 2.5, '#6b3a1a')
    px(ctx, 12, 23, 4, 1, '#8a4a22')
  },
}

export function generateFoodTextures(scene: Phaser.Scene, ids: string[]) {
  for (const id of ids) {
    const key = `item_${id}`
    if (scene.textures.exists(key)) continue
    const draw = FOOD_ART[id]
    if (!draw) continue
    const canvas = scene.textures.createCanvas(key, FOOD_SIZE, FOOD_SIZE)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    draw(ctx)
    canvas.refresh()
    scene.textures.addSpriteSheet(key, canvas, { frameWidth: FOOD_SIZE, frameHeight: FOOD_SIZE })
  }
}

// ---- Peti harta karun 32x32: kayu bersabuk besi, gembok emas ----
export function generateChestTextureHD(scene: Phaser.Scene) {
  if (scene.textures.exists('chest')) return
  const canvas = scene.textures.createCanvas('chest', CHEST_SIZE, CHEST_SIZE)
  if (!canvas) return
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  const w = tone('#7a4a22')
  const iron = tone('#6b7280')
  const gold = tone('#d4af37')
  // Bayangan
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.ellipse(16, 28, 12, 3, 0, 0, Math.PI * 2)
  ctx.fill()
  // Badan peti — sudut ditumpulin
  rrPx(ctx, 3, 15, 26, 13, 3, w.out)
  rrPx(ctx, 4, 16, 24, 11, 2, w.base)
  rrPx(ctx, 6, 16, 20, 2, 1, w.light)
  rrPx(ctx, 5, 25, 22, 2, 1, w.dark)
  // Papan vertikal
  for (const x of [10, 16, 22]) px(ctx, x, 17, 1, 9, w.dark)
  // Tutup: kubah beneran, bukan balok kedua
  ovalTopPx(ctx, 16, 16, 13, 10, 0, w.out)
  ovalTopPx(ctx, 16, 16, 12, 9, -1, w.base)
  ovalTopPx(ctx, 12, 14, 6, 5, -3, w.light)
  rrPx(ctx, 2, 12, 28, 3, 1, iron.out)
  px(ctx, 4, 13, 24, 1, iron.base)
  // Sabuk besi kiri-kanan
  px(ctx, 7, 8, 3, 19, iron.out)
  px(ctx, 8, 9, 1, 17, iron.base)
  px(ctx, 22, 8, 3, 19, iron.out)
  px(ctx, 23, 9, 1, 17, iron.base)
  // Gembok emas bulat
  rrPx(ctx, 13, 15, 6, 8, 2, gold.out)
  rrPx(ctx, 14, 16, 4, 6, 2, gold.base)
  px(ctx, 14, 16, 2, 2, gold.light)
  ovalPx(ctx, 16, 19, 2, 2, '#5a3a12')
  px(ctx, 15, 20, 2, 3, '#5a3a12')
  // Engsel
  px(ctx, 4, 10, 2, 2, iron.light)
  px(ctx, 26, 10, 2, 2, iron.light)
  canvas.refresh()
}

// ---- Koin 20x20 dengan kilau ----
export function generateCoinTextureHD(scene: Phaser.Scene) {
  if (scene.textures.exists('coin')) return
  const canvas = scene.textures.createCanvas('coin', COIN_SIZE, COIN_SIZE)
  if (!canvas) return
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  const g = tone('#d4af37')
  ellipse(ctx, 10, 10, 9, 9, g.out)
  ellipse(ctx, 10, 10, 7.5, 7.5, g.base)
  ellipse(ctx, 10, 10, 5.5, 5.5, g.light)
  ellipse(ctx, 10, 10, 4.5, 4.5, g.base)
  // Simbol Rp digambar per-pixel. Dulu pakai ctx.fillText — hasilnya
  // anti-alias/blur dan satu-satunya bagian sprite yang ga kelihatan pixel art.
  ctx.fillStyle = g.out
  ctx.fillRect(7, 6, 2, 9)   // batang R
  ctx.fillRect(9, 6, 3, 2)   // atas
  ctx.fillRect(11, 7, 2, 3)  // sisi kanan
  ctx.fillRect(9, 10, 3, 2)  // tengah
  ctx.fillRect(11, 12, 2, 3) // kaki R
  ctx.fillRect(6, 12, 5, 2)  // coretan Rp
  // Kilau
  px(ctx, 5, 4, 3, 2, '#fff6c8')
  px(ctx, 4, 6, 2, 2, '#fff6c8')
  canvas.refresh()
  scene.textures.addSpriteSheet('coin', canvas, { frameWidth: COIN_SIZE, frameHeight: COIN_SIZE })
}
