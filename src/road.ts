import Phaser from 'phaser'

// Road texture procedural 48x48 — aspal dengan noise halus, retakan, lubang,
// bercak oli. Bukan tile flat kotak2. Variasi: 4 aspal + 2 gelap + 1 tanah.
// Seeded random biar konsisten antar load.

const SIZE = 48

// Seeded PRNG (mulberry32) — deterministic per key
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

function makeRoad(
  scene: Phaser.Scene,
  key: string,
  seed: number,
  opts: { base: string; dark: string; cracks: number; potholes: number; oil: number }
) {
  if (scene.textures.exists(key)) return
  const canvas = scene.textures.createCanvas(key, SIZE, SIZE)
  if (!canvas) return
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  const r = rng(seed)

  // Parse hex color
  const parse = (hex: string) => {
    const n = parseInt(hex.slice(1), 16)
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
  }
  const base = parse(opts.base)
  const dark = parse(opts.dark)

  // Base asphalt + noise per pixel (grain halus, bukan blok)
  const img = ctx.createImageData(SIZE, SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      // Noise halus ±6 per channel
      const n = (r() - 0.5) * 12
      // Bercak gelap besar (aspal lama)
      const blob = Math.sin(x * 0.35 + seed) * Math.cos(y * 0.3 + seed * 0.7)
      const blobAmt = blob > 0.75 ? -8 : blob < -0.75 ? 6 : 0
      const i = (y * SIZE + x) * 4
      img.data[i] = Math.max(0, Math.min(255, base.r + n + blobAmt))
      img.data[i + 1] = Math.max(0, Math.min(255, base.g + n + blobAmt))
      img.data[i + 2] = Math.max(0, Math.min(255, base.b + n + blobAmt))
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)

  // Retakan — garis tipis gelap melengkung
  for (let c = 0; c < opts.cracks; c++) {
    let x = Math.floor(r() * SIZE)
    let y = Math.floor(r() * SIZE)
    const len = 8 + Math.floor(r() * 14)
    ctx.strokeStyle = `rgb(${dark.r},${dark.g},${dark.b})`
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let i = 0; i < len; i++) {
      x += Math.floor(r() * 3) - 1
      y += Math.floor(r() * 3) - 1
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  // Lubang — lingkaran gelap dengan pinggir
  for (let p = 0; p < opts.potholes; p++) {
    const x = Math.floor(r() * (SIZE - 8)) + 4
    const y = Math.floor(r() * (SIZE - 8)) + 4
    const rad = 2 + Math.floor(r() * 3)
    ctx.fillStyle = `rgba(${dark.r},${dark.g},${dark.b},0.85)`
    ctx.beginPath()
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = `rgba(${dark.r},${dark.g},${dark.b},0.4)`
    ctx.beginPath()
    ctx.arc(x, y, rad + 1, 0, Math.PI * 2)
    ctx.fill()
  }

  // Bercak oli — gelap glossy
  for (let o = 0; o < opts.oil; o++) {
    const x = Math.floor(r() * (SIZE - 12)) + 6
    const y = Math.floor(r() * (SIZE - 12)) + 6
    ctx.fillStyle = 'rgba(20,20,25,0.35)'
    ctx.beginPath()
    ctx.ellipse(x, y, 4 + r() * 3, 2 + r() * 2, r() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
  }

  canvas.refresh()
  scene.textures.addSpriteSheet(key, canvas, { frameWidth: SIZE, frameHeight: SIZE })
}

export function generateRoadTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('road_0')) return
  // Aspal normal — 4 varian
  makeRoad(scene, 'road_0', 11, { base: '#3d4045', dark: '#2a2c30', cracks: 4, potholes: 2, oil: 2 })
  makeRoad(scene, 'road_1', 23, { base: '#404348', dark: '#2c2e33', cracks: 6, potholes: 3, oil: 3 })
  makeRoad(scene, 'road_2', 37, { base: '#3a3d42', dark: '#27292d', cracks: 3, potholes: 1, oil: 4 })
  makeRoad(scene, 'road_3', 51, { base: '#43464b', dark: '#2f3136', cracks: 5, potholes: 4, oil: 2 })
  // Aspal gelap (sarang zombie)
  makeRoad(scene, 'road_dark_0', 67, { base: '#2e3034', dark: '#1e2023', cracks: 6, potholes: 4, oil: 3 })
  makeRoad(scene, 'road_dark_1', 83, { base: '#33353a', dark: '#222428', cracks: 5, potholes: 3, oil: 4 })
  // Tanah/kering (variasi pinggir)
  makeRoad(scene, 'road_dirt', 97, { base: '#6b5a3e', dark: '#4a3e2a', cracks: 8, potholes: 5, oil: 0 })
}

export const ROAD_KEYS = ['road_0', 'road_1', 'road_2', 'road_3']
export const ROAD_DARK_KEYS = ['road_dark_0', 'road_dark_1']
