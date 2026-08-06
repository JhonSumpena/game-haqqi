import Phaser from 'phaser'
import { tone, shade, rrPx, ovalPx, ovalTopPx } from './palette'

// ===== Kendaraan HD — tampak samping =====
// Dulu mobil cuma 28x16 di-scale 2.7x (kotak berkaca). Sekarang semua tinggi 32px
// native biar sebaris sama sprite lain, dan bodinya punya lekuk: kap, bagasi,
// pilar kabin, spakbor, gagang pintu.

export const VEHICLE_SIZES: Record<string, { w: number; h: number }> = {
  vehicle_car_red: { w: 64, h: 32 },
  vehicle_car_blue: { w: 64, h: 32 },
  vehicle_car_yellow: { w: 64, h: 32 },
  vehicle_angkot: { w: 64, h: 32 },
  vehicle_motor: { w: 48, h: 32 },
  vehicle_bike: { w: 44, h: 32 },
  vehicle_bajaj: { w: 48, h: 32 },
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}

function groundShadow(ctx: CanvasRenderingContext2D, x: number, w: number, y: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'
  ctx.beginPath()
  ctx.ellipse(x + w / 2, y, w / 2, 2.5, 0, 0, Math.PI * 2)
  ctx.fill()
}

// Roda dengan pelek — dipakai semua kendaraan
function wheel(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.fillStyle = '#14141a'
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#2a2a33'
  ctx.beginPath()
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#8a9099'
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#c8ced6'
  ctx.beginPath()
  ctx.arc(cx - r * 0.15, cy - r * 0.15, r * 0.22, 0, Math.PI * 2)
  ctx.fill()
}

// ---- Mobil sedan ----
function drawCar(ctx: CanvasRenderingContext2D, body: string) {
  const b = tone(body)
  groundShadow(ctx, 2, 60, 29)
  // Spakbor / rangka bawah
  rrPx(ctx, 4, 20, 56, 6, 2, shade(body, -0.55))
  // Badan bawah — sudut ditumpulin, jadi kebaca mobil mainan bukan balok
  rrPx(ctx, 3, 12, 58, 10, 5, b.out)
  rrPx(ctx, 4, 13, 56, 8, 4, b.base)
  rrPx(ctx, 6, 13, 52, 2, 1, b.light)
  rrPx(ctx, 5, 19, 54, 2, 1, b.dark)
  // Kabin — kubah, bukan kotak
  ovalTopPx(ctx, 32, 14, 15, 11, 0, b.out)
  ovalTopPx(ctx, 32, 14, 14, 10, -1, b.base)
  ovalTopPx(ctx, 27, 12, 8, 6, -3, b.light)
  // Kaca depan + belakang — ikut melengkung sama kubahnya
  rrPx(ctx, 20, 6, 10, 7, 3, '#9fc6dd')
  rrPx(ctx, 34, 6, 10, 7, 3, '#9fc6dd')
  px(ctx, 21, 7, 4, 2, 'rgba(255,255,255,0.55)')
  px(ctx, 35, 7, 4, 2, 'rgba(255,255,255,0.4)')
  // Pilar tengah
  px(ctx, 30, 5, 4, 8, b.dark)
  // Garis pintu + gagang
  px(ctx, 32, 14, 1, 7, b.dark)
  px(ctx, 27, 16, 5, 2, shade(body, 0.4))
  px(ctx, 36, 16, 5, 2, shade(body, 0.4))
  // Lampu depan menyala + pantulan ke aspal
  ovalPx(ctx, 59, 16, 3, 3, '#fff6c0')
  px(ctx, 62, 16, 2, 2, 'rgba(255,246,192,0.5)')
  // Lampu belakang
  ovalPx(ctx, 3, 16, 2, 3, '#ff3a3a')
  px(ctx, 0, 16, 2, 2, 'rgba(255,58,58,0.5)')
  // Spion
  ovalPx(ctx, 17, 9, 2, 2, b.dark)
  // Roda gede — proporsi mainan
  wheel(ctx, 15, 24, 7)
  wheel(ctx, 49, 24, 7)
}

// ---- Angkot: bak kotak, garis biru khas, jendela banyak ----
function drawAngkot(ctx: CanvasRenderingContext2D) {
  const b = tone('#4a7ec4')
  groundShadow(ctx, 2, 60, 29)
  rrPx(ctx, 4, 20, 56, 6, 2, '#232a33')
  // Badan tinggi, sudut ditumpulin
  rrPx(ctx, 5, 4, 54, 18, 6, b.out)
  rrPx(ctx, 6, 5, 52, 16, 5, b.base)
  rrPx(ctx, 9, 5, 46, 2, 1, b.light)
  rrPx(ctx, 7, 19, 50, 2, 1, b.dark)
  // Garis strip putih memanjang
  px(ctx, 6, 15, 52, 3, '#f0f4f8')
  // Deretan jendela penumpang
  for (let i = 0; i < 4; i++) rrPx(ctx, 12 + i * 11, 8, 8, 6, 2, '#9fc6dd')
  for (let i = 0; i < 4; i++) px(ctx, 13 + i * 11, 9, 3, 2, 'rgba(255,255,255,0.5)')
  // Kaca depan
  rrPx(ctx, 49, 8, 9, 6, 2, '#b0d4e8')
  // Pintu geser terbuka
  px(ctx, 30, 14, 1, 8, b.dark)
  px(ctx, 41, 14, 1, 8, b.dark)
  // Lampu
  px(ctx, 59, 15, 3, 4, '#fff6c0')
  px(ctx, 2, 15, 3, 4, '#ff3a3a')
  // Trayek di atap
  rrPx(ctx, 20, 2, 22, 3, 1, '#2a3340')
  wheel(ctx, 16, 24, 7)
  wheel(ctx, 48, 24, 7)
}

// ---- Motor bebek ----
function drawMotor(ctx: CanvasRenderingContext2D) {
  const b = tone('#c0392b')
  groundShadow(ctx, 3, 42, 29)
  // Rangka
  px(ctx, 14, 15, 20, 4, '#2c2c33')
  px(ctx, 20, 12, 5, 8, b.out)
  px(ctx, 21, 13, 3, 6, b.base)
  // Tangki + bodi membulat
  rrPx(ctx, 16, 11, 12, 6, 3, b.out)
  rrPx(ctx, 17, 12, 10, 4, 2, b.base)
  px(ctx, 18, 12, 8, 1, b.light)
  // Jok
  rrPx(ctx, 12, 12, 10, 4, 2, '#1e1e24')
  px(ctx, 13, 12, 8, 1, '#3a3a44')
  // Buritan
  rrPx(ctx, 8, 13, 6, 3, 1, b.out)
  // Setang + stang
  px(ctx, 30, 5, 3, 9, '#3a3a44')
  px(ctx, 27, 4, 10, 2, '#4a4a55')
  px(ctx, 27, 3, 2, 4, '#4a4a55')
  // Spion
  px(ctx, 36, 1, 2, 4, '#4a4a55')
  // Lampu depan bulat
  ovalPx(ctx, 35, 11, 3, 3, '#fff6c0')
  px(ctx, 38, 10, 1, 2, 'rgba(255,246,192,0.5)')
  // Knalpot
  px(ctx, 8, 19, 12, 3, '#9aa0a8')
  px(ctx, 8, 19, 12, 1, '#c8ced6')
  // Spakbor
  px(ctx, 30, 16, 8, 2, b.dark)
  wheel(ctx, 11, 23, 7)
  wheel(ctx, 34, 23, 7)
}

// ---- Bajaj: roda tiga, atap terpal oranye ----
function drawBajaj(ctx: CanvasRenderingContext2D) {
  const b = tone('#e8871e')
  groundShadow(ctx, 3, 42, 29)
  // Kabin bulat
  rrPx(ctx, 8, 8, 26, 14, 5, b.out)
  rrPx(ctx, 9, 9, 24, 12, 4, b.base)
  rrPx(ctx, 12, 9, 18, 2, 1, b.light)
  rrPx(ctx, 10, 19, 22, 2, 1, b.dark)
  // Atap terpal beneran melengkung
  ovalTopPx(ctx, 21, 10, 15, 7, -2, shade('#e8871e', -0.35))
  ovalTopPx(ctx, 21, 10, 13, 6, -3, b.dark)
  // Bukaan samping penumpang
  rrPx(ctx, 12, 11, 16, 7, 3, '#2a2028')
  rrPx(ctx, 13, 12, 6, 4, 2, '#4a3a44')
  // Moncong depan membulat + kaca
  rrPx(ctx, 33, 10, 8, 9, 3, b.out)
  rrPx(ctx, 34, 11, 6, 4, 2, '#9fc6dd')
  rrPx(ctx, 34, 16, 6, 3, 1, b.base)
  // Lampu
  px(ctx, 40, 13, 3, 4, '#fff6c0')
  // Setang
  px(ctx, 36, 6, 2, 5, '#3a3a44')
  // Roda: 1 depan, 2 belakang
  wheel(ctx, 12, 23, 6)
  wheel(ctx, 24, 23, 6)
  wheel(ctx, 38, 23, 5)
}

// ---- Sepeda ----
function drawBike(ctx: CanvasRenderingContext2D) {
  const f = tone('#2f9e6b')
  groundShadow(ctx, 3, 38, 29)
  // Rangka segitiga
  px(ctx, 12, 12, 16, 2, f.base)
  px(ctx, 13, 13, 3, 9, f.base)
  px(ctx, 24, 12, 3, 10, f.base)
  px(ctx, 15, 20, 12, 2, f.base)
  px(ctx, 12, 12, 16, 1, f.light)
  // Sadel
  rrPx(ctx, 10, 9, 8, 3, 1, '#241c18')
  px(ctx, 11, 9, 6, 1, '#4a3a30')
  // Setang
  px(ctx, 27, 5, 2, 8, '#8a9099')
  px(ctx, 24, 4, 8, 2, '#8a9099')
  px(ctx, 24, 3, 2, 3, '#8a9099')
  // Keranjang depan
  rrPx(ctx, 30, 8, 7, 6, 2, '#a8782a')
  rrPx(ctx, 31, 9, 5, 4, 1, '#c99a44')
  for (let i = 0; i < 3; i++) px(ctx, 31 + i * 2, 9, 1, 4, '#8a5f1e')
  // Pedal + gir
  ctx.fillStyle = '#6b7280'
  ctx.beginPath()
  ctx.arc(20, 22, 3, 0, Math.PI * 2)
  ctx.fill()
  px(ctx, 17, 24, 4, 2, '#3a3a44')
  // Roda (jari-jari tipis)
  wheel(ctx, 9, 22, 7)
  wheel(ctx, 33, 22, 7)
  ctx.strokeStyle = 'rgba(200,206,214,0.5)'
  ctx.lineWidth = 1
  for (const cx of [9, 33]) {
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 4
      ctx.beginPath()
      ctx.moveTo(cx - Math.cos(ang) * 5, 22 - Math.sin(ang) * 5)
      ctx.lineTo(cx + Math.cos(ang) * 5, 22 + Math.sin(ang) * 5)
      ctx.stroke()
    }
  }
}

const VEHICLE_ART: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  vehicle_car_red: (c) => drawCar(c, '#c0392b'),
  vehicle_car_blue: (c) => drawCar(c, '#2b6fc0'),
  vehicle_car_yellow: (c) => drawCar(c, '#d4a017'),
  vehicle_angkot: drawAngkot,
  vehicle_motor: drawMotor,
  vehicle_bajaj: drawBajaj,
  vehicle_bike: drawBike,
}

export const VEHICLE_KEYS = Object.keys(VEHICLE_ART)

export function generateVehicleTexturesHD(scene: Phaser.Scene) {
  for (const [key, draw] of Object.entries(VEHICLE_ART)) {
    if (scene.textures.exists(key)) continue
    const size = VEHICLE_SIZES[key]
    const canvas = scene.textures.createCanvas(key, size.w, size.h)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    draw(ctx)
    canvas.refresh()
    scene.textures.addSpriteSheet(key, canvas, { frameWidth: size.w, frameHeight: size.h })
  }
}
