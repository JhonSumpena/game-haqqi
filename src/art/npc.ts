import Phaser from 'phaser'
import { tone } from './palette'

// ===== NPC HD 48x48 — Bang Ape (toko) & Mang DODO (ganti job) =====
// Dua-duanya 2 frame idle bob, seukuran hero biar ga kelihatan beda dunia.

export const NPC_FRAME = 48

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}

function shadow(ctx: CanvasRenderingContext2D, ox: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.ellipse(ox + 24, 45, 11, 3.5, 0, 0, Math.PI * 2)
  ctx.fill()
}

// Bang Ape — kakek pedagang: peci hitam, baju koko, sarung, tongkat, jenggot putih
function drawKakek(ctx: CanvasRenderingContext2D, ox: number, step: number) {
  const skin = tone('#a0714f')
  const koko = tone('#f0ece0')
  const sarung = tone('#5a3a2a')
  const b = step === 1 ? 1 : 0
  shadow(ctx, ox)

  // Sarung (kain panjang, ga ada kaki kelihatan)
  px(ctx, ox + 14, 32, 20, 13, sarung.out)
  px(ctx, ox + 15, 33, 18, 11, sarung.base)
  px(ctx, ox + 15, 33, 6, 11, sarung.light)
  // Motif kotak sarung
  for (let i = 0; i < 4; i++) px(ctx, ox + 16 + i * 5, 33, 1, 11, sarung.dark)
  px(ctx, ox + 15, 38, 18, 1, sarung.dark)
  // Sandal
  px(ctx, ox + 15, 44, 7, 3, '#3a2a1a')
  px(ctx, ox + 26, 44, 7, 3, '#3a2a1a')

  // Baju koko
  px(ctx, ox + 13, 19 + b, 22, 15, koko.out)
  px(ctx, ox + 14, 20 + b, 20, 13, koko.base)
  px(ctx, ox + 14, 20 + b, 20, 2, koko.light)
  px(ctx, ox + 14, 31 + b, 20, 2, koko.dark)
  // Belahan + kancing
  px(ctx, ox + 23, 21 + b, 1, 11, koko.dark)
  for (const y of [23, 27, 30]) px(ctx, ox + 24, y + b, 2, 2, '#b8b0a0')
  // Saku
  px(ctx, ox + 16, 27 + b, 4, 4, koko.dark)

  // Tangan
  px(ctx, ox + 9, 22 + b, 5, 11, skin.out)
  px(ctx, ox + 10, 23 + b, 3, 9, skin.base)
  px(ctx, ox + 34, 22 + b, 5, 11, skin.out)
  px(ctx, ox + 35, 23 + b, 3, 9, skin.base)

  // Tongkat kayu di tangan kanan
  px(ctx, ox + 39, 10 + b, 3, 32, '#6b4a2b')
  px(ctx, ox + 39, 10 + b, 1, 32, '#8b6a4b')
  px(ctx, ox + 38, 8 + b, 5, 4, '#5a3a1e')

  // Leher + kepala
  px(ctx, ox + 21, 17 + b, 6, 3, skin.dark)
  px(ctx, ox + 15, 5 + b, 18, 14, skin.out)
  px(ctx, ox + 16, 6 + b, 16, 12, skin.base)
  px(ctx, ox + 28, 8 + b, 4, 9, skin.dark)
  px(ctx, ox + 17, 7 + b, 5, 4, skin.light)

  // Peci hitam
  px(ctx, ox + 14, 1 + b, 20, 6, '#16161c')
  px(ctx, ox + 16, -1 + b, 16, 3, '#16161c')
  px(ctx, ox + 16, 1 + b, 7, 1, '#33333f')

  // Alis & jenggot putih
  px(ctx, ox + 17, 9 + b, 5, 1, '#d8d8d8')
  px(ctx, ox + 26, 9 + b, 5, 1, '#d8d8d8')
  px(ctx, ox + 16, 15 + b, 16, 4, '#e8e8e8')
  px(ctx, ox + 19, 19 + b, 10, 3, '#e8e8e8')
  px(ctx, ox + 21, 22 + b, 6, 2, '#dcdcdc')

  // Mata (ramah, agak menyipit)
  px(ctx, ox + 18, 11 + b, 4, 2, '#2b2b2b')
  px(ctx, ox + 26, 11 + b, 4, 2, '#2b2b2b')
  px(ctx, ox + 19, 11 + b, 1, 1, '#ffffff')
}

// Mang DODO — tukang ganti job: blangkon, baju hijau, kumis tebal
function drawDodo(ctx: CanvasRenderingContext2D, ox: number, step: number) {
  const skin = tone('#8a6a4a')
  const baju = tone('#2e8b57')
  const sarung = tone('#4a3020')
  const b = step === 1 ? 1 : 0
  shadow(ctx, ox)

  // Sarung
  px(ctx, ox + 14, 32, 20, 13, sarung.out)
  px(ctx, ox + 15, 33, 18, 11, sarung.base)
  px(ctx, ox + 15, 33, 6, 11, sarung.light)
  for (let i = 0; i < 4; i++) px(ctx, ox + 16 + i * 5, 33, 1, 11, sarung.dark)
  px(ctx, ox + 15, 44, 7, 3, '#2a1a10')
  px(ctx, ox + 26, 44, 7, 3, '#2a1a10')

  // Baju hijau (surjan)
  px(ctx, ox + 13, 19 + b, 22, 15, baju.out)
  px(ctx, ox + 14, 20 + b, 20, 13, baju.base)
  px(ctx, ox + 14, 20 + b, 20, 2, baju.light)
  px(ctx, ox + 14, 31 + b, 20, 2, baju.dark)
  // Garis lurik khas surjan
  for (let i = 0; i < 5; i++) px(ctx, ox + 16 + i * 4, 21 + b, 1, 11, baju.dark)
  px(ctx, ox + 23, 20 + b, 2, 13, '#1e5c3a')

  // Tangan
  px(ctx, ox + 9, 22 + b, 5, 11, skin.out)
  px(ctx, ox + 10, 23 + b, 3, 9, skin.base)
  px(ctx, ox + 34, 22 + b, 5, 11, skin.out)
  px(ctx, ox + 35, 23 + b, 3, 9, skin.base)

  // Leher + kepala
  px(ctx, ox + 21, 17 + b, 6, 3, skin.dark)
  px(ctx, ox + 15, 5 + b, 18, 14, skin.out)
  px(ctx, ox + 16, 6 + b, 16, 12, skin.base)
  px(ctx, ox + 28, 8 + b, 4, 9, skin.dark)
  px(ctx, ox + 17, 7 + b, 5, 4, skin.light)

  // Blangkon (ikat kepala Jawa) — ada tonjolan mondolan di belakang
  px(ctx, ox + 14, 1 + b, 20, 7, '#1a1a22')
  px(ctx, ox + 13, 4 + b, 3, 4, '#1a1a22')
  px(ctx, ox + 32, 4 + b, 3, 4, '#1a1a22')
  px(ctx, ox + 31, 0 + b, 6, 5, '#101018')
  // Motif batik blangkon
  px(ctx, ox + 16, 3 + b, 3, 1, '#6b5a3a')
  px(ctx, ox + 22, 3 + b, 3, 1, '#6b5a3a')
  px(ctx, ox + 28, 3 + b, 2, 1, '#6b5a3a')

  // Mata + kumis tebal
  px(ctx, ox + 18, 11 + b, 4, 3, '#2b2b2b')
  px(ctx, ox + 26, 11 + b, 4, 3, '#2b2b2b')
  px(ctx, ox + 19, 11 + b, 1, 1, '#ffffff')
  px(ctx, ox + 27, 11 + b, 1, 1, '#ffffff')
  px(ctx, ox + 17, 15 + b, 14, 3, '#241c14')
  px(ctx, ox + 16, 16 + b, 3, 2, '#241c14')
  px(ctx, ox + 29, 16 + b, 3, 2, '#241c14')
  // Senyum di bawah kumis
  px(ctx, ox + 21, 19 + b, 6, 1, '#5a3a2a')
}

export function generateNpcTexturesHD(scene: Phaser.Scene) {
  const defs: [string, (c: CanvasRenderingContext2D, o: number, s: number) => void][] = [
    ['npc_kakek', drawKakek],
    ['npc_dodo', drawDodo],
  ]
  for (const [key, fn] of defs) {
    if (scene.textures.exists(key)) continue
    const canvas = scene.textures.createCanvas(key, NPC_FRAME * 2, NPC_FRAME)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    fn(ctx, 0, 0)
    fn(ctx, NPC_FRAME, 1)
    canvas.refresh()
    scene.textures.addSpriteSheet(key, canvas, { frameWidth: NPC_FRAME, frameHeight: NPC_FRAME })
  }
}
