import Phaser from 'phaser'
import { DISPLAY_TILE } from './config'
import type { BuildingRect } from './maps/jagakarsa_layout'
import { generateFoodTextures, generateChestTextureHD, generateCoinTextureHD } from './art/food'

// Data map aktif — WAJIB dioper dari GameScene. Dulu modul ini import
// ROAD_MASK/BUILDINGS statis Jagakarsa langsung, jadi di mode adventure
// (map procedural, ukuran beda) item & chest divalidasi pakai peta yang salah:
// nyangkut di tembok, atau spawn di luar batas map.
export interface MapInfo {
  cols: number
  rows: number
  roadMask: string
  buildings: BuildingRect[]
}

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

// Sprite item digambar di art/food.ts (32x32 HD) — tiap makanan punya
// wadah sendiri, ga lagi bulet-bulet seragam
export function generateItemTextures(scene: Phaser.Scene) {
  generateFoodTextures(scene, ITEM_TYPES.map((t) => t.id))
}

// Cek tile valid untuk spawn item: jalan & bukan dekat spawn/exit & bukan di dalam bangunan
function canSpawnItem(
  tx: number,
  ty: number,
  spawn: { x: number; y: number },
  exit: { x: number; y: number },
  map: MapInfo
): boolean {
  if (tx < 0 || ty < 0 || tx >= map.cols || ty >= map.rows) return false
  if (map.roadMask[ty * map.cols + tx] !== '1') return false
  // Item nyangkut di bangunan kalau tile ketutup building rect — cek overlap
  const insideBuilding = map.buildings.some((b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h)
  if (insideBuilding) return false
  const dxs = Math.abs(tx - spawn.x)
  const dys = Math.abs(ty - spawn.y)
  const dxe = Math.abs(tx - exit.x)
  const dye = Math.abs(ty - exit.y)
  // Minimal 3 tile dari spawn & exit
  return dxs + dys > 6 && dxe + dye > 6
}

// Kumpulin semua tile yang layak ditaruhin item/chest — dipakai bareng
// spawnItems & spawnChests biar validasinya konsisten sama map aktif
function collectCandidates(
  spawn: { x: number; y: number },
  exit: { x: number; y: number },
  map: MapInfo
): { tx: number; ty: number }[] {
  const spawnTile = { x: Math.floor(spawn.x / DISPLAY_TILE), y: Math.floor(spawn.y / DISPLAY_TILE) }
  const exitTile = { x: Math.floor(exit.x / DISPLAY_TILE), y: Math.floor(exit.y / DISPLAY_TILE) }
  const candidates: { tx: number; ty: number }[] = []
  for (let ty = 0; ty < map.rows; ty++) {
    for (let tx = 0; tx < map.cols; tx++) {
      if (canSpawnItem(tx, ty, spawnTile, exitTile, map)) candidates.push({ tx, ty })
    }
  }
  return candidates
}

// Spawn item di road tiles valid, jauh dari spawn/exit
export function spawnItems(
  scene: Phaser.Scene,
  count: number,
  spawn: { x: number; y: number },
  exit: { x: number; y: number },
  map: MapInfo
): Phaser.GameObjects.Image[] {
  const items: Phaser.GameObjects.Image[] = []
  const candidates = collectCandidates(spawn, exit, map)

  // Acak kandidat, ambil count
  Phaser.Utils.Array.Shuffle(candidates)
  for (let i = 0; i < Math.min(count, candidates.length); i++) {
    const c = candidates[i]
    const itemType = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)]
    const x = c.tx * DISPLAY_TILE + DISPLAY_TILE / 2
    const y = c.ty * DISPLAY_TILE + DISPLAY_TILE / 2
    const img = scene.add.image(x, y, `item_${itemType.id}`)
    img.setScale(DISPLAY_TILE / 32)
    img.setDepth(7)
    img.setData('itemType', itemType.id)
    img.setData('heal', itemType.heal)
    img.setData('baseY', y)
    items.push(img)
  }
  return items
}

// Koin & peti versi HD ada di art/food.ts
export function generateCoinTexture(scene: Phaser.Scene) {
  generateCoinTextureHD(scene)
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
    c.setScale(DISPLAY_TILE / 44)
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
export function generateChestTexture(scene: Phaser.Scene) {
  generateChestTextureHD(scene)
}

// Chest random di road tiles — jauh dari spawn/exit
export function spawnChests(
  scene: Phaser.Scene,
  count: number,
  spawn: { x: number; y: number },
  exit: { x: number; y: number },
  map: MapInfo
): Phaser.GameObjects.Image[] {
  const chests: Phaser.GameObjects.Image[] = []
  // Texture chest wajib ada — generate dulu kalo belum (bug: chest invisible)
  generateChestTexture(scene)
  const candidates = collectCandidates(spawn, exit, map)

  Phaser.Utils.Array.Shuffle(candidates)
  for (let i = 0; i < Math.min(count, candidates.length); i++) {
    const c = candidates[i]
    const x = c.tx * DISPLAY_TILE + DISPLAY_TILE / 2
    const y = c.ty * DISPLAY_TILE + DISPLAY_TILE / 2
    const img = scene.add.image(x, y, 'chest')
    img.setScale(DISPLAY_TILE / 32)
    img.setDepth(7)
    img.setData('chest', true)
    img.setData('opened', false)
    chests.push(img)
  }
  return chests
}
