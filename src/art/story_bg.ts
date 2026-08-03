import Phaser from 'phaser'
import { shade } from './palette'

// ===== Background cutscene per bab =====
// Dipakai kalau `assets/story/babN.png` BELUM ada. Begitu file gambarnya
// ditaruh, StoryScene otomatis pakai gambar itu dan modul ini dilewat.
//
// Digambar 320x180 lalu di-scale nearest-neighbor — biar pixel-nya gede &
// senada sama sprite in-game, bukan gradient halus.

const W = 320
const H = 180

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function sky(ctx: CanvasRenderingContext2D, top: string, bottom: string, horizon = H) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, horizon)
}

function stars(ctx: CanvasRenderingContext2D, seed: number, n = 45, maxY = 90) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * W)
    const y = Math.floor(r() * maxY)
    const b = r()
    px(ctx, x, y, 1, 1, b > 0.8 ? '#ffffff' : b > 0.5 ? '#d8dcf0' : '#9aa0c0')
  }
}

function moon(ctx: CanvasRenderingContext2D, cx: number, cy: number, rad: number) {
  ctx.fillStyle = 'rgba(255,248,210,0.16)'
  ctx.beginPath()
  ctx.arc(cx, cy, rad * 2.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fdf6c8'
  ctx.beginPath()
  ctx.arc(cx, cy, rad, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e8e0aa'
  ctx.beginPath()
  ctx.arc(cx + rad * 0.3, cy + rad * 0.25, rad * 0.22, 0, Math.PI * 2)
  ctx.fill()
}

// Pohon kelapa siluet — khas Jakarta pinggiran
function palm(ctx: CanvasRenderingContext2D, x: number, groundY: number, h: number, c: string) {
  px(ctx, x, groundY - h, 3, h, c)
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + (i / 5) * Math.PI
    const len = 12 + (i % 2) * 5
    for (let t = 0; t < len; t++) {
      const bx = x + 1 + Math.cos(a) * t
      const by = groundY - h + Math.sin(a) * t * 0.55 - 2
      px(ctx, Math.round(bx), Math.round(by), 2, 2, c)
    }
  }
}

// Deretan rumah/ruko siluet dengan jendela nyala
function houses(ctx: CanvasRenderingContext2D, groundY: number, seed: number, wall: string, lit: string) {
  const r = rng(seed)
  let x = -10
  while (x < W + 10) {
    const w = 26 + Math.floor(r() * 26)
    const h = 34 + Math.floor(r() * 34)
    const y = groundY - h
    px(ctx, x, y, w, h, wall)
    px(ctx, x, y, w, 2, shade(wall, 0.18))
    // Atap
    px(ctx, x - 2, y - 4, w + 4, 5, shade(wall, -0.3))
    // Jendela
    for (let wy = y + 8; wy < groundY - 8; wy += 12) {
      for (let wx = x + 5; wx < x + w - 7; wx += 11) {
        if (r() < 0.42) continue
        px(ctx, wx, wy, 5, 6, lit)
        px(ctx, wx + 2, wy, 1, 6, shade(lit, -0.5))
      }
    }
    x += w + 2
  }
}

// ---- Bab 1: gang malam menuju pengajian ----
function bab1(ctx: CanvasRenderingContext2D) {
  sky(ctx, '#0d1030', '#26305c')
  stars(ctx, 11)
  moon(ctx, 258, 30, 11)
  houses(ctx, 132, 21, '#232a3e', '#ffd98a')
  // Gang sempit: dua dinding menyempit ke tengah (perspektif)
  px(ctx, 0, 120, W, H - 120, '#2c2f38')
  for (let i = 0; i < 14; i++) {
    const t = i / 13
    const y = 120 + t * 60
    const inset = (1 - t) * 96
    px(ctx, inset, y, W - inset * 2, 5, shade('#3a3d47', t * 0.22 - 0.1))
  }
  // Dinding kiri & kanan
  ctx.fillStyle = '#1b1f2b'
  ctx.beginPath()
  ctx.moveTo(0, 96)
  ctx.lineTo(96, 122)
  ctx.lineTo(96, H)
  ctx.lineTo(0, H)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(W, 96)
  ctx.lineTo(W - 96, 122)
  ctx.lineTo(W - 96, H)
  ctx.lineTo(W, H)
  ctx.fill()
  // Lampu gang
  px(ctx, 84, 92, 3, 32, '#3a3d47')
  ctx.fillStyle = 'rgba(255,214,120,0.22)'
  ctx.beginPath()
  ctx.arc(86, 92, 26, 0, Math.PI * 2)
  ctx.fill()
  px(ctx, 82, 88, 8, 5, '#ffd98a')
}

// ---- Bab 2: taman siang, sepedaan ----
function bab2(ctx: CanvasRenderingContext2D) {
  sky(ctx, '#5fb8e8', '#bfe4f5', 120)
  // Awan
  const r = rng(29)
  for (let i = 0; i < 7; i++) {
    const cx = r() * W
    const cy = 14 + r() * 42
    for (let b = 0; b < 5; b++) {
      const bx = cx + (b - 2) * 7 + r() * 4
      const rad = 6 + r() * 6
      ctx.fillStyle = 'rgba(255,255,255,0.92)'
      ctx.beginPath()
      ctx.arc(bx, cy, rad, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  // Rumput
  px(ctx, 0, 108, W, H - 108, '#4e8f3e')
  px(ctx, 0, 108, W, 3, '#68a852')
  for (let i = 0; i < 240; i++) {
    const x = Math.floor(r() * W)
    const y = 110 + Math.floor(r() * (H - 112))
    px(ctx, x, y, 1, 2 + Math.floor(r() * 2), r() < 0.5 ? '#3d7a32' : '#6aab52')
  }
  // Jalur setapak
  ctx.fillStyle = '#c8b48a'
  ctx.beginPath()
  ctx.moveTo(126, 108)
  ctx.lineTo(194, 108)
  ctx.lineTo(250, H)
  ctx.lineTo(70, H)
  ctx.fill()
  for (let i = 0; i < 40; i++) {
    px(ctx, 78 + r() * 164, 112 + r() * 66, 2, 1, '#b09a72')
  }
  // Pohon
  for (const [tx, th] of [[24, 62], [58, 48], [270, 66], [238, 44]] as const) {
    palm(ctx, tx, 112, th, '#2f6a34')
  }
  // Semak
  for (const bx of [96, 210, 150]) {
    ctx.fillStyle = '#3f7a35'
    ctx.beginPath()
    ctx.arc(bx, 106, 9, 0, Math.PI * 2)
    ctx.fill()
  }
}

// ---- Bab 3: rumah Haqi berantakan ----
function bab3(ctx: CanvasRenderingContext2D) {
  // Dinding dalam
  px(ctx, 0, 0, W, 128, '#5d5347')
  px(ctx, 0, 0, W, 4, '#6d6355')
  // Lantai ubin
  px(ctx, 0, 128, W, H - 128, '#8a8073')
  for (let x = -20; x < W + 40; x += 26) {
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + 60, 128)
    ctx.lineTo(x - 30, H)
    ctx.stroke()
  }
  for (let y = 134; y < H; y += 12) px(ctx, 0, y, W, 1, 'rgba(0,0,0,0.16)')
  // Jendela pecah
  px(ctx, 208, 26, 66, 50, '#3b3428')
  px(ctx, 212, 30, 58, 42, '#1a2338')
  px(ctx, 212, 30, 58, 42, 'rgba(120,160,220,0.25)')
  ctx.strokeStyle = '#8fa8c8'
  ctx.lineWidth = 1
  for (const [x1, y1, x2, y2] of [[218, 34, 250, 60], [240, 32, 226, 68], [250, 40, 266, 66]] as const) {
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  // Coretan pesan di dinding
  ctx.strokeStyle = '#a82c2c'
  ctx.lineWidth = 3
  const r = rng(53)
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    let x = 30 + i * 22
    let y = 44
    ctx.moveTo(x, y)
    for (let s = 0; s < 5; s++) {
      x += r() * 10 - 3
      y += 6 + r() * 5
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  // Meja terguling
  px(ctx, 40, 118, 56, 8, '#6b4a2a')
  px(ctx, 40, 126, 8, 26, '#5a3d22')
  px(ctx, 88, 126, 8, 20, '#5a3d22')
  // Kursi & barang berserakan
  px(ctx, 130, 140, 22, 6, '#7a5530')
  px(ctx, 132, 146, 5, 14, '#66452a')
  px(ctx, 170, 152, 26, 7, '#4a4038')
  // Potongan peta robek
  for (const [px0, py0, rot] of [[104, 160, -0.2], [150, 132, 0.35], [196, 148, 0.1]] as const) {
    ctx.save()
    ctx.translate(px0, py0)
    ctx.rotate(rot)
    ctx.fillStyle = '#e8dcb8'
    ctx.fillRect(0, 0, 20, 15)
    ctx.fillStyle = '#b8a678'
    ctx.fillRect(2, 4, 16, 1)
    ctx.fillRect(8, 2, 1, 11)
    ctx.restore()
  }
}

// ---- Bab 4: malam, depan rumah Nafis ----
function bab4(ctx: CanvasRenderingContext2D) {
  sky(ctx, '#0a0d26', '#1d2448')
  stars(ctx, 67, 60, 80)
  moon(ctx, 46, 26, 9)
  houses(ctx, 150, 71, '#1e2434', '#ffcf7a')
  // Rumah utama di tengah, pintu & jendela nyala
  px(ctx, 108, 62, 104, 88, '#2a3244')
  px(ctx, 100, 52, 120, 12, '#7a3a32')
  px(ctx, 100, 52, 120, 3, '#94493c')
  px(ctx, 146, 104, 28, 46, '#5a3d22')
  px(ctx, 166, 126, 3, 3, '#ffd98a')
  for (const wx of [120, 186]) {
    px(ctx, wx, 78, 20, 18, '#ffd98a')
    px(ctx, wx + 9, 78, 2, 18, '#4a3a22')
    px(ctx, wx, 86, 20, 2, '#4a3a22')
  }
  // Cahaya jatuh dari jendela ke tanah
  ctx.fillStyle = 'rgba(255,214,120,0.13)'
  ctx.beginPath()
  ctx.moveTo(120, 96)
  ctx.lineTo(140, 96)
  ctx.lineTo(152, H)
  ctx.lineTo(96, H)
  ctx.fill()
  // Tanah
  px(ctx, 0, 150, W, H - 150, '#20242e')
  px(ctx, 0, 150, W, 2, '#2c313d')
}

// ---- Bab 5: jalan raya sepi senja ----
function bab5(ctx: CanvasRenderingContext2D) {
  sky(ctx, '#2a2350', '#d9764a', 96)
  // Matahari terbenam
  ctx.fillStyle = 'rgba(255,180,90,0.35)'
  ctx.beginPath()
  ctx.arc(160, 96, 40, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffc06a'
  ctx.beginPath()
  ctx.arc(160, 96, 18, 0, Math.PI * 2)
  ctx.fill()
  // Skyline jauh
  houses(ctx, 96, 97, '#1a1a2a', '#3a3a52')
  // Jalan perspektif
  px(ctx, 0, 96, W, H - 96, '#33363d')
  ctx.fillStyle = '#3c4048'
  ctx.beginPath()
  ctx.moveTo(128, 96)
  ctx.lineTo(192, 96)
  ctx.lineTo(300, H)
  ctx.lineTo(20, H)
  ctx.fill()
  // Marka tengah menyusut
  for (let i = 0; i < 7; i++) {
    const t = i / 7
    const y = 100 + t * t * 80
    const w = 2 + t * 7
    px(ctx, 160 - w / 2, y, w, 3 + t * 5, '#e8d88a')
  }
  // Mobil terbengkalai (siluet)
  px(ctx, 36, 132, 44, 14, '#242833')
  px(ctx, 48, 124, 22, 9, '#242833')
  px(ctx, 232, 122, 34, 11, '#2a2530')
  px(ctx, 242, 116, 16, 7, '#2a2530')
  // Tiang lampu
  for (const lx of [64, 244]) {
    px(ctx, lx, 60, 3, 40, '#20232c')
    px(ctx, lx - 8, 58, 16, 3, '#20232c')
  }
}

// ---- Bab 6: kantor polisi ----
function bab6(ctx: CanvasRenderingContext2D) {
  sky(ctx, '#16204a', '#3a4a78')
  stars(ctx, 83, 30, 60)
  // Gedung
  px(ctx, 34, 40, 252, 110, '#c8c4b8')
  px(ctx, 34, 40, 252, 5, '#dcd8cc')
  px(ctx, 34, 145, 252, 6, '#8f8c82')
  // Pilar
  for (const cx of [56, 108, 208, 260]) {
    px(ctx, cx, 52, 12, 96, '#dcd8cc')
    px(ctx, cx, 52, 4, 96, '#f0ece0')
    px(ctx, cx - 2, 48, 16, 5, '#b8b4a8')
  }
  // Papan POLISI
  px(ctx, 116, 56, 88, 18, '#123a7a')
  px(ctx, 116, 56, 88, 2, '#2a5aa8')
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 12px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('POLISI', 160, 70)
  // Pintu kaca
  px(ctx, 138, 96, 44, 54, '#2a3a55')
  px(ctx, 159, 96, 2, 54, '#8f9cb0')
  px(ctx, 142, 102, 14, 20, 'rgba(160,200,240,0.3)')
  // Lampu rotator
  px(ctx, 150, 30, 20, 8, '#1a1a24')
  px(ctx, 150, 26, 9, 5, '#e83a3a')
  px(ctx, 161, 26, 9, 5, '#3a6ae8')
  ctx.fillStyle = 'rgba(232,58,58,0.2)'
  ctx.beginPath()
  ctx.arc(154, 28, 16, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(58,106,232,0.2)'
  ctx.beginPath()
  ctx.arc(166, 28, 16, 0, Math.PI * 2)
  ctx.fill()
  // Tanah
  px(ctx, 0, 150, W, H - 150, '#2e3138')
  px(ctx, 0, 150, W, 2, '#3d4048')
}

// ---- Bab 7: jalan gelap menuju sarang ----
function bab7(ctx: CanvasRenderingContext2D) {
  sky(ctx, '#0a0812', '#2a1420')
  stars(ctx, 101, 22, 50)
  // Cahaya merah di kejauhan
  ctx.fillStyle = 'rgba(200,50,40,0.22)'
  ctx.beginPath()
  ctx.arc(160, 104, 56, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(230,80,60,0.3)'
  ctx.beginPath()
  ctx.arc(160, 104, 24, 0, Math.PI * 2)
  ctx.fill()
  // Tanah
  px(ctx, 0, 104, W, H - 104, '#161320')
  ctx.fillStyle = '#221c2a'
  ctx.beginPath()
  ctx.moveTo(132, 104)
  ctx.lineTo(188, 104)
  ctx.lineTo(280, H)
  ctx.lineTo(40, H)
  ctx.fill()
  // Pohon kering kiri-kanan
  const r = rng(103)
  for (const [tx, th] of [[18, 70], [52, 54], [286, 74], [252, 58], [92, 40], [230, 44]] as const) {
    px(ctx, tx, 104 - th, 4, th, '#0f0d16')
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + r() * Math.PI
      const len = 8 + r() * 12
      for (let t = 0; t < len; t++) {
        px(ctx, Math.round(tx + 2 + Math.cos(a) * t), Math.round(104 - th + Math.sin(a) * t * 0.7 + r() * 2), 2, 2, '#0f0d16')
      }
    }
  }
  // Kabut
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = `rgba(90,70,100,${0.06 + i * 0.02})`
    ctx.fillRect(0, 118 + i * 12, W, 8)
  }
  // Mata-mata mengintai
  for (const [ex, ey] of [[64, 128], [70, 128], [248, 136], [254, 136]] as const) {
    px(ctx, ex, ey, 3, 2, '#e8d84a')
  }
}

// ---- Bab 8: sarang zombie, Shaka dikurung ----
function bab8(ctx: CanvasRenderingContext2D) {
  sky(ctx, '#1a0810', '#4a1418')
  // Kabut merah
  ctx.fillStyle = 'rgba(180,40,30,0.18)'
  ctx.fillRect(0, 40, W, 80)
  // Dinding sarang
  px(ctx, 0, 0, W, 118, '#241018')
  const r = rng(149)
  for (let i = 0; i < 60; i++) {
    px(ctx, r() * W, r() * 118, 3 + r() * 8, 2 + r() * 3, '#180a10')
  }
  // Obor kiri-kanan
  for (const tx of [30, 288]) {
    px(ctx, tx, 44, 4, 26, '#3a2a20')
    ctx.fillStyle = 'rgba(255,140,40,0.28)'
    ctx.beginPath()
    ctx.arc(tx + 2, 40, 18, 0, Math.PI * 2)
    ctx.fill()
    px(ctx, tx - 1, 32, 6, 10, '#ff8a2a')
    px(ctx, tx, 30, 4, 7, '#ffd24a')
  }
  // Kandang Shaka
  px(ctx, 202, 54, 74, 64, '#2a2028')
  px(ctx, 206, 58, 66, 56, '#12080e')
  for (let bx = 208; bx < 274; bx += 9) px(ctx, bx, 56, 3, 60, '#6b6b74')
  px(ctx, 206, 56, 68, 3, '#6b6b74')
  px(ctx, 206, 114, 68, 3, '#6b6b74')
  // Siluet Shaka di dalam kandang
  px(ctx, 230, 76, 16, 22, '#3a4a6a')
  px(ctx, 232, 64, 12, 12, '#c08a63')
  px(ctx, 232, 62, 12, 5, '#2a1e18')
  // Lantai
  px(ctx, 0, 118, W, H - 118, '#1c0e14')
  px(ctx, 0, 118, W, 2, '#2c161e')
  // Tulang berserakan
  for (let i = 0; i < 9; i++) {
    const bx = 10 + r() * 180
    const by = 128 + r() * 44
    px(ctx, bx, by, 11, 2, '#d8d0c0')
    px(ctx, bx - 1, by - 1, 3, 4, '#d8d0c0')
    px(ctx, bx + 9, by - 1, 3, 4, '#d8d0c0')
  }
  // Siluet raja zombie
  px(ctx, 86, 74, 44, 60, '#12200f')
  px(ctx, 96, 50, 24, 26, '#12200f')
  px(ctx, 90, 40, 36, 11, '#8a6a1a')
  for (const cx of [92, 104, 116]) px(ctx, cx, 33, 7, 9, '#8a6a1a')
  px(ctx, 101, 58, 5, 4, '#ff3a2a')
  px(ctx, 111, 58, 5, 4, '#ff3a2a')
}

const SCENES: ((ctx: CanvasRenderingContext2D) => void)[] = [
  bab1, bab2, bab3, bab4, bab5, bab6, bab7, bab8,
]

export const storyBgKey = (chapterIndex: number) => `storybg_gen_${chapterIndex}`

// Bikin background procedural buat satu bab. Balikin key texture-nya.
export function ensureStoryBg(scene: Phaser.Scene, chapterIndex: number): string {
  const key = storyBgKey(chapterIndex)
  if (scene.textures.exists(key)) return key
  const draw = SCENES[chapterIndex] ?? SCENES[0]
  const canvas = scene.textures.createCanvas(key, W, H)
  if (!canvas) return key
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  draw(ctx)
  canvas.refresh()
  return key
}

export const STORY_BG_W = W
export const STORY_BG_H = H
