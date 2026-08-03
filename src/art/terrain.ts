import Phaser from 'phaser'
import { tone, shade } from './palette'

// ===== Terrain & material bangunan HD 48x48 =====
// Sebelumnya tanah/rumput/atap pakai tile Kenney 16x16 yang di-stretch 3x —
// jadi buram & kotak-kotak di sebelah sprite 48px. Semua di sini digambar
// 48x48 native dan SEAMLESS (dipakai lewat tileSprite, jadi wajib nyambung
// di tepi — makanya semua gambar pakai wpx() yang otomatis bikin salinan
// di sisi seberang).

const S = 48

// Seeded PRNG biar hasilnya konsisten tiap load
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

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}

// Gambar dengan wrap — kalau kelewat tepi, salinannya muncul di sisi seberang.
// Ini yang bikin texture nyambung waktu di-tile.
function wpx(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c
  for (const dx of [0, -S, S]) {
    for (const dy of [0, -S, S]) {
      const nx = x + dx
      const ny = y + dy
      if (nx > S || ny > S || nx + w < 0 || ny + h < 0) continue
      ctx.fillRect(nx, ny, w, h)
    }
  }
}

// Noise dasar per-pixel — bikin permukaan ga rata datar
function grain(ctx: CanvasRenderingContext2D, hex: string, amt: number, seed: number) {
  const { r, g, b } = { r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) }
  const rnd = rng(seed)
  const img = ctx.createImageData(S, S)
  for (let i = 0; i < S * S; i++) {
    const n = (rnd() - 0.5) * amt
    img.data[i * 4] = Math.max(0, Math.min(255, r + n))
    img.data[i * 4 + 1] = Math.max(0, Math.min(255, g + n))
    img.data[i * 4 + 2] = Math.max(0, Math.min(255, b + n))
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
}

function makeTile(scene: Phaser.Scene, key: string, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return
  const canvas = scene.textures.createCanvas(key, S, S)
  if (!canvas) return
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  draw(ctx)
  canvas.refresh()
}

// ---- Rumput: helai tegak + bunga kecil ----
function grass(ctx: CanvasRenderingContext2D, base: string, seed: number, dry = false) {
  grain(ctx, base, 14, seed)
  const r = rng(seed + 91)
  // Bercak gelap/terang (ga rata)
  for (let i = 0; i < 14; i++) {
    const x = r() * S
    const y = r() * S
    const w = 4 + r() * 9
    wpx(ctx, x, y, w, 2 + r() * 4, shade(base, r() < 0.5 ? -0.16 : 0.13))
  }
  // Helai rumput
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(r() * S)
    const y = Math.floor(r() * S)
    const h = 2 + Math.floor(r() * 4)
    wpx(ctx, x, y, 1, h, shade(base, r() < 0.5 ? 0.3 : -0.28))
    if (r() < 0.3) wpx(ctx, x + 1, y + 1, 1, h - 1, shade(base, -0.2))
  }
  // Bunga liar / batu kecil
  const spots = dry ? ['#8a7a52', '#6b5f3f'] : ['#f2e06a', '#ffffff', '#e88ab0']
  for (let i = 0; i < 7; i++) {
    const x = r() * S
    const y = r() * S
    wpx(ctx, x, y, 2, 2, spots[Math.floor(r() * spots.length)])
  }
}

// ---- Tanah: kerikil + retak ----
function dirt(ctx: CanvasRenderingContext2D, base: string, seed: number) {
  grain(ctx, base, 18, seed)
  const r = rng(seed + 41)
  for (let i = 0; i < 12; i++) {
    wpx(ctx, r() * S, r() * S, 5 + r() * 10, 3 + r() * 6, shade(base, r() < 0.5 ? -0.18 : 0.12))
  }
  // Kerikil
  for (let i = 0; i < 26; i++) {
    const x = r() * S
    const y = r() * S
    const sz = 1 + Math.floor(r() * 2)
    wpx(ctx, x, y, sz + 1, sz, shade(base, -0.35))
    wpx(ctx, x, y, 1, 1, shade(base, 0.35))
  }
  // Retakan
  for (let c = 0; c < 3; c++) {
    let x = r() * S
    let y = r() * S
    for (let i = 0; i < 10 + r() * 8; i++) {
      x += r() * 3 - 1
      y += r() * 3 - 1
      wpx(ctx, x, y, 1, 1, shade(base, -0.45))
    }
  }
}

// ---- Trotoar / paving block: grid ubin + nat ----
function paving(ctx: CanvasRenderingContext2D, base: string, seed: number) {
  grain(ctx, base, 10, seed)
  const r = rng(seed + 17)
  const cell = 12 // 48 / 12 = 4 ubin, pas jadi seamless
  for (let gy = 0; gy < S; gy += cell) {
    // Baris ganjil digeser setengah — pola bata
    const off = (gy / cell) % 2 === 0 ? 0 : cell / 2
    for (let gx = -cell; gx < S; gx += cell) {
      const x = gx + off
      // Variasi warna tiap ubin
      wpx(ctx, x + 1, gy + 1, cell - 2, cell - 2, shade(base, (r() - 0.5) * 0.18))
      // Highlight atas-kiri, bayangan bawah-kanan
      wpx(ctx, x + 1, gy + 1, cell - 2, 1, shade(base, 0.22))
      wpx(ctx, x + 1, gy + cell - 2, cell - 2, 1, shade(base, -0.22))
    }
  }
  // Nat gelap
  for (let gy = 0; gy < S; gy += cell) wpx(ctx, 0, gy, S, 1, shade(base, -0.4))
  for (let gy = 0; gy < S; gy += cell) {
    const off = (gy / cell) % 2 === 0 ? 0 : cell / 2
    for (let gx = -cell; gx < S; gx += cell) wpx(ctx, gx + off, gy, 1, cell, shade(base, -0.4))
  }
}

// ---- Genteng tanah liat: baris melengkung tumpang tindih ----
function genteng(ctx: CanvasRenderingContext2D, base: string, seed: number) {
  grain(ctx, base, 12, seed)
  const r = rng(seed + 61)
  const rowH = 12 // 48/12 = 4 baris
  const tileW = 12 // 48/12 = 4 kolom
  for (let gy = 0; gy < S; gy += rowH) {
    const off = (gy / rowH) % 2 === 0 ? 0 : tileW / 2
    for (let gx = -tileW; gx < S; gx += tileW) {
      const x = gx + off
      const v = shade(base, (r() - 0.5) * 0.22)
      // Badan genteng
      wpx(ctx, x + 1, gy + 2, tileW - 2, rowH - 3, v)
      // Lengkungan atas (highlight)
      wpx(ctx, x + 1, gy + 2, tileW - 2, 2, shade(base, 0.28))
      // Alur cekung di tengah
      wpx(ctx, x + tileW / 2 - 1, gy + 3, 2, rowH - 5, shade(base, -0.22))
      // Bayangan tumpang tindih di bawah
      wpx(ctx, x, gy + rowH - 2, tileW, 2, shade(base, -0.42))
    }
  }
}

// ---- Seng gelombang: rusuk vertikal + karat ----
function seng(ctx: CanvasRenderingContext2D, base: string, seed: number) {
  grain(ctx, base, 10, seed)
  const r = rng(seed + 23)
  const period = 8 // 48/8 = 6 gelombang
  for (let x = 0; x < S; x += period) {
    wpx(ctx, x, 0, 2, S, shade(base, 0.26))
    wpx(ctx, x + 3, 0, 2, S, shade(base, -0.26))
    wpx(ctx, x + 5, 0, 1, S, shade(base, -0.12))
  }
  // Sambungan horizontal
  wpx(ctx, 0, 23, S, 2, shade(base, -0.35))
  wpx(ctx, 0, 25, S, 1, shade(base, 0.15))
  // Karat
  for (let i = 0; i < 10; i++) {
    const x = r() * S
    const y = r() * S
    wpx(ctx, x, y, 2 + r() * 5, 1 + r() * 3, `rgba(150,80,40,${0.25 + r() * 0.35})`)
  }
}

// ---- Beton: pelat + noda + retak ----
function beton(ctx: CanvasRenderingContext2D, base: string, seed: number) {
  grain(ctx, base, 12, seed)
  const r = rng(seed + 77)
  // Garis pelat
  wpx(ctx, 0, 24, S, 1, shade(base, -0.3))
  wpx(ctx, 24, 0, 1, S, shade(base, -0.3))
  // Noda air
  for (let i = 0; i < 8; i++) {
    wpx(ctx, r() * S, r() * S, 4 + r() * 10, 3 + r() * 7, shade(base, -0.12))
  }
  // Retak halus
  for (let c = 0; c < 2; c++) {
    let x = r() * S
    let y = r() * S
    for (let i = 0; i < 14; i++) {
      x += r() * 3 - 1
      y += r() * 3 - 1
      wpx(ctx, x, y, 1, 1, shade(base, -0.4))
    }
  }
}

// ===== Pohon & semak — sprite, bukan tile =====
const TREE = 64

function makeSprite(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return
  const canvas = scene.textures.createCanvas(key, w, h)
  if (!canvas) return
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  draw(ctx)
  canvas.refresh()
}

// Rimbun daun = banyak gumpalan, bukan satu lingkaran polos
function canopy(ctx: CanvasRenderingContext2D, cx: number, cy: number, rad: number, hex: string, seed: number) {
  const t = tone(hex)
  const r = rng(seed)
  const blobs: [number, number, number][] = []
  for (let i = 0; i < 13; i++) {
    const ang = r() * Math.PI * 2
    const dist = r() * rad * 0.62
    blobs.push([cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 0.82, rad * (0.34 + r() * 0.3)])
  }
  // Outline
  for (const [bx, by, br] of blobs) {
    ctx.fillStyle = t.out
    ctx.beginPath()
    ctx.arc(bx, by, br + 1.5, 0, Math.PI * 2)
    ctx.fill()
  }
  // Isi
  for (const [bx, by, br] of blobs) {
    ctx.fillStyle = t.base
    ctx.beginPath()
    ctx.arc(bx, by, br, 0, Math.PI * 2)
    ctx.fill()
  }
  // Bayangan bawah-kanan
  for (const [bx, by, br] of blobs) {
    if (by < cy) continue
    ctx.fillStyle = t.dark
    ctx.beginPath()
    ctx.arc(bx + br * 0.2, by + br * 0.28, br * 0.62, 0, Math.PI * 2)
    ctx.fill()
  }
  // Cahaya kiri-atas
  for (const [bx, by, br] of blobs) {
    if (by > cy) continue
    ctx.fillStyle = t.light
    ctx.beginPath()
    ctx.arc(bx - br * 0.22, by - br * 0.26, br * 0.44, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawTree(ctx: CanvasRenderingContext2D, leaf: string, seed: number, bare = false) {
  const bark = tone('#5a3d22')
  ctx.fillStyle = 'rgba(0,0,0,0.26)'
  ctx.beginPath()
  ctx.ellipse(32, 58, 15, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()
  // Batang
  px(ctx, 28, 32, 8, 26, bark.out)
  px(ctx, 29, 32, 6, 25, bark.base)
  px(ctx, 29, 32, 2, 25, bark.light)
  px(ctx, 34, 34, 1, 22, bark.dark)
  // Akar menyembul
  px(ctx, 25, 54, 4, 4, bark.out)
  px(ctx, 35, 54, 4, 4, bark.out)
  // Cabang
  px(ctx, 22, 34, 7, 3, bark.out)
  px(ctx, 35, 30, 7, 3, bark.out)
  if (bare) {
    // Pohon kering — ranting tanpa daun
    const r = rng(seed)
    for (let i = 0; i < 9; i++) {
      const x = 32 + (r() - 0.5) * 28
      const y = 14 + r() * 20
      px(ctx, x, y, 2, 6 + r() * 8, bark.dark)
      px(ctx, x - 3, y, 6, 2, bark.out)
    }
    return
  }
  canopy(ctx, 32, 22, 22, leaf, seed)
}

function drawBush(ctx: CanvasRenderingContext2D, leaf: string, seed: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  ctx.beginPath()
  ctx.ellipse(24, 40, 13, 3.5, 0, 0, Math.PI * 2)
  ctx.fill()
  canopy(ctx, 24, 26, 15, leaf, seed)
  // Ranting bawah
  px(ctx, 22, 36, 2, 5, '#4a3320')
  px(ctx, 27, 37, 2, 4, '#4a3320')
}

// ===== Entry point =====
export const TERRAIN_GRASS = ['ter_grass_0', 'ter_grass_1']
export const TERRAIN_DIRT = ['ter_dirt_0', 'ter_dirt_1']
export const TERRAIN_PAVING = ['ter_paving_0']
export const ROOF_GENTENG = ['roof_genteng_red', 'roof_genteng_brown', 'roof_genteng_blue']
export const ROOF_SENG = ['roof_seng']
export const ROOF_BETON = ['roof_beton']
export const TREE_KEYS = ['ter_tree_0', 'ter_tree_1']
export const BUSH_KEYS = ['ter_bush_0']

export function generateTerrainTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('ter_grass_0')) return

  makeTile(scene, 'ter_grass_0', (c) => grass(c, '#4e7f3e', 11))
  makeTile(scene, 'ter_grass_1', (c) => grass(c, '#5a8a45', 29))
  makeTile(scene, 'ter_grass_dry', (c) => grass(c, '#7a7a42', 47, true))
  makeTile(scene, 'ter_dirt_0', (c) => dirt(c, '#7a5c3a', 13))
  makeTile(scene, 'ter_dirt_1', (c) => dirt(c, '#6b4f30', 31))
  makeTile(scene, 'ter_paving_0', (c) => paving(c, '#9a9a94', 19))

  makeTile(scene, 'roof_genteng_red', (c) => genteng(c, '#a8452e', 23))
  makeTile(scene, 'roof_genteng_brown', (c) => genteng(c, '#8a5a35', 37))
  makeTile(scene, 'roof_genteng_blue', (c) => genteng(c, '#3f5f8a', 53))
  makeTile(scene, 'roof_seng', (c) => seng(c, '#8d949c', 67))
  makeTile(scene, 'roof_beton', (c) => beton(c, '#9a9a92', 71))

  makeSprite(scene, 'ter_tree_0', TREE, TREE, (c) => drawTree(c, '#3f7a35', 101))
  makeSprite(scene, 'ter_tree_1', TREE, TREE, (c) => drawTree(c, '#4f8f3f', 137))
  makeSprite(scene, 'ter_tree_dark', TREE, TREE, (c) => drawTree(c, '#3a4a30', 149, true))
  makeSprite(scene, 'ter_bush_0', 48, 48, (c) => drawBush(c, '#46873a', 173))
}
