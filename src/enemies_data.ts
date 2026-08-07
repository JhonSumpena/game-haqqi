// ===== Daftar musuh =====
// Dulu jenis musuh ditulis inline di GameScene (9 jenis) dan tiap jenis punya
// satu fungsi gambar sendiri di art/enemies.ts. Buat 30+ jenis cara itu ga
// kepakai — jadi sekarang dipisah: file ini DATA-nya, art/enemies.ts cuma
// penerjemah `art` di bawah jadi gambar.
//
// PENTING: `key` ikut dikirim lewat jaringan (lihat ZOMBIE_KEYS di net/types).
// Urutan di sana JANGAN diubah — key baru cuma boleh ditambah di belakang.

import type { TipeProyektil } from './art/projectiles'

export type Tier = 'common' | 'elite' | 'mini' | 'boss'

// Tema map — nentuin musuh apa yang muncul & siapa bossnya
export type Tema = 'kampung' | 'kuburan' | 'hutan' | 'goa' | 'kota'

export const TEMA_URUT: Tema[] = ['kampung', 'kuburan', 'hutan', 'goa', 'kota']

export const TEMA_NAMA: Record<Tema, string> = {
  kampung: 'Kampung',
  kuburan: 'Kuburan',
  hutan: 'Hutan',
  goa: 'Goa',
  kota: 'Kota Malam',
}

// Tema per floor: ganti tiap 4 floor, lalu muter lagi.
// Story mode ikut bab: bab awal kampung, makin dalam makin serem.
export function temaFloor(floor: number): Tema {
  const i = Math.floor(Math.max(0, floor - 1) / 4) % TEMA_URUT.length
  return TEMA_URUT[i]
}

// ===== Resep gambar =====
// Satu musuh = satu bentuk dasar + beberapa fitur tempelan. Ini yang bikin
// 30+ musuh cukup ~6 fungsi gambar, bukan 30.
export type Bentuk =
  | 'zombi' // humanoid jalan, lengan menjulur
  | 'hantu' // melayang, ga ada kaki, ujung bawah bergelombang
  | 'blob' // gumpalan (slime, jamur, lintah)
  | 'hewan' // binatang kecil merayap
  | 'terbang' // bersayap (kelelawar, gagak)
  | 'raksasa' // badan bongsor, bahu lebar

export type Fitur =
  | 'taring'
  | 'tanduk'
  | 'mahkota'
  | 'sayap'
  | 'kafan' // kain kafan pocong
  | 'tulang' // rangka/tengkorak
  | 'api' // kobaran di kepala
  | 'jamur' // tudung jamur
  | 'ekor'
  | 'topi' // caping petani
  | 'perban'
  | 'jubah'
  | 'helm'
  | 'rambutPanjang' // kunti
  | 'busur'
  | 'gada'
  | 'jeroan' // kuyang
  | 'hazmat'
  | 'batu' // tekstur golem
  | 'jaring' // laba-laba: kaki banyak
  | 'kabut'

export interface ArtSpec {
  bentuk: Bentuk
  kulit: string
  baju?: string
  mata: string // warna mata menyala
  ukuran: number // 0.55 (tuyul) .. 1.4 (boss) — seberapa penuh ngisi frame
  fitur?: Fitur[]
}

export interface EnemySpec {
  key: string
  name: string
  tier: Tier
  tema: Tema[] // muncul di tema apa aja ([] = semua)
  weight: number // peluang spawn relatif dalam tier-nya
  minFloor: number // baru muncul dari floor/bab ini
  hp: number
  speed: [number, number]
  damage: number
  bodySize: number
  barW: number
  xp: number
  gold: [number, number]
  alpha?: number
  atkType?: 'melee' | 'ranged'
  atkRange?: number
  atkCd?: number
  // Rupa peluru. Dulu semua musuh ranged nembak bola putih yang sama, jadi
  // pemain ga bisa bedain ancaman mana yang datang. Lihat art/projectiles.ts.
  proyektil?: TipeProyektil
  // Kelakuan khusus — diproses di GameScene.updateZombies
  trait?: 'thief' | 'revive' | 'charge' | 'summon' | 'aoe' | 'web' | 'fly' | 'hop'
  art: ArtSpec
}

// Ukuran frame boss (2x musuh biasa)
export const BOSS_FRAME = 96

const s = (kulit: string, mata: string, bentuk: Bentuk, ukuran: number, extra: Partial<ArtSpec> = {}): ArtSpec => ({
  bentuk,
  kulit,
  mata,
  ukuran,
  ...extra,
})

export const ENEMIES: EnemySpec[] = [
  // ============ COMMON ============
  {
    key: 'zombie', name: 'Zombie', tier: 'common', tema: [], weight: 6, minFloor: 0,
    hp: 2, speed: [45, 75], damage: 1, bodySize: 26, barW: 26, xp: 8, gold: [1, 2],
    art: s('#7fae7a', '#ffe066', 'zombi', 1, { baju: '#4a5a6a' }),
  },
  {
    key: 'zombie_runner', name: 'Pelari', tier: 'common', tema: [], weight: 3, minFloor: 1,
    hp: 2, speed: [115, 155], damage: 1, bodySize: 24, barW: 22, xp: 10, gold: [1, 2],
    art: s('#a8c79a', '#ff8f4d', 'zombi', 0.92, { baju: '#6b4a3a' }),
  },
  {
    key: 'ghost_pocong', name: 'Pocong', tier: 'common', tema: ['kampung', 'kuburan', 'goa'], weight: 3, minFloor: 1,
    hp: 3, speed: [55, 85], damage: 1, bodySize: 24, barW: 24, xp: 12, gold: [1, 3], alpha: 0.95,
    trait: 'hop',
    art: s('#f0ece0', '#e04040', 'hantu', 1, { fitur: ['kafan'] }),
  },
  {
    key: 'ghost_tuyul', name: 'Tuyul', tier: 'common', tema: ['kampung', 'kuburan', 'hutan'], weight: 3, minFloor: 1,
    hp: 1, speed: [125, 165], damage: 1, bodySize: 18, barW: 18, xp: 9, gold: [2, 4],
    trait: 'thief',
    art: s('#cfae7e', '#ff4d4d', 'zombi', 0.6, { baju: '#5a4a3a' }),
  },
  {
    key: 'jerangkong', name: 'Jerangkong', tier: 'common', tema: ['kuburan', 'goa'], weight: 3, minFloor: 2,
    hp: 3, speed: [60, 90], damage: 1, bodySize: 24, barW: 24, xp: 14, gold: [1, 3],
    trait: 'revive',
    art: s('#e8e4d6', '#ff5a3c', 'zombi', 0.95, { fitur: ['tulang'] }),
  },
  {
    key: 'kelelawar', name: 'Kelelawar', tier: 'common', tema: ['goa', 'hutan', 'kota'], weight: 3, minFloor: 2,
    hp: 2, speed: [130, 175], damage: 1, bodySize: 18, barW: 18, xp: 11, gold: [1, 2],
    trait: 'fly',
    art: s('#4a3a55', '#ffd93d', 'terbang', 0.65, { fitur: ['sayap', 'taring'] }),
  },
  {
    key: 'gagak_hitam', name: 'Gagak', tier: 'common', tema: ['kuburan', 'hutan', 'kota'], weight: 2, minFloor: 3,
    hp: 2, speed: [120, 160], damage: 1, bodySize: 18, barW: 18, xp: 11, gold: [1, 2],
    trait: 'fly',
    art: s('#25252e', '#ffb84d', 'terbang', 0.7, { fitur: ['sayap'] }),
  },
  {
    key: 'zombie_polisi', name: 'Zombie Polisi', tier: 'common', tema: ['kota', 'kampung'], weight: 2, minFloor: 3,
    hp: 4, speed: [50, 80], damage: 2, bodySize: 27, barW: 27, xp: 16, gold: [2, 4],
    art: s('#8fae86', '#ffe066', 'zombi', 1.05, { baju: '#2f3f66', fitur: ['helm'] }),
  },
  {
    key: 'zombie_petani', name: 'Zombie Petani', tier: 'common', tema: ['kampung', 'hutan'], weight: 2, minFloor: 2,
    hp: 3, speed: [45, 70], damage: 1, bodySize: 26, barW: 26, xp: 12, gold: [1, 3],
    art: s('#86a87c', '#ffe066', 'zombi', 1, { baju: '#7a6a45', fitur: ['topi'] }),
  },
  {
    key: 'zombie_anak', name: 'Zombie Anak', tier: 'common', tema: ['kampung', 'kota'], weight: 2, minFloor: 1,
    hp: 2, speed: [95, 130], damage: 1, bodySize: 19, barW: 19, xp: 9, gold: [1, 2],
    art: s('#9dbf92', '#ff9f4d', 'zombi', 0.68, { baju: '#c25a5a' }),
  },
  {
    key: 'zombie_hazmat', name: 'Zombie Hazmat', tier: 'common', tema: ['kota', 'goa'], weight: 2, minFloor: 4,
    hp: 5, speed: [45, 70], damage: 2, bodySize: 28, barW: 28, xp: 18, gold: [2, 5],
    art: s('#8fae86', '#8ef0d0', 'zombi', 1.08, { baju: '#e8d24a', fitur: ['hazmat'] }),
  },
  {
    key: 'monyet_zombie', name: 'Monyet Zombie', tier: 'common', tema: ['hutan'], weight: 2, minFloor: 3,
    hp: 3, speed: [120, 160], damage: 1, bodySize: 22, barW: 22, xp: 13, gold: [1, 3],
    art: s('#7d6a55', '#ff6b4d', 'hewan', 0.78, { fitur: ['ekor', 'taring'] }),
  },
  {
    key: 'tikus_mutan', name: 'Tikus Mutan', tier: 'common', tema: ['kota', 'goa'], weight: 3, minFloor: 2,
    hp: 2, speed: [115, 155], damage: 1, bodySize: 20, barW: 20, xp: 10, gold: [1, 2],
    art: s('#7a6f72', '#ff5a5a', 'hewan', 0.68, { fitur: ['ekor', 'taring'] }),
  },
  {
    key: 'slime_hijau', name: 'Slime Hijau', tier: 'common', tema: ['hutan', 'goa'], weight: 3, minFloor: 1,
    hp: 3, speed: [40, 65], damage: 1, bodySize: 24, barW: 22, xp: 10, gold: [1, 3], alpha: 0.9,
    art: s('#5fc46a', '#ffffff', 'blob', 0.85),
  },
  {
    key: 'slime_ungu', name: 'Slime Ungu', tier: 'common', tema: ['goa', 'kuburan'], weight: 2, minFloor: 4,
    hp: 5, speed: [38, 60], damage: 2, bodySize: 26, barW: 24, xp: 15, gold: [2, 4], alpha: 0.9,
    art: s('#9b5fd0', '#ffe6ff', 'blob', 0.95),
  },
  {
    key: 'jamur_beracun', name: 'Jamur Beracun', tier: 'common', tema: ['hutan', 'goa'], weight: 2, minFloor: 3,
    hp: 4, speed: [30, 50], damage: 2, bodySize: 24, barW: 24, xp: 14, gold: [1, 3],
    art: s('#d8cbb0', '#5aff8f', 'blob', 0.9, { fitur: ['jamur'] }),
  },
  {
    key: 'lintah_raksasa', name: 'Lintah', tier: 'common', tema: ['hutan', 'goa'], weight: 2, minFloor: 4,
    hp: 4, speed: [55, 80], damage: 2, bodySize: 22, barW: 22, xp: 15, gold: [2, 4],
    art: s('#8a3a4a', '#ffd24d', 'blob', 0.8, { fitur: ['taring'] }),
  },
  {
    key: 'tengkorak_pemanah', name: 'Tengkorak Pemanah', tier: 'common', tema: ['kuburan', 'goa'], weight: 2, minFloor: 4,
    hp: 3, speed: [50, 75], damage: 2, bodySize: 24, barW: 24, xp: 18, gold: [2, 4],
    atkType: 'ranged', atkRange: 210, atkCd: 1200, proyektil: 'tulang',
    art: s('#e8e4d6', '#ff5a3c', 'zombi', 0.95, { fitur: ['tulang', 'busur'] }),
  },

  // ============ ELITE ============
  {
    key: 'zombie_brute', name: 'Brute', tier: 'elite', tema: [], weight: 3, minFloor: 3,
    hp: 6, speed: [30, 48], damage: 2, bodySize: 34, barW: 34, xp: 24, gold: [3, 6],
    art: s('#6f9a6a', '#ffb84d', 'raksasa', 1.15, { baju: '#5a4a3a', fitur: ['perban'] }),
  },
  {
    key: 'ghost_kunti', name: 'Kunti', tier: 'elite', tema: ['kampung', 'kuburan', 'hutan'], weight: 3, minFloor: 4,
    hp: 5, speed: [55, 85], damage: 2, bodySize: 26, barW: 26, xp: 26, gold: [3, 6], alpha: 0.92,
    atkType: 'ranged', atkRange: 190, atkCd: 950, proyektil: 'roh',
    art: s('#f2f2ea', '#e03a5a', 'hantu', 1.05, { fitur: ['rambutPanjang'] }),
  },
  {
    key: 'ghost_kuyang', name: 'Kuyang', tier: 'elite', tema: ['kampung', 'hutan'], weight: 2, minFloor: 5,
    hp: 4, speed: [75, 110], damage: 2, bodySize: 22, barW: 22, xp: 26, gold: [3, 6], alpha: 0.92,
    atkType: 'ranged', atkRange: 170, atkCd: 850, proyektil: 'darah',
    art: s('#d8b48c', '#ff3a3a', 'terbang', 0.8, { fitur: ['jeroan', 'rambutPanjang'] }),
  },
  {
    key: 'genderuwo', name: 'Genderuwo', tier: 'elite', tema: ['kampung', 'hutan', 'goa'], weight: 3, minFloor: 5,
    hp: 9, speed: [40, 60], damage: 3, bodySize: 36, barW: 36, xp: 34, gold: [4, 8],
    trait: 'aoe',
    art: s('#5a4436', '#ff2f2f', 'raksasa', 1.25, { fitur: ['taring', 'tanduk'] }),
  },
  {
    key: 'banaspati', name: 'Banaspati', tier: 'elite', tema: ['kuburan', 'goa', 'kota'], weight: 2, minFloor: 6,
    hp: 5, speed: [70, 100], damage: 3, bodySize: 26, barW: 26, xp: 32, gold: [4, 8], alpha: 0.95,
    atkType: 'ranged', atkRange: 200, atkCd: 1050, proyektil: 'api',
    art: s('#ff7a2a', '#fff2a8', 'hantu', 1, { fitur: ['api'] }),
  },
  {
    key: 'laba_laba', name: 'Laba-laba Raksasa', tier: 'elite', tema: ['hutan', 'goa'], weight: 2, minFloor: 6,
    hp: 7, speed: [70, 100], damage: 2, bodySize: 30, barW: 30, xp: 30, gold: [3, 7],
    trait: 'web', atkType: 'ranged', atkRange: 180, atkCd: 1400, proyektil: 'jaring',
    art: s('#3a2f4a', '#ff5a5a', 'hewan', 1.05, { fitur: ['jaring', 'taring'] }),
  },
  {
    key: 'ghost_drakula', name: 'Drakula', tier: 'elite', tema: ['kota', 'kuburan'], weight: 2, minFloor: 6,
    hp: 6, speed: [65, 95], damage: 3, bodySize: 28, barW: 28, xp: 30, gold: [4, 8],
    art: s('#d8c8c0', '#e02a2a', 'zombi', 1.1, { baju: '#1e1420', fitur: ['jubah', 'taring'] }),
  },
  {
    key: 'ghost_vampir', name: 'Kelelawar Vampir', tier: 'elite', tema: ['kota', 'goa'], weight: 2, minFloor: 7,
    hp: 6, speed: [95, 130], damage: 3, bodySize: 26, barW: 26, xp: 32, gold: [4, 8],
    trait: 'fly',
    art: s('#c8b0b8', '#ff2a4a', 'terbang', 0.95, { fitur: ['sayap', 'taring'] }),
  },
  {
    key: 'tengkorak_ksatria', name: 'Tengkorak Ksatria', tier: 'elite', tema: ['kuburan', 'goa'], weight: 2, minFloor: 6,
    hp: 8, speed: [45, 68], damage: 3, bodySize: 30, barW: 30, xp: 32, gold: [4, 8],
    trait: 'revive',
    art: s('#e8e4d6', '#5ad0ff', 'zombi', 1.1, { baju: '#8a8f9a', fitur: ['tulang', 'helm', 'gada'] }),
  },
  {
    key: 'hantu_api', name: 'Hantu Api', tier: 'elite', tema: ['goa', 'kota'], weight: 2, minFloor: 7,
    hp: 6, speed: [80, 115], damage: 3, bodySize: 24, barW: 24, xp: 32, gold: [4, 8], alpha: 0.9,
    art: s('#ffb02a', '#fff6c0', 'hantu', 0.95, { fitur: ['api'] }),
  },
  {
    key: 'roh_pohon', name: 'Roh Pohon', tier: 'elite', tema: ['hutan'], weight: 2, minFloor: 5,
    hp: 10, speed: [30, 48], damage: 3, bodySize: 34, barW: 34, xp: 34, gold: [4, 8],
    art: s('#6a5136', '#8fff6a', 'raksasa', 1.2, { fitur: ['tanduk'] }),
  },
  {
    key: 'kalajengking', name: 'Kalajengking Mutan', tier: 'elite', tema: ['goa', 'kota'], weight: 2, minFloor: 6,
    hp: 6, speed: [85, 120], damage: 3, bodySize: 28, barW: 28, xp: 30, gold: [3, 7],
    art: s('#8a5a2a', '#ffd24d', 'hewan', 1, { fitur: ['ekor', 'taring'] }),
  },
  {
    key: 'ular_mistis', name: 'Ular Mistis', tier: 'elite', tema: ['hutan', 'goa'], weight: 2, minFloor: 6,
    hp: 6, speed: [95, 130], damage: 3, bodySize: 24, barW: 24, xp: 30, gold: [3, 7],
    atkType: 'ranged', atkRange: 175, atkCd: 1000, proyektil: 'bisa',
    art: s('#2f8a5a', '#ffe066', 'hewan', 0.9, { fitur: ['ekor'] }),
  },
  {
    key: 'roh_kabut', name: 'Roh Kabut', tier: 'elite', tema: ['kuburan', 'kampung'], weight: 2, minFloor: 5,
    hp: 5, speed: [70, 100], damage: 2, bodySize: 26, barW: 26, xp: 28, gold: [3, 6], alpha: 0.6,
    art: s('#b8c8e0', '#ffffff', 'hantu', 1.05, { fitur: ['kabut'] }),
  },

  // ============ MINI BOSS ============
  {
    key: 'ghost_buto_ijo', name: 'Buta Ijo', tier: 'mini', tema: ['kampung', 'hutan'], weight: 1, minFloor: 3,
    hp: 22, speed: [45, 60], damage: 4, bodySize: 40, barW: 44, xp: 70, gold: [10, 18],
    trait: 'charge',
    art: s('#4f9a3a', '#ffe066', 'raksasa', 1.35, { fitur: ['taring', 'gada'] }),
  },
  {
    key: 'golem_batu', name: 'Golem Batu', tier: 'mini', tema: ['goa', 'hutan'], weight: 1, minFloor: 5,
    hp: 30, speed: [30, 42], damage: 5, bodySize: 42, barW: 44, xp: 80, gold: [12, 20],
    trait: 'aoe',
    art: s('#8a8f96', '#ffb84d', 'raksasa', 1.4, { fitur: ['batu'] }),
  },
  {
    key: 'laba_laba_ratu', name: 'Ratu Laba-laba', tier: 'mini', tema: ['goa', 'kuburan', 'kota'], weight: 1, minFloor: 6,
    hp: 26, speed: [65, 90], damage: 4, bodySize: 40, barW: 44, xp: 76, gold: [11, 19],
    trait: 'web', atkType: 'ranged', atkRange: 200, atkCd: 1200, proyektil: 'jaring',
    art: s('#3a2a4f', '#ff4d6a', 'hewan', 1.35, { fitur: ['jaring', 'taring', 'mahkota'] }),
  },

  // ============ BOSS (frame 96) ============
  {
    key: 'boss_genderuwo', name: 'GENDERUWO', tier: 'boss', tema: ['kampung'], weight: 1, minFloor: 0,
    hp: 60, speed: [55, 55], damage: 4, bodySize: 56, barW: 200, xp: 90, gold: [20, 30],
    trait: 'aoe',
    art: s('#4a3628', '#ff2a2a', 'raksasa', 1, { fitur: ['taring', 'tanduk'] }),
  },
  {
    key: 'boss_kunti', name: 'KUNTILANAK', tier: 'boss', tema: ['kuburan'], weight: 1, minFloor: 0,
    hp: 55, speed: [70, 70], damage: 4, bodySize: 52, barW: 200, xp: 90, gold: [20, 30], alpha: 0.95,
    atkType: 'ranged', atkRange: 240, atkCd: 800, proyektil: 'roh',
    art: s('#f4f4ec', '#e03a5a', 'hantu', 1, { fitur: ['rambutPanjang', 'mahkota'] }),
  },
  {
    key: 'boss_butoijo', name: 'BUTA IJO', tier: 'boss', tema: ['hutan'], weight: 1, minFloor: 0,
    hp: 70, speed: [58, 58], damage: 5, bodySize: 58, barW: 200, xp: 95, gold: [22, 32],
    trait: 'charge',
    art: s('#4f9a3a', '#ffe066', 'raksasa', 1, { fitur: ['taring', 'gada', 'mahkota'] }),
  },
  {
    key: 'boss_leak', name: 'LEAK', tier: 'boss', tema: ['goa'], weight: 1, minFloor: 0,
    hp: 65, speed: [75, 75], damage: 5, bodySize: 54, barW: 200, xp: 100, gold: [24, 34],
    trait: 'summon',
    art: s('#e8d8b0', '#ff2a2a', 'terbang', 1, { fitur: ['jeroan', 'taring', 'rambutPanjang', 'api'] }),
  },
  {
    key: 'zombie_boss', name: 'RAJA ZOMBIE', tier: 'boss', tema: ['kota'], weight: 1, minFloor: 0,
    hp: 60, speed: [60, 60], damage: 4, bodySize: 56, barW: 200, xp: 90, gold: [20, 30],
    trait: 'summon',
    art: s('#6f9a6a', '#ff3a3a', 'raksasa', 1, { baju: '#5a2a6a', fitur: ['mahkota', 'jubah', 'taring'] }),
  },
]

export const ENEMY_BY_KEY: Record<string, EnemySpec> = Object.fromEntries(
  ENEMIES.map((e) => [e.key, e])
)

export const enemyName = (key: string) => ENEMY_BY_KEY[key]?.name ?? 'Zombie'

// Minion yang dipanggil boss ber-trait 'summon'
export const MINION_KEYS = ['zombie', 'zombie_runner', 'ghost_tuyul']

// Boss & mini boss per tema
export function bossUntukTema(tema: Tema): EnemySpec {
  return ENEMIES.find((e) => e.tier === 'boss' && e.tema.includes(tema)) ?? ENEMY_BY_KEY.zombie_boss
}

export function miniUntukTema(tema: Tema, rand: () => number): EnemySpec {
  const cocok = ENEMIES.filter((e) => e.tier === 'mini' && (e.tema.length === 0 || e.tema.includes(tema)))
  const daftar = cocok.length ? cocok : ENEMIES.filter((e) => e.tier === 'mini')
  return daftar[Math.floor(rand() * daftar.length)] ?? ENEMY_BY_KEY.ghost_buto_ijo
}

// Kandidat spawn biasa: cocok tema + udah kebuka di floor ini.
// Elite dipisah supaya jumlahnya bisa dibatasi (kalau ikut weight biasa,
// floor dalam bakal isinya elite semua dan langsung ga kemakan).
export function kandidatSpawn(tema: Tema, floorVariety: number, tier: Tier): EnemySpec[] {
  return ENEMIES.filter(
    (e) =>
      e.tier === tier &&
      floorVariety >= e.minFloor &&
      (e.tema.length === 0 || e.tema.includes(tema))
  )
}
