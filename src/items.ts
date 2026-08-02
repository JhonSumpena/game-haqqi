import Phaser from 'phaser'
import { DISPLAY_TILE } from './config'
import { MAP_COLS, MAP_ROWS, ROAD_MASK, BUILDINGS } from './maps/jagakarsa_layout'

// Item healing jalanan Jakarta — semua +1 HP
export interface ItemType {
  id: string
  name: string
  heal: number
  color: number
  weight: number
}

export const ITEM_TYPES: ItemType[] = [
  { id: 'cimol', name: 'Gerobak Cimol', heal: 1, color: 0xff6b6b, weight: 1 },
  { id: 'esteler', name: 'Es Teler', heal: 1, color: 0x4ecdc4, weight: 1 },
  { id: 'nasuduk', name: 'Nasi Uduk', heal: 1, color: 0xf9c74f, weight: 1 },
  { id: 'sate', name: 'Sate', heal: 1, color: 0xe07a5f, weight: 1 },
  { id: 'bakso', name: 'Bakso', heal: 1, color: 0x8d99ae, weight: 1 },
  // Heal lebih besar — biar ga gampang mati
  { id: 'pecel', name: 'Pecel Lele', heal: 2, color: 0xd4a373, weight: 0.7 },
  { id: 'sotobetawi', name: 'Soto Betawi', heal: 2, color: 0xf4a261, weight: 0.7 },
  { id: 'sopbuntut', name: 'Sop Buntut', heal: 3, color: 0xb5651d, weight: 0.4 },
  { id: 'rujak', name: 'Rujak', heal: 1, color: 0xe63946, weight: 0.8 },
]

// Gambar sprite item procedural (fallback tanpa asset PNG eksternal)
// Dipanggil di BootScene.create — bikin texture canvas per item
export function generateItemTextures(scene: Phaser.Scene) {
  // Guard: kalau texture uda ada (HMR reload), skip biar ga dobel
  if (scene.textures.exists('item_cimol')) return
  const size = 16
  for (const it of ITEM_TYPES) {
    const canvas = scene.textures.createCanvas(`item_${it.id}`, size, size)
    if (!canvas) continue
    const ctx = canvas.getContext()

    // Badan bulat (mangkok/gerobak)
    ctx.fillStyle = `#${it.color.toString(16).padStart(6, '0')}`
    ctx.beginPath()
    ctx.arc(8, 8, 6.5, 0, Math.PI * 2)
    ctx.fill()
    // outline
    ctx.strokeStyle = '#3a2a1a'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // Detail per item
    if (it.id === 'cimol') {
      // bola-bola cimol
      ctx.fillStyle = '#ffd93d'
      for (const [cx, cy] of [[5, 5], [11, 5], [8, 10], [5, 11], [11, 11]] as const) {
        ctx.beginPath()
        ctx.arc(cx, cy, 2, 0, Math.PI * 2)
        ctx.fill()
      }
      // tusuk
      ctx.strokeStyle = '#8b5a2b'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(8, 12)
      ctx.lineTo(8, 16)
      ctx.stroke()
    } else if (it.id === 'esteler') {
      // gelas + sedotan
      ctx.fillStyle = '#f4a261'
      ctx.fillRect(4, 3, 8, 12)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(4, 3, 8, 3)
      ctx.strokeStyle = '#e63946'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(6, 1)
      ctx.lineTo(8, 4)
      ctx.stroke()
    } else if (it.id === 'nasuduk') {
      // daun pisang kerucut
      ctx.fillStyle = '#2d6a4f'
      ctx.beginPath()
      ctx.moveTo(8, 1)
      ctx.lineTo(14, 13)
      ctx.lineTo(2, 13)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#1b4332'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.fillStyle = '#f9c74f'
      ctx.beginPath()
      ctx.arc(8, 9, 2.5, 0, Math.PI * 2)
      ctx.fill()
    } else if (it.id === 'sate') {
      // tusuk sate
      ctx.strokeStyle = '#8b5a2b'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(2, 14)
      ctx.lineTo(14, 2)
      ctx.stroke()
      ctx.fillStyle = '#e07a5f'
      for (const [cx, cy] of [[5, 11], [8, 8], [11, 5]] as const) {
        ctx.beginPath()
        ctx.arc(cx, cy, 2, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (it.id === 'bakso') {
      // kuah
      ctx.fillStyle = '#f4a261'
      ctx.beginPath()
      ctx.arc(8, 8, 5.5, 0, Math.PI * 2)
      ctx.fill()
      // bakso
      ctx.fillStyle = '#d4a373'
      for (const [cx, cy] of [[5, 5], [8, 6], [11, 5], [6, 9], [10, 9]] as const) {
        ctx.beginPath()
        ctx.arc(cx, cy, 2.4, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (it.id === 'pecel') {
      // piring + sambal kacang + lele
      ctx.fillStyle = '#e8e0d0'
      ctx.beginPath()
      ctx.ellipse(8, 10, 6, 3.5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#b0a890'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.fillStyle = '#a05a2c'
      ctx.beginPath()
      ctx.arc(8, 8, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#f9c74f'
      ctx.beginPath()
      ctx.arc(6, 6, 1.5, 0, Math.PI * 2)
      ctx.fill()
    } else if (it.id === 'sotobetawi') {
      // mangkok kuah kuning + daging
      ctx.fillStyle = '#f4a261'
      ctx.beginPath()
      ctx.arc(8, 9, 6, 0, Math.PI)
      ctx.fill()
      ctx.strokeStyle = '#8b5a2b'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.fillStyle = '#e9c46a'
      ctx.fillRect(3, 8, 10, 3)
      ctx.fillStyle = '#d4a373'
      ctx.beginPath()
      ctx.arc(6, 6, 2, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(10, 6, 2, 0, Math.PI * 2)
      ctx.fill()
    } else if (it.id === 'sopbuntut') {
      // mangkok + tulang buntut
      ctx.fillStyle = '#8b5a2b'
      ctx.beginPath()
      ctx.arc(8, 9, 6, 0, Math.PI)
      ctx.fill()
      ctx.strokeStyle = '#5c3414'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.fillStyle = '#e9c46a'
      ctx.fillRect(3, 8, 10, 3)
      ctx.strokeStyle = '#e8e0c8'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(5, 3)
      ctx.quadraticCurveTo(8, 7, 11, 3)
      ctx.stroke()
      ctx.fillStyle = '#e8e0c8'
      ctx.beginPath()
      ctx.arc(5, 3, 1.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(11, 3, 1.5, 0, Math.PI * 2)
      ctx.fill()
    } else if (it.id === 'rujak') {
      // mangkok + buah campur
      ctx.fillStyle = '#e63946'
      ctx.beginPath()
      ctx.arc(8, 9, 6, 0, Math.PI)
      ctx.fill()
      ctx.strokeStyle = '#7a2e2e'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.fillStyle = '#f9c74f'
      ctx.fillRect(3, 8, 10, 3)
      ctx.fillStyle = '#2a9d8f'
      ctx.fillRect(5, 5, 3, 2)
      ctx.fillStyle = '#e9c46a'
      ctx.fillRect(9, 4, 3, 3)
    }

    canvas.refresh()
    scene.textures.addSpriteSheet(`item_${it.id}`, canvas, { frameWidth: size, frameHeight: size })
  }
}

// Cek tile valid untuk spawn item: jalan & bukan dekat spawn/exit & bukan di dalam bangunan
function canSpawnItem(tx: number, ty: number, spawn: { x: number; y: number }, exit: { x: number; y: number }): boolean {
  if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return false
  if (ROAD_MASK[ty * MAP_COLS + tx] !== '1') return false
  // Item nyangkut di bangunan kalau tile ketutup building rect — cek overlap
  const insideBuilding = BUILDINGS.some((b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h)
  if (insideBuilding) return false
  const dxs = Math.abs(tx - spawn.x)
  const dys = Math.abs(ty - spawn.y)
  const dxe = Math.abs(tx - exit.x)
  const dye = Math.abs(ty - exit.y)
  // Minimal 3 tile dari spawn & exit
  return dxs + dys > 6 && dxe + dye > 6
}

// Spawn item di road tiles valid, jauh dari spawn/exit
export function spawnItems(
  scene: Phaser.Scene,
  count: number,
  spawn: { x: number; y: number },
  exit: { x: number; y: number }
): Phaser.GameObjects.Image[] {
  const items: Phaser.GameObjects.Image[] = []
  const spawnTx = Math.floor(spawn.x / DISPLAY_TILE)
  const spawnTy = Math.floor(spawn.y / DISPLAY_TILE)
  const exitTx = Math.floor(exit.x / DISPLAY_TILE)
  const exitTy = Math.floor(exit.y / DISPLAY_TILE)

  const candidates: { tx: number; ty: number }[] = []
  for (let ty = 0; ty < MAP_ROWS; ty++) {
    for (let tx = 0; tx < MAP_COLS; tx++) {
      if (canSpawnItem(tx, ty, { x: spawnTx, y: spawnTy }, { x: exitTx, y: exitTy })) {
        candidates.push({ tx, ty })
      }
    }
  }

  // Acak kandidat, ambil count
  Phaser.Utils.Array.Shuffle(candidates)
  for (let i = 0; i < Math.min(count, candidates.length); i++) {
    const c = candidates[i]
    const itemType = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)]
    const x = c.tx * DISPLAY_TILE + DISPLAY_TILE / 2
    const y = c.ty * DISPLAY_TILE + DISPLAY_TILE / 2
    const img = scene.add.image(x, y, `item_${itemType.id}`)
    img.setScale(DISPLAY_TILE / 16)
    img.setDepth(7)
    img.setData('itemType', itemType.id)
    img.setData('heal', itemType.heal)
    img.setData('baseY', y)
    items.push(img)
  }
  return items
}

// Koin emas — texture 10x10: lingkaran emas + simbol ₪
export function generateCoinTexture(scene: Phaser.Scene) {
  if (scene.textures.exists('coin')) return
  const size = 10
  const canvas = scene.textures.createCanvas('coin', size, size)
  if (!canvas) return
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  // Lingkaran luar
  ctx.fillStyle = '#c9a227'
  ctx.beginPath()
  ctx.arc(5, 5, 4.5, 0, Math.PI * 2)
  ctx.fill()
  // Kilau
  ctx.fillStyle = '#f1c40f'
  ctx.beginPath()
  ctx.arc(4, 4, 3, 0, Math.PI * 2)
  ctx.fill()
  // Simbol Ⱡ
  ctx.fillStyle = '#8a6d1a'
  ctx.font = 'bold 8px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('R', 5, 5.5)
  canvas.refresh()
  scene.textures.addSpriteSheet('coin', canvas, { frameWidth: size, frameHeight: size })
}

// Drop koin di posisi zombie mati — overlap player → +gold
export function dropCoins(
  scene: Phaser.Scene,
  x: number,
  y: number,
  count: number
): Phaser.Physics.Arcade.Image[] {
  const coins: Phaser.Physics.Arcade.Image[] = []
  for (let i = 0; i < count; i++) {
    const c = scene.physics.add.image(x + Phaser.Math.Between(-10, 10), y + Phaser.Math.Between(-10, 10), 'coin')
    c.setScale(1.4)
    c.setDepth(7)
    c.setData('gold', 1)
    // Efek lompat kecil — lalu berhenti (drag), ga dikejar-kejar
    c.setVelocity(Phaser.Math.Between(-60, 60), Phaser.Math.Between(-120, -40))
    scene.physics.add.existing(c)
    const body = c.body as Phaser.Physics.Arcade.Body
    body.setBounce(0.4)
    body.setDrag(350, 350)
    body.setCollideWorldBounds(true)
    // Koin ga nabrak dinding — ghost
    body.checkCollision.none = true
    coins.push(c)
  }
  return coins
}

// ===== Chest harta karun =====
// Peti kayu 16x16: badan coklat, papan, kunci emas, outline gelap
export function generateChestTexture(scene: Phaser.Scene) {
  if (scene.textures.exists('chest')) return
  const size = 16
  const canvas = scene.textures.createCanvas('chest', size, size)
  if (!canvas) return
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  // Badan peti
  ctx.fillStyle = '#7a4a22'
  ctx.fillRect(2, 6, 12, 8)
  // Papan atas (tutup)
  ctx.fillStyle = '#8b5a2b'
  ctx.fillRect(1, 3, 14, 4)
  // Outline
  ctx.strokeStyle = '#3a2a1a'
  ctx.lineWidth = 1
  ctx.strokeRect(1.5, 2.5, 13, 11)
  // Papan horizontal
  ctx.fillStyle = '#5a3518'
  ctx.fillRect(2, 10, 12, 1)
  // Kunci emas
  ctx.fillStyle = '#f1c40f'
  ctx.fillRect(7, 5, 2, 4)
  ctx.fillRect(6, 9, 4, 1)
  // Kilau
  ctx.fillStyle = '#fff2a8'
  ctx.fillRect(7, 5, 1, 1)
  canvas.refresh()
}

// Chest random di road tiles — jauh dari spawn/exit
export function spawnChests(
  scene: Phaser.Scene,
  count: number,
  spawn: { x: number; y: number },
  exit: { x: number; y: number }
): Phaser.GameObjects.Image[] {
  const chests: Phaser.GameObjects.Image[] = []
  // Texture chest wajib ada — generate dulu kalo belum (bug: chest invisible)
  generateChestTexture(scene)
  const spawnTx = Math.floor(spawn.x / DISPLAY_TILE)
  const spawnTy = Math.floor(spawn.y / DISPLAY_TILE)
  const exitTx = Math.floor(exit.x / DISPLAY_TILE)
  const exitTy = Math.floor(exit.y / DISPLAY_TILE)

  const candidates: { tx: number; ty: number }[] = []
  for (let ty = 0; ty < MAP_ROWS; ty++) {
    for (let tx = 0; tx < MAP_COLS; tx++) {
      if (canSpawnItem(tx, ty, { x: spawnTx, y: spawnTy }, { x: exitTx, y: exitTy })) {
        candidates.push({ tx, ty })
      }
    }
  }

  Phaser.Utils.Array.Shuffle(candidates)
  for (let i = 0; i < Math.min(count, candidates.length); i++) {
    const c = candidates[i]
    const x = c.tx * DISPLAY_TILE + DISPLAY_TILE / 2
    const y = c.ty * DISPLAY_TILE + DISPLAY_TILE / 2
    const img = scene.add.image(x, y, 'chest')
    img.setScale(DISPLAY_TILE / 16)
    img.setDepth(7)
    img.setData('chest', true)
    img.setData('opened', false)
    chests.push(img)
  }
  return chests
}
