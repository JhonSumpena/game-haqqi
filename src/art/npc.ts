import Phaser from 'phaser'
import { tone, shade, INK, ovalPx, ovalTopPx, rrPx, pxRect as px } from './palette'

// ===== NPC chibi 48x48 — Bang Ape (toko) & Mang DODO (ganti job) =====
// Proporsinya disamain sama hero: batok bulat gede, badan mungil, mata besar,
// siluet ditumpulin pakai ovalPx/rrPx. Versi sebelumnya masih pakai kotak
// lurus dengan kepala kecil — begitu hero jadi chibi, dua NPC ini kelihatan
// dari dunia yang beda.
//
// Tata letak sama persis dengan hero:
//   kepala cy=14, r 11x10 | badan y 24..36 | kaki/kain y 34..45

export const NPC_FRAME = 48

function bayangan(ctx: CanvasRenderingContext2D, ox: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.26)'
  ctx.beginPath()
  ctx.ellipse(ox + 24, 45, 10, 3.2, 0, 0, Math.PI * 2)
  ctx.fill()
}

// Bagian yang sama buat dua NPC: kain bawah, badan, tangan, kepala.
// Bedanya cuma warna + tutup kepala + wajah — itu yang bikin dua-duanya
// tetap kelihatan satu keluarga tapi beda orang.
function badanNpc(
  ctx: CanvasRenderingContext2D,
  ox: number,
  step: number,
  warna: { kulit: string; baju: string; kain: string; sandal: string }
) {
  const skin = tone(warna.kulit)
  const baju = tone(warna.baju)
  const kain = tone(warna.kain)
  const b = step === 1 ? 1 : 0
  const cx = ox + 24
  bayangan(ctx, ox)

  // Kain bawah (sarung) — melebar ke bawah, ga ada kaki kelihatan
  const kainY = 33 + b
  ctx.fillStyle = kain.out
  for (let y = 0; y < 11; y++) {
    const w = Math.round(8 + y * 0.45)
    ctx.fillRect(cx - w, kainY + y, w * 2, 1)
  }
  ctx.fillStyle = kain.base
  for (let y = 1; y < 10; y++) {
    const w = Math.round(7 + y * 0.45)
    ctx.fillRect(cx - w, kainY + y, w * 2, 1)
  }
  // Motif kotak sarung
  for (let i = 0; i < 4; i++) px(ctx, cx - 6 + i * 4, kainY + 1, 1, 9, kain.dark)
  px(ctx, cx - 8, kainY + 5, 16, 1, kain.dark)
  // Sandal
  rrPx(ctx, cx - 9, 43, 8, 4, 2, tone(warna.sandal).out)
  rrPx(ctx, cx + 1, 43, 8, 4, 2, tone(warna.sandal).out)

  // Leher
  px(ctx, cx - 3, 22 + b, 6, 4, skin.dark)

  // Badan mungil, bahu tumpul
  const by = 24 + b
  rrPx(ctx, cx - 9, by - 1, 18, 13, 5, baju.out)
  rrPx(ctx, cx - 8, by, 16, 11, 4, baju.base)
  px(ctx, cx - 5, by, 10, 1, baju.light)
  px(ctx, cx - 7, by + 9, 14, 2, baju.dark)

  // Tangan buntek nempel di bahu
  for (const arah of [-1, 1]) {
    const ax = arah < 0 ? cx - 13 : cx + 8
    rrPx(ctx, ax, by + 1, 5, 10, 2, skin.out)
    rrPx(ctx, ax + 1, by + 2, 3, 8, 1, skin.base)
    rrPx(ctx, ax, by + 1, 5, 4, 2, baju.out)
    rrPx(ctx, ax + 1, by + 2, 3, 3, 1, baju.base)
  }

  // Kepala bulat gede
  const hcy = 14 + b
  ovalPx(ctx, cx, hcy, 11, 10, INK)
  ovalPx(ctx, cx, hcy, 10, 9, skin.out)
  ovalPx(ctx, cx, hcy, 9, 8, skin.base)
  ovalPx(ctx, cx + 6, hcy + 2, 3, 4, shade(warna.kulit, -0.16))
  ovalPx(ctx, cx - 4, hcy - 2, 4, 3, skin.light)

  return { cx, hcy, by, b, skin, baju }
}

// Mata besar ala chibi — sama rumusnya dengan hero
function mata(ctx: CanvasRenderingContext2D, cx: number, eyeY: number, menyipit: boolean) {
  for (const dx of [-5, 5]) {
    if (menyipit) {
      // Kakek: mata menyipit ramah — garis melengkung TIPIS. Versi tebal
      // kebaca kayak kacamata hitam, bukan mata yang lagi senyum.
      px(ctx, cx + dx - 2, eyeY, 4, 1, '#3a3028')
      px(ctx, cx + dx - 3, eyeY - 1, 2, 1, '#3a3028')
      px(ctx, cx + dx + 1, eyeY - 1, 2, 1, '#3a3028')
    } else {
      ovalPx(ctx, cx + dx, eyeY, 3, 4, INK)
      ovalPx(ctx, cx + dx, eyeY, 2, 3, '#ffffff')
      ovalPx(ctx, cx + dx, eyeY + 1, 2, 2, '#33304a')
      px(ctx, cx + dx - 2, eyeY - 2, 2, 2, '#ffffff')
    }
  }
}

// Bang Ape — kakek pedagang: peci hitam, baju koko, jenggot putih, tongkat
function drawKakek(ctx: CanvasRenderingContext2D, ox: number, step: number) {
  const { cx, hcy, by } = badanNpc(ctx, ox, step, {
    kulit: '#a0714f',
    baju: '#f0ece0',
    kain: '#5a3a2a',
    sandal: '#3a2a1a',
  })
  const koko = tone('#f0ece0')

  // Belahan + kancing baju koko
  px(ctx, cx, by + 1, 1, 9, koko.dark)
  for (const y of [2, 5, 8]) px(ctx, cx + 1, by + y, 2, 2, '#b8b0a0')

  // Tongkat kayu
  px(ctx, cx + 14, hcy - 4, 3, 30, '#5a3a1e')
  px(ctx, cx + 14, hcy - 4, 1, 30, '#8b6a4b')
  ovalPx(ctx, cx + 15, hcy - 5, 4, 3, '#6b4a2b')

  // Peci hitam — kubah rendah nempel di batok
  ovalTopPx(ctx, cx, hcy - 4, 10, 8, -2, '#16161c')
  px(ctx, cx - 10, hcy - 5, 20, 3, '#16161c')
  px(ctx, cx - 8, hcy - 5, 6, 1, '#3a3a48')

  const eyeY = hcy + 1
  mata(ctx, cx, eyeY, true)
  // Alis putih tebal
  px(ctx, cx - 8, eyeY - 4, 6, 2, '#d8d8d8')
  px(ctx, cx + 2, eyeY - 4, 6, 2, '#d8d8d8')
  // Senyum dulu, baru jenggot di BAWAHNYA — kalau jenggotnya naik sampai
  // mulut, mukanya ketutup dan cuma kelihatan kayak celemek putih
  px(ctx, cx - 2, eyeY + 3, 4, 1, '#7a5a3a')
  px(ctx, cx - 3, eyeY + 2, 1, 1, '#7a5a3a')
  px(ctx, cx + 2, eyeY + 2, 1, 1, '#7a5a3a')
  // Kumis tipis
  px(ctx, cx - 4, eyeY + 1, 8, 1, '#dcdcdc')
  // Jenggot: mulai di bawah dagu, meruncing
  const jy = eyeY + 5
  ctx.fillStyle = '#dcdcdc'
  for (let y = 0; y < 7; y++) {
    const w = Math.round(6 - y * 0.75)
    if (w > 0) ctx.fillRect(cx - w, jy + y, w * 2, 1)
  }
  px(ctx, cx - 4, jy, 8, 1, '#f0f0f0')
}

// Mang DODO — tukang ganti job: blangkon, surjan hijau, kumis tebal
function drawDodo(ctx: CanvasRenderingContext2D, ox: number, step: number) {
  const { cx, hcy, by } = badanNpc(ctx, ox, step, {
    kulit: '#8a6a4a',
    baju: '#2e8b57',
    kain: '#4a3020',
    sandal: '#2a1a10',
  })
  const baju = tone('#2e8b57')

  // Garis lurik khas surjan
  for (let i = 0; i < 4; i++) px(ctx, cx - 6 + i * 4, by + 1, 1, 9, baju.dark)
  px(ctx, cx - 1, by, 2, 11, '#1e5c3a')

  // Blangkon — ikat kepala Jawa, ada mondolan (tonjolan) di belakang.
  // Ikatnya berhenti jauh di atas mata; versi sebelumnya turun sampai
  // kelopak dan mukanya ketutup jadi gumpalan hitam.
  ovalTopPx(ctx, cx, hcy - 4, 11, 9, -3, '#1a1a22')
  px(ctx, cx - 10, hcy - 7, 20, 4, '#1a1a22')
  ovalPx(ctx, cx + 9, hcy - 8, 4, 3, '#101018')
  for (let i = 0; i < 3; i++) px(ctx, cx - 6 + i * 5, hcy - 6, 3, 1, '#6b5a3a')

  const eyeY = hcy + 1
  mata(ctx, cx, eyeY, false)
  // Kumis melengkung — dipendekin, versi tebal nutup separuh muka
  px(ctx, cx - 4, eyeY + 4, 8, 2, '#3a2c1e')
  px(ctx, cx - 6, eyeY + 3, 2, 2, '#3a2c1e')
  px(ctx, cx + 4, eyeY + 3, 2, 2, '#3a2c1e')
  // Senyum di bawah kumis
  px(ctx, cx - 2, eyeY + 7, 4, 1, '#5a3a2a')
}

export function generateNpcTexturesHD(scene: Phaser.Scene) {
  const buat = (key: string, fn: (c: CanvasRenderingContext2D, ox: number, s: number) => void) => {
    if (scene.textures.exists(key)) return
    const canvas = scene.textures.createCanvas(key, NPC_FRAME * 2, NPC_FRAME)
    if (!canvas) return
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    fn(ctx, 0, 0)
    fn(ctx, NPC_FRAME, 1)
    canvas.refresh()
    scene.textures.addSpriteSheet(key, canvas, { frameWidth: NPC_FRAME, frameHeight: NPC_FRAME })
  }
  buat('npc_kakek', drawKakek)
  buat('npc_dodo', drawDodo)
}
