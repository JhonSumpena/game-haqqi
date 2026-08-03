import Phaser from 'phaser'
import { tone, shade } from './palette'

// ===== Musuh HD — 48x48 native (dulu 24x24 / 32x32 di-scale) =====
// Semua digambar di frame yang sama; besar-kecilnya diatur dari seberapa penuh
// dia ngisi frame, bukan dari setScale. Jadi scale di GameScene seragam
// (DISPLAY_TILE/48) dan Brute/Buto Ijo tetep kelihatan lebih gede dari Tuyul.

export const EFRAME = 48
const GROUND = 45

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

function shadow(ctx: CanvasRenderingContext2D, ox: number, rx: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.ellipse(ox + 24, GROUND, rx, rx * 0.32, 0, 0, Math.PI * 2)
  ctx.fill()
}

// Kaki dua batang dengan langkah bergantian
function legs(
  ctx: CanvasRenderingContext2D,
  ox: number,
  top: number,
  hgt: number,
  step: number,
  hex: string,
  spread = 6
) {
  const t = tone(hex)
  const a = step % 2 === 0 ? 2 : 0
  const b = step % 2 === 0 ? 0 : 2
  px(ctx, ox + 24 - spread - 3, top + a, 7, hgt - a, t.out)
  px(ctx, ox + 24 - spread - 2, top + a, 5, hgt - a - 1, t.base)
  px(ctx, ox + 24 + spread - 4, top + b, 7, hgt - b, t.out)
  px(ctx, ox + 24 + spread - 3, top + b, 5, hgt - b - 1, t.base)
}

// Lengan menjulur ke depan (khas zombie)
function reachingArms(ctx: CanvasRenderingContext2D, ox: number, y: number, hex: string, sway: number) {
  const t = tone(hex)
  px(ctx, ox + 8, y + sway, 8, 5, t.out)
  px(ctx, ox + 9, y + 1 + sway, 6, 3, t.base)
  px(ctx, ox + 32, y - sway, 8, 5, t.out)
  px(ctx, ox + 33, y + 1 - sway, 6, 3, t.base)
}

// Mata menyala — dipakai hampir semua musuh
function glowEyes(ctx: CanvasRenderingContext2D, ox: number, y: number, color: string, gap = 8, sz = 3) {
  const cx = ox + 24
  px(ctx, cx - gap - sz + 1, y, sz, sz, color)
  px(ctx, cx + gap - 1, y, sz, sz, color)
  px(ctx, cx - gap - sz + 1, y, 1, 1, '#ffffff')
  px(ctx, cx + gap - 1, y, 1, 1, '#ffffff')
}

// ---- Zombie biasa: kulit hijau, baju sobek, mulut menganga ----
function drawZombieHD(ctx: CanvasRenderingContext2D, ox: number, step: number) {
  const skin = tone('#7fae7f')
  const cloth = tone('#43563f')
  const lean = step % 2 === 0 ? 0 : 1
  shadow(ctx, ox, 11)
  legs(ctx, ox, 33, 12, step, '#3d4a38')
  // Badan
  px(ctx, ox + 13, 19 + lean, 22, 15, cloth.out)
  px(ctx, ox + 14, 20 + lean, 20, 13, cloth.base)
  px(ctx, ox + 14, 20 + lean, 20, 2, cloth.light)
  // Sobekan baju
  px(ctx, ox + 18, 27 + lean, 4, 6, cloth.dark)
  px(ctx, ox + 27, 24 + lean, 3, 5, skin.dark)
  reachingArms(ctx, ox, 22 + lean, '#7fae7f', step % 2 === 0 ? 1 : -1)
  // Kepala
  px(ctx, ox + 15, 6 + lean, 18, 14, skin.out)
  px(ctx, ox + 16, 7 + lean, 16, 12, skin.base)
  px(ctx, ox + 28, 9 + lean, 4, 9, skin.dark)
  px(ctx, ox + 17, 8 + lean, 5, 4, skin.light)
  // Rambut acak-acakan
  px(ctx, ox + 15, 4 + lean, 18, 4, '#2f3a2c')
  px(ctx, ox + 17, 2 + lean, 3, 3, '#2f3a2c')
  px(ctx, ox + 26, 2 + lean, 3, 3, '#2f3a2c')
  glowEyes(ctx, ox, 11 + lean, '#ffe45e')
  // Mulut menganga + gigi
  px(ctx, ox + 20, 16 + lean, 9, 3, '#2a1414')
  px(ctx, ox + 21, 16 + lean, 2, 2, '#e8e0d0')
  px(ctx, ox + 25, 16 + lean, 2, 2, '#e8e0d0')
  // Luka jahitan
  px(ctx, ox + 18, 12 + lean, 4, 1, '#5f8a5f')
}

// ---- Runner: kurus, condong ke depan, rambut gondrong ----
function drawRunnerHD(ctx: CanvasRenderingContext2D, ox: number, step: number) {
  const skin = tone('#9cc794')
  const cloth = tone('#5a4a3a')
  const dash = step % 2 === 0 ? 2 : -1
  shadow(ctx, ox, 9)
  legs(ctx, ox, 32, 13, step, '#3a3226', 8)
  px(ctx, ox + 15, 20, 19, 13, cloth.out)
  px(ctx, ox + 16, 21, 17, 11, cloth.base)
  px(ctx, ox + 16, 21, 17, 2, cloth.light)
  // Lengan mengayun ke belakang (lari)
  px(ctx, ox + 7 + dash, 22, 9, 4, skin.out)
  px(ctx, ox + 8 + dash, 23, 7, 2, skin.base)
  px(ctx, ox + 33 - dash, 24, 9, 4, skin.out)
  px(ctx, ox + 34 - dash, 25, 7, 2, skin.base)
  // Kepala condong
  px(ctx, ox + 16, 7, 17, 13, skin.out)
  px(ctx, ox + 17, 8, 15, 11, skin.base)
  px(ctx, ox + 28, 10, 4, 8, skin.dark)
  // Rambut gondrong nutup sisi
  px(ctx, ox + 15, 4, 19, 6, '#241c14')
  px(ctx, ox + 15, 8, 4, 10, '#241c14')
  px(ctx, ox + 30, 8, 4, 9, '#241c14')
  glowEyes(ctx, ox, 12, '#ff6b4a', 7, 3)
  px(ctx, ox + 21, 17, 7, 2, '#2a1414')
}

// ---- Brute: bahu lebar, badan penuh frame, perban ----
function drawBruteHD(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = tone('#86a686')
  const cloth = tone('#4a4a3a')
  const b = step ? 1 : 0
  shadow(ctx, ox, 15)
  legs(ctx, ox, 33, 12, step ? 1 : 0, '#39392c', 9)
  // Torso gede
  px(ctx, ox + 7, 16 + b, 34, 19, cloth.out)
  px(ctx, ox + 8, 17 + b, 32, 17, cloth.base)
  px(ctx, ox + 8, 17 + b, 32, 3, cloth.light)
  // Perban dada
  px(ctx, ox + 10, 24 + b, 28, 3, '#cfc7b0')
  px(ctx, ox + 10, 29 + b, 28, 2, '#b8b09a')
  // Lengan tebal
  px(ctx, ox + 1, 19 + b, 9, 15, skin.out)
  px(ctx, ox + 2, 20 + b, 7, 13, skin.base)
  px(ctx, ox + 38, 19 + b, 9, 15, skin.out)
  px(ctx, ox + 39, 20 + b, 7, 13, skin.base)
  // Kepala kecil di badan gede
  px(ctx, ox + 17, 4 + b, 15, 13, skin.out)
  px(ctx, ox + 18, 5 + b, 13, 11, skin.base)
  px(ctx, ox + 27, 7 + b, 4, 8, skin.dark)
  glowEyes(ctx, ox, 9 + b, '#ff4a4a', 6, 3)
  px(ctx, ox + 20, 14 + b, 9, 2, '#2a1414')
  // Bahu benjol
  px(ctx, ox + 6, 15 + b, 7, 4, skin.dark)
  px(ctx, ox + 35, 15 + b, 7, 4, skin.dark)
}

// ===== Hantu Indonesia =====

// ---- Pocong: kain kafan, ikatan atas-bawah, melayang ----
function drawPocongHD(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const kain = tone('#e6e6ee')
  const f = step ? 1 : 0
  shadow(ctx, ox, 8)
  const y = 6 - f
  // Badan kafan membulat
  px(ctx, ox + 14, y + 4, 20, 33, kain.out)
  px(ctx, ox + 15, y + 5, 18, 31, kain.base)
  px(ctx, ox + 16, y + 6, 6, 28, kain.light)
  px(ctx, ox + 29, y + 8, 4, 26, kain.dark)
  // Ujung bawah meruncing
  px(ctx, ox + 17, y + 36, 14, 3, kain.out)
  // Ikatan tali
  px(ctx, ox + 13, y + 3, 22, 4, '#b9a06a')
  px(ctx, ox + 15, y + 30, 18, 3, '#b9a06a')
  // Muka dalam bayangan kafan
  px(ctx, ox + 18, y + 9, 12, 11, '#2b2b33')
  glowEyes(ctx, ox, y + 12, '#fff2a8', 4, 3)
  px(ctx, ox + 21, y + 17, 6, 2, '#0d0d12')
}

// ---- Tuyul: kecil, kepala botak besar, nyengir ----
function drawTuyulHD(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = tone('#c98a52')
  const f = step ? 1 : 0
  shadow(ctx, ox, 7)
  // Sengaja kecil — ngisi cuma bagian tengah frame
  legs(ctx, ox, 36, 8, step ? 1 : 0, '#6b4a2b', 4)
  px(ctx, ox + 18, 26 - f, 12, 11, skin.out)
  px(ctx, ox + 19, 27 - f, 10, 9, skin.base)
  // Celana pendek
  px(ctx, ox + 18, 33 - f, 12, 4, '#3a4a6b')
  // Lengan kecil
  px(ctx, ox + 13, 28 - f, 6, 4, skin.out)
  px(ctx, ox + 29, 28 - f, 6, 4, skin.out)
  // Kepala botak gede
  px(ctx, ox + 14, 11 - f, 20, 16, skin.out)
  px(ctx, ox + 15, 12 - f, 18, 14, skin.base)
  px(ctx, ox + 29, 15 - f, 4, 10, skin.dark)
  px(ctx, ox + 17, 13 - f, 7, 4, skin.light)
  // Kuping caplang
  px(ctx, ox + 11, 16 - f, 4, 6, skin.out)
  px(ctx, ox + 33, 16 - f, 4, 6, skin.out)
  glowEyes(ctx, ox, 17 - f, '#e63946', 6, 4)
  // Nyengir gigi
  px(ctx, ox + 19, 23 - f, 10, 2, '#2a1414')
  px(ctx, ox + 20, 23 - f, 2, 2, '#ffffff')
  px(ctx, ox + 24, 23 - f, 2, 2, '#ffffff')
}

// ---- Kunti: rambut panjang nutup muka, gaun putih, melayang ----
function drawKuntiHD(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const gaun = tone('#f2f2f7')
  const f = step ? 1 : 0
  shadow(ctx, ox, 8)
  const y = 5 - f
  // Gaun melebar ke bawah
  px(ctx, ox + 16, y + 14, 16, 16, gaun.out)
  px(ctx, ox + 17, y + 15, 14, 15, gaun.base)
  px(ctx, ox + 13, y + 28, 22, 11, gaun.out)
  px(ctx, ox + 14, y + 29, 20, 9, gaun.base)
  px(ctx, ox + 15, y + 29, 5, 9, gaun.light)
  // Ujung gaun compang-camping
  for (let i = 0; i < 5; i++) px(ctx, ox + 15 + i * 4, y + 38, 3, i % 2 ? 3 : 1, gaun.dark)
  // Lengan kurus
  px(ctx, ox + 11, y + 17, 6, 12, gaun.out)
  px(ctx, ox + 31, y + 17, 6, 12, gaun.out)
  // Muka pucat
  px(ctx, ox + 18, y + 5, 12, 12, '#eae4e4')
  px(ctx, ox + 19, y + 6, 10, 10, '#f6f0f0')
  glowEyes(ctx, ox, y + 9, '#1a1a1a', 4, 3)
  px(ctx, ox + 22, y + 14, 4, 2, '#8a1a1a')
  // Rambut hitam panjang — nutup sisi & turun ke bawah
  px(ctx, ox + 15, y, 18, 8, '#111111')
  px(ctx, ox + 14, y + 2, 5, 26, '#111111')
  px(ctx, ox + 29, y + 2, 5, 26, '#111111')
  px(ctx, ox + 17, y + 2, 3, 5, '#111111')
  px(ctx, ox + 28, y + 2, 3, 5, '#111111')
}

// ---- Kuyang: kepala terbang + jeroan menjuntai ----
function drawKuyangHD(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = tone('#d8a48a')
  const f = step ? 2 : 0
  shadow(ctx, ox, 6)
  const y = 8 - f
  // Jeroan menjuntai
  const organ = tone('#a83a3a')
  px(ctx, ox + 20, y + 15, 9, 12, organ.out)
  px(ctx, ox + 21, y + 16, 7, 10, organ.base)
  px(ctx, ox + 22, y + 25, 5, 8, organ.out)
  px(ctx, ox + 23, y + 26, 3, 6, organ.dark)
  px(ctx, ox + 24, y + 32, 3, 6, organ.out)
  // Kepala
  px(ctx, ox + 15, y, 18, 16, skin.out)
  px(ctx, ox + 16, y + 1, 16, 14, skin.base)
  px(ctx, ox + 28, y + 3, 4, 11, skin.dark)
  px(ctx, ox + 18, y + 2, 6, 4, skin.light)
  // Rambut
  px(ctx, ox + 15, y - 2, 18, 5, '#1c1410')
  px(ctx, ox + 14, y + 1, 4, 9, '#1c1410')
  px(ctx, ox + 30, y + 1, 4, 9, '#1c1410')
  glowEyes(ctx, ox, y + 5, '#ffe45e', 5, 3)
  // Mulut berdarah
  px(ctx, ox + 19, y + 11, 10, 3, '#2a1414')
  px(ctx, ox + 21, y + 13, 2, 3, '#a83a3a')
}

// ---- Drakula: jubah tinggi, kerah tegak, taring ----
function drawDrakulaHD(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const jubah = tone('#3a2450')
  const skin = tone('#e8dcd8')
  const b = step ? 1 : 0
  shadow(ctx, ox, 12)
  legs(ctx, ox, 34, 11, step ? 1 : 0, '#1e1428')
  // Jubah
  px(ctx, ox + 10, 18 + b, 28, 19, jubah.out)
  px(ctx, ox + 11, 19 + b, 26, 17, jubah.base)
  px(ctx, ox + 11, 19 + b, 8, 17, jubah.light)
  // Kerah tegak
  px(ctx, ox + 12, 14 + b, 6, 8, jubah.dark)
  px(ctx, ox + 30, 14 + b, 6, 8, jubah.dark)
  // Baju dalam merah
  px(ctx, ox + 21, 20 + b, 6, 14, '#8a1a2a')
  // Kepala
  px(ctx, ox + 16, 5 + b, 16, 14, skin.out)
  px(ctx, ox + 17, 6 + b, 14, 12, skin.base)
  px(ctx, ox + 27, 8 + b, 4, 9, skin.dark)
  // Rambut klimis belah tengah
  px(ctx, ox + 16, 3 + b, 16, 5, '#141018')
  px(ctx, ox + 23, 3 + b, 2, 4, skin.dark)
  glowEyes(ctx, ox, 10 + b, '#ff2a2a', 5, 3)
  // Taring
  px(ctx, ox + 20, 15 + b, 8, 2, '#2a1414')
  px(ctx, ox + 21, 17 + b, 2, 3, '#ffffff')
  px(ctx, ox + 25, 17 + b, 2, 3, '#ffffff')
}

// ---- Vampir: bersayap kelelawar, lebih agresif dari drakula ----
function drawVampirHD(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = tone('#dcd0d8')
  const baju = tone('#8a1a2a')
  const w = step ? 2 : 0
  shadow(ctx, ox, 11)
  // Sayap kelelawar
  const sayap = tone('#2a1420')
  px(ctx, ox + 1, 16 - w, 13, 16, sayap.out)
  px(ctx, ox + 2, 17 - w, 11, 14, sayap.base)
  px(ctx, ox + 34, 16 - w, 13, 16, sayap.out)
  px(ctx, ox + 35, 17 - w, 11, 14, sayap.base)
  // Rusuk sayap
  px(ctx, ox + 5, 18 - w, 1, 12, sayap.dark)
  px(ctx, ox + 9, 18 - w, 1, 12, sayap.dark)
  px(ctx, ox + 38, 18 - w, 1, 12, sayap.dark)
  px(ctx, ox + 42, 18 - w, 1, 12, sayap.dark)
  legs(ctx, ox, 34, 11, step ? 1 : 0, '#1e1420')
  // Badan
  px(ctx, ox + 15, 18, 18, 17, baju.out)
  px(ctx, ox + 16, 19, 16, 15, baju.base)
  px(ctx, ox + 16, 19, 16, 2, baju.light)
  // Kepala
  px(ctx, ox + 16, 5, 16, 14, skin.out)
  px(ctx, ox + 17, 6, 14, 12, skin.base)
  px(ctx, ox + 27, 8, 4, 9, skin.dark)
  px(ctx, ox + 16, 3, 16, 5, '#160f14')
  glowEyes(ctx, ox, 10, '#ff2a2a', 5, 4)
  px(ctx, ox + 19, 15, 10, 3, '#2a1414')
  px(ctx, ox + 20, 18, 2, 3, '#ffffff')
  px(ctx, ox + 26, 18, 2, 3, '#ffffff')
}

// ---- Buto Ijo: raksasa hijau, taring bawah, gada ----
function drawButoIjoHD(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = tone('#5fae5f')
  const b = step ? 1 : 0
  shadow(ctx, ox, 16)
  legs(ctx, ox, 34, 11, step ? 1 : 0, '#3a2a1a', 10)
  // Torso raksasa ngisi hampir seluruh frame
  px(ctx, ox + 5, 14 + b, 38, 22, skin.out)
  px(ctx, ox + 6, 15 + b, 36, 20, skin.base)
  px(ctx, ox + 6, 15 + b, 36, 3, skin.light)
  px(ctx, ox + 6, 32 + b, 36, 3, skin.dark)
  // Sarung kotak-kotak
  px(ctx, ox + 8, 30 + b, 32, 6, '#8a3a2a')
  for (let i = 0; i < 5; i++) px(ctx, ox + 10 + i * 7, 30 + b, 2, 6, '#5a2418')
  // Lengan besar
  px(ctx, ox + 0, 17 + b, 8, 17, skin.out)
  px(ctx, ox + 1, 18 + b, 6, 15, skin.base)
  px(ctx, ox + 40, 17 + b, 8, 17, skin.out)
  px(ctx, ox + 41, 18 + b, 6, 15, skin.base)
  // Kepala
  px(ctx, ox + 16, 2 + b, 17, 14, skin.out)
  px(ctx, ox + 17, 3 + b, 15, 12, skin.base)
  px(ctx, ox + 28, 5 + b, 4, 9, skin.dark)
  glowEyes(ctx, ox, 7 + b, '#ffe45e', 5, 4)
  // Taring bawah mencuat
  px(ctx, ox + 19, 13 + b, 11, 3, '#2a1414')
  px(ctx, ox + 20, 15 + b, 3, 4, '#f2f2e0')
  px(ctx, ox + 26, 15 + b, 3, 4, '#f2f2e0')
  // Rambut jabrik merah
  px(ctx, ox + 16, 0 + b, 17, 4, '#8a2a1a')
  px(ctx, ox + 19, -1 + b, 3, 3, '#8a2a1a')
  px(ctx, ox + 27, -1 + b, 3, 3, '#8a2a1a')
}

// ---- Raja Zombie (boss) — 96x96, mahkota, jubah, gede ----
function drawBossHD(ctx: CanvasRenderingContext2D) {
  const skin = tone('#6f9e6f')
  const jubah = tone('#5a1a2a')
  const emas = tone('#d4af37')
  // Bayangan
  ctx.fillStyle = 'rgba(0,0,0,0.32)'
  ctx.beginPath()
  ctx.ellipse(48, 90, 30, 9, 0, 0, Math.PI * 2)
  ctx.fill()
  // Kaki
  px(ctx, 30, 68, 14, 22, tone('#2e2a1e').out)
  px(ctx, 32, 68, 10, 20, tone('#2e2a1e').base)
  px(ctx, 52, 68, 14, 22, tone('#2e2a1e').out)
  px(ctx, 54, 68, 10, 20, tone('#2e2a1e').base)
  // Jubah
  px(ctx, 12, 34, 72, 42, jubah.out)
  px(ctx, 14, 36, 68, 38, jubah.base)
  px(ctx, 14, 36, 16, 38, jubah.light)
  px(ctx, 68, 40, 12, 34, jubah.dark)
  // Bulu jubah
  px(ctx, 12, 34, 72, 6, '#e8e4dc')
  for (let i = 0; i < 9; i++) px(ctx, 14 + i * 8, 40, 4, 3, '#cfc9c0')
  // Zirah dada
  px(ctx, 34, 44, 28, 24, emas.out)
  px(ctx, 36, 46, 24, 20, emas.base)
  px(ctx, 36, 46, 24, 3, emas.light)
  px(ctx, 44, 52, 8, 8, '#8a1a1a')
  // Lengan
  px(ctx, 4, 40, 16, 30, skin.out)
  px(ctx, 6, 42, 12, 26, skin.base)
  px(ctx, 76, 40, 16, 30, skin.out)
  px(ctx, 78, 42, 12, 26, skin.base)
  // Kepala
  px(ctx, 32, 12, 32, 26, skin.out)
  px(ctx, 34, 14, 28, 22, skin.base)
  px(ctx, 54, 18, 8, 16, skin.dark)
  px(ctx, 36, 16, 10, 7, skin.light)
  // Mahkota
  px(ctx, 30, 4, 36, 9, emas.out)
  px(ctx, 32, 6, 32, 6, emas.base)
  px(ctx, 32, 6, 32, 2, emas.light)
  for (const cx of [32, 44, 56]) {
    px(ctx, cx, 0, 7, 6, emas.out)
    px(ctx, cx + 1, 1, 5, 4, emas.base)
  }
  px(ctx, 46, 1, 4, 4, '#e63946')
  // Mata menyala besar
  px(ctx, 37, 22, 8, 6, '#ff3a2a')
  px(ctx, 51, 22, 8, 6, '#ff3a2a')
  px(ctx, 38, 23, 3, 2, '#ffe45e')
  px(ctx, 52, 23, 3, 2, '#ffe45e')
  // Mulut taring
  px(ctx, 38, 31, 20, 5, '#2a1414')
  px(ctx, 40, 34, 4, 5, '#f2f2e0')
  px(ctx, 46, 34, 4, 6, '#f2f2e0')
  px(ctx, 52, 34, 4, 5, '#f2f2e0')
}

type Walker = (ctx: CanvasRenderingContext2D, ox: number, step: number) => void
type Bobber = (ctx: CanvasRenderingContext2D, ox: number, step: boolean) => void

const WALKERS: Record<string, Walker> = {
  zombie: drawZombieHD,
  zombie_runner: drawRunnerHD,
}

const BOBBERS: Record<string, Bobber> = {
  zombie_brute: drawBruteHD,
  ghost_pocong: drawPocongHD,
  ghost_tuyul: drawTuyulHD,
  ghost_kunti: drawKuntiHD,
  ghost_kuyang: drawKuyangHD,
  ghost_drakula: drawDrakulaHD,
  ghost_vampir: drawVampirHD,
  ghost_buto_ijo: drawButoIjoHD,
}

export function generateEnemyAtlases(scene: Phaser.Scene) {
  if (scene.textures.exists('zombie')) return

  for (const [key, fn] of Object.entries(WALKERS)) {
    const canvas = scene.textures.createCanvas(key, EFRAME * 4, EFRAME)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    for (let f = 0; f < 4; f++) fn(ctx, f * EFRAME, f)
    canvas.refresh()
    scene.textures.addSpriteSheet(key, canvas, { frameWidth: EFRAME, frameHeight: EFRAME })
  }

  for (const [key, fn] of Object.entries(BOBBERS)) {
    const canvas = scene.textures.createCanvas(key, EFRAME * 4, EFRAME)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    for (let f = 0; f < 4; f++) fn(ctx, f * EFRAME, f % 2 === 1)
    canvas.refresh()
    scene.textures.addSpriteSheet(key, canvas, { frameWidth: EFRAME, frameHeight: EFRAME })
  }

  // Boss 96x96
  const BOSS = 96
  const bc = scene.textures.createCanvas('zombie_boss', BOSS, BOSS)
  if (bc) {
    const ctx = bc.getContext()
    ctx.imageSmoothingEnabled = false
    drawBossHD(ctx)
    bc.refresh()
    scene.textures.addSpriteSheet('zombie_boss', bc, { frameWidth: BOSS, frameHeight: BOSS })
  }
}

export { shade }
