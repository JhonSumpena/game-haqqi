import Phaser from 'phaser'
import { DISPLAY_TILE } from './config'
import { MAP_COLS, MAP_ROWS, ROAD_MASK } from './maps/jagakarsa_layout'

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
    }

    canvas.refresh()
    scene.textures.addSpriteSheet(`item_${it.id}`, canvas, { frameWidth: size, frameHeight: size })
  }
}

// Cek tile valid untuk spawn item: jalan & bukan dekat spawn/exit
function canSpawnItem(tx: number, ty: number, spawn: { x: number; y: number }, exit: { x: number; y: number }): boolean {
  if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return false
  if (ROAD_MASK[ty * MAP_COLS + tx] !== '1') return false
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
