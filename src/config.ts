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
  katana: { id: 'katana', name: 'Katana Sakti', damage: 4, range: 68, color: 0x9aa5b1 },
  shotgun: { id: 'shotgun', name: 'Shotgun', damage: 5, range: 72, color: 0x5a3a2a },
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
  { id: 'titan', name: 'Zirah Titan', reduction: 0.7, color: 0x2c2c3a, price: 280 },
]

// ===== Job system — semua karakter bisa semua job =====
// Stat dasar per job. Tiap level-up kasih +2 stat point buat alokasi manual.
export interface Job {
  id: string
  name: string
  baseStr: number
  baseAgi: number
  baseLuck: number
  baseVit: number
  attackType: 'melee' | 'ranged'
  // Multiplier attack speed (1.0 = normal, >1 = lebih cepat)
  atkSpeed: number
  // Multiplier damage (1.0 = normal)
  dmgMult: number
  // Base crit chance %
  critBase: number
  // Jumlah target yang kena per attack (1 = single target)
  aoe: number
  color: number
  desc: string
}

export const JOBS: Job[] = [
  {
    id: 'fighter',
    name: 'Fighter',
    baseStr: 6, baseAgi: 1, baseLuck: 1, baseVit: 5,
    attackType: 'melee',
    atkSpeed: 1.0,
    dmgMult: 1.25,
    critBase: 5,
    aoe: 1,
    color: 0xc0392b,
    desc: 'Tank garis depan. HP paling tebal, damage paling tinggi per pukulan, tapi lambat. Nahan musuh biar party aman.',
  },
  {
    id: 'assassin',
    name: 'Assassin',
    baseStr: 3, baseAgi: 6, baseLuck: 4, baseVit: 1,
    attackType: 'melee',
    atkSpeed: 1.15,
    dmgMult: 0.9,
    critBase: 20,
    aoe: 3,
    color: 0x8e44ad,
    desc: 'Pembunuh senyap. Gerak lincah, crit tinggi. Serangan menyapu 3 musuh sekaligus — tebas kerumunan.',
  },
  {
    id: 'archer',
    name: 'Archer',
    baseStr: 2, baseAgi: 5, baseLuck: 3, baseVit: 1,
    attackType: 'ranged',
    atkSpeed: 1.35,
    dmgMult: 0.85,
    critBase: 15,
    aoe: 1,
    color: 0x27ae60,
    desc: 'Penembak jitu. Serang dari jauh, attack speed tertinggi. Damage per panah kecil tapi DPS stabil + aman dari musuh.',
  },
]

// Job default tiap karakter (bisa diganti)
export const HERO_DEFAULT_JOBS: Record<string, string> = {
  haqi: 'fighter',
  shaka: 'assassin',
  nafis: 'archer',
}

// Helper: ambil job by id (fallback fighter)
export function getJob(id?: string): Job {
  return JOBS.find((j) => j.id === id) ?? JOBS[0]
}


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

// ===== Mode Adventure (endless) =====
// Bab 1-8 (tutorial) selesai → masuk adventure. Tiap floor map procedural baru,
// makin dalam makin susah. Gold/XP/level kepikul terus.
export const ADVENTURE_BOSS_EVERY = 5 // boss tiap floor kelipatan 5
export const ADVENTURE_FLOOR_MIN = 36 // ukuran map min tile
export const ADVENTURE_FLOOR_MAX = 52 // ukuran map max tile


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
  // Mode adventure
  mode?: 'tutorial' | 'adventure'
  floor?: number
  // Job system
  jobId?: string
  statPoints?: number
  stats?: { str: number; agi: number; luck: number; vit: number }
  // Hero yang dipilih untuk mode adventure (dari MenuScene picker)
  adventureHero?: string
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
