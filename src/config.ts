// Konfigurasi global game

export const TILE_SIZE = 16
export const TILE_SCALE = 3 // tampil 48px per tile (kartun, gede, mobile friendly)
export const DISPLAY_TILE = TILE_SIZE * TILE_SCALE

export const MAP_COLS = 37 // tilemap_packed.png
export const MAP_ROWS = 28

// Senjata — upgrade permanen per bab
export interface Weapon {
  id: string
  name: string
  damage: number
  range: number
  color: number
}

export const WEAPONS: Record<string, Weapon> = {
  stick: { id: 'stick', name: 'Kayu Tajam', damage: 1, range: 48, color: 0x8b5a2b },
  police: { id: 'police', name: 'Senjata Polisi', damage: 2, range: 60, color: 0x3a3a6a },
  bat: { id: 'bat', name: 'Stik Bisbol', damage: 3, range: 64, color: 0xc0392b },
}

// Armor — kurangi damage zombie masuk (reduction = % dikurangi, min 1)
export interface Armor {
  id: string
  name: string
  reduction: number
  color: number
  price: number
}

export const ARMORS: Armor[] = [
  { id: 'none', name: 'Tanpa Armor', reduction: 0, color: 0x888888, price: 0 },
  { id: 'rompi', name: 'Rompi Polisi', reduction: 0.25, color: 0x2c3e6b, price: 30 },
  { id: 'jaket', name: 'Jaket Kulit', reduction: 0.4, color: 0x5a3a2a, price: 60 },
  { id: 'besi', name: 'Baju Zirah', reduction: 0.55, color: 0x9aa5b1, price: 120 },
]

// Kosmetik superhero — ubah tampilan hero (digambar procedural, aman copyright)
export interface Cosmetic {
  id: string
  name: string
  price: number
  shirt: string
  pants: string
  cape?: string
  helmet?: string
  mask?: string
  emblem?: string
}

export const COSMETICS: Cosmetic[] = [
  { id: 'super', name: 'Kostum Merah-Biru', price: 40, shirt: '#1e3a8a', pants: '#c0392b', cape: '#c0392b', emblem: '#f1c40f' },
  { id: 'bat', name: 'Ksatria Malam', price: 40, shirt: '#1a1a2e', pants: '#2c2c3e', cape: '#2c2c3e', mask: '#111111' },
  { id: 'spider', name: 'Laba-laba Merah', price: 50, shirt: '#c0392b', pants: '#1a3a8a', mask: '#c0392b' },
  { id: 'iron', name: 'Baju Besi Emas', price: 60, shirt: '#b8860b', pants: '#8b0000', helmet: '#b8860b' },
  { id: 'captain', name: 'Kapten Bintang', price: 50, shirt: '#1e3a8a', pants: '#2c2c3e', emblem: '#f1c40f', mask: '#1e3a8a' },
  { id: 'ninja', name: 'Ninja Bayangan', price: 40, shirt: '#222222', pants: '#333333', mask: '#111111' },
]

// XP curve: level 1→2 butuh 20, 9→10 butuh 180
export const LEVEL_XP = (level: number) => level * 20

// Karakter
export interface Hero {
  id: string
  name: string
  hp: number
  damage: number
  speed: number
  color: number
  unlockedChapter: number
}

export const HEROES: Hero[] = [
  { id: 'haqi', name: 'Haqi', hp: 5, damage: 1, speed: 170, color: 0x3498db, unlockedChapter: 0 },
  { id: 'nafis', name: 'Nafis', hp: 4, damage: 1, speed: 160, color: 0x2ecc71, unlockedChapter: 3 },
  { id: 'shaka', name: 'Shaka', hp: 4, damage: 1, speed: 160, color: 0xe67e22, unlockedChapter: 7 },
]

// Lokasi per bab (setting Jakarta)
export interface ChapterLocation {
  chapter: number
  name: string
  theme: 'gang' | 'taman' | 'rumah' | 'jalan' | 'polisi' | 'sarang'
  // Koordinat tile spawn & exit — override SPAWN_POINT/EXIT_POINT global biar
  // alur map cocok sama cerita (Bab 1: mulai dari ngaji, selesai di rumah Haqi)
  spawn?: { x: number; y: number }
  exit?: { x: number; y: number }
  // Label tujuan bab (mis. 'Rumah Haqi') — ditampilkan di pintu keluar
  goal?: string
}

export const LOCATIONS: ChapterLocation[] = [
  { chapter: 0, name: 'Gang Malam Jakarta', theme: 'gang', spawn: { x: 19, y: 30 }, exit: { x: 19, y: 34 }, goal: 'Rumah Haqi' },
  { chapter: 1, name: 'Taman Jakarta', theme: 'taman' },
  { chapter: 2, name: 'Rumah Haqi', theme: 'rumah' },
  { chapter: 3, name: 'Jalan Menuju Markas', theme: 'jalan' },
  { chapter: 4, name: 'Jalan Raya Sepi', theme: 'jalan' },
  { chapter: 5, name: 'Kantor Polisi', theme: 'polisi' },
  { chapter: 6, name: 'Sarang Zombie', theme: 'sarang' },
  { chapter: 7, name: 'Sarang Zombie — Boss!', theme: 'sarang' },
]

// Save data
// Field baru (xp/level/gold/armor/cosmetic/ownedCosmetics) optional —
// save lama ga punya, GameScene kasih default
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
export interface SaveData {
  chapter: number
  weaponId: string
  hp: number
  unlockedHeroes: string[]
  xp?: number
  level?: number
  gold?: number
  armorId?: string
  cosmeticId?: string
  ownedCosmetics?: string[]
}

export const SAVE_KEY = 'haqi_game_save_v1'

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    return raw ? (JSON.parse(raw) as SaveData) : null
  } catch {
    return null
  }
}

export function saveGame(data: SaveData) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data))
  } catch {
    // storage penuh / private mode — abaikan
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY)
  } catch {
    // ignore
  }
}
