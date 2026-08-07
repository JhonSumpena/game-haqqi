// ===== Net Message Schema — co-op WebRTC (PeerJS) =====
// HOST otoritas: jalankan sim penuh, kirim snapshot + event.
// CLIENT: kirim input, render snapshot, ga hitung gameplay.

import { ENEMIES } from '../enemies_data'
import type { EfekId } from '../effects'

export type NetRole = 'host' | 'client'

// Profil pemain — host butuh ini buat createHero (job/stat/senjata per-player,
// bukan satu global). Kirim pas welcome.
export interface PlayerProfile {
  name: string
  heroId: string
  jobId: string
  weaponId: string
  armorId: string
  cosmeticId: string
  level: number
  stats: { str: number; agi: number; luck: number; vit: number }
}

export interface LobbyPlayer {
  id: number // 0 = host, 1..3 client
  peerId: string
  name: string
  ready: boolean
}

export interface HeroNetState {
  id: number
  heroId: string
  x: number
  y: number
  lastDir: string
  moving: boolean
  hp: number
  maxHp: number
  level: number
}

export interface ZombieNetState {
  id: number
  key: string
  x: number
  y: number
  hp: number
  maxHp: number
  isBoss: boolean
}

// Event gameplay — client cuma render, ga hitung
export type NetEvent =
  | { kind: 'damage'; zombieId: number; hp: number; crit: boolean }
  // coin0 = id koin pertama yang dijatuhkan; sisanya berurutan (coin0+1, dst).
  // Client bikin koin dengan id yang sama biar bisa dicocokkan waktu diambil.
  | { kind: 'kill'; zombieId: number; gold: number; xp: number; ownerId: number; x: number; y: number; coin0: number }
  | { kind: 'loot'; ownerId: number; gold?: number; xp?: number; levelUp?: boolean }
  | { kind: 'float'; x: number; y: number; text: string; color: string }
  | { kind: 'floor'; floor: number }
  | { kind: 'heroHp'; id: number; hp: number; maxHp: number }
  // Item/chest ditempatkan ber-seed jadi indeksnya sama di semua pemain —
  // cukup kirim indeksnya biar client ikut menghilangkannya
  | { kind: 'item'; idx: number }
  | { kind: 'chest'; idx: number }
  // Koin dengan id ini udah diambil seseorang — hilangkan di semua layar.
  // Koin dijatuhkan di dua sisi (host & client) dari event 'kill' yang sama,
  // jadi tanpa id-nya koin yang diambil client tetap nangkring di host dan
  // bisa diambil ulang — gold-nya dobel.
  | { kind: 'coin'; id: number }
  // Daftar nama pemain (netId -> nama). Dikirim jarang (pas mulai & pas ada
  // yang join), bukan tiap snapshot — client butuh ini buat label di atas
  // hero, dan snapshot cuma bawa heroId yang bisa kembar antar pemain.
  | { kind: 'names'; list: [number, string][] }
  // Hero kena efek status (buff maupun debuff) selama `ms` milidetik.
  // WAJIB dikirim: efeknya dihitung host, tapi client memprediksi geraknya
  // sendiri. Kalau client ga ikut melambat/menguat, dua sisi langsung beda
  // kecepatan dan hero-nya balik kerasa "ketahan".
  | { kind: 'efek'; id: number; efek: EfekId; ms: number }

export type NetMsg =
  // client -> host
  | { t: 'welcome'; name: string; profile: PlayerProfile }
  | { t: 'ready' }
  // normalized move vector, -1..1. `s` = nomor urut input; host mengembalikan
  // nomor terakhir yang sudah dia proses lewat field `a` di snapshot, biar
  // client bisa membandingkan posisi pada TITIK WAKTU YANG SAMA (rekonsiliasi).
  | { t: 'input'; x: number; y: number; s: number }
  | { t: 'floor'; floor: number } // client minta pindah floor
  | { t: 'coin'; id: number } // client ngambil koin — host yang mencoretnya
  // Profil client berubah di tengah main (ganti job, beli senjata/armor,
  // alokasi stat, naik level). Host yang menjalankan hero-nya, jadi kalau ga
  // dikabari dia bakal terus pakai profil dari lobby — ganti job ga ngefek
  // apa-apa dan moveSpeed-nya balik meleset dari prediksi client.
  | { t: 'profile'; profile: PlayerProfile }
  | { t: 'bye' }
  // host -> client
  | { t: 'lobby'; players: LobbyPlayer[] }
  | { t: 'start'; you: number } // you = netId client (0 = host, 1..3 = client)
  // Snapshot dikirim dalam bentuk padat (lihat packHero/packZombie).
  // Field-nya sengaja 1 huruf — dikirim 10x/detik, jadi nama panjang pun kena
  // biaya. 'h'/'z' udah di-cull per client, cuma musuh di sekitar dia.
  // `a` = ack: nomor input terakhir dari client ini yang sudah diproses host.
  | { t: 'snapshot'; q: number; f: number; a: number; h: PackedHero[]; z: PackedZombie[]; e: NetEvent[] }
  | { t: 'roomClosed' }

// Panjang message dibatasi host buat anti buffer overflow
export const MAX_MSG_LEN = 64 * 1024

// ===== Format padat untuk snapshot =====
// Snapshot dikirim 10x/detik. Bentuk objek penuh boros banget: satu musuh
// ~93 byte ("key":"ghost_pocong" doang udah 20 byte), dikali 125 musuh dikali
// 10/detik dikali 3 client = ~1.2 GB/jam. Di sini dipadatkan jadi array angka
// (~22 byte/musuh) dan koordinat dibulatkan — presisi sub-pixel ga ada gunanya
// karena client tetap meng-interpolasi.
//
// Encode/decode CUMA di batas jaringan. Begitu sampai, bentuknya balik lagi
// jadi ZombieNetState/HeroNetState biasa, jadi kode render ga perlu diubah.

// Indeks tetap — urutan JANGAN diubah, cuma boleh nambah di belakang.
// Kenapa penting: yang dikirim itu INDEKS-nya, bukan namanya. Kalau urutan
// berubah, pemain yang browsernya masih nyimpan build lama bakal lihat musuh
// yang salah rupa (indeks 5 di dia beda sama indeks 5 di host).
//
// 11 key pertama dikunci manual (itu urutan lama). Sisanya diambil otomatis
// dari daftar musuh — nambah musuh baru cukup di enemies_data.ts, ga usah
// nyentuh file ini.
const KEY_LAMA = [
  'zombie', 'zombie_runner', 'zombie_brute',
  'ghost_pocong', 'ghost_tuyul', 'ghost_kunti', 'ghost_kuyang',
  'ghost_drakula', 'ghost_vampir', 'ghost_buto_ijo', 'zombie_boss',
]

export const ZOMBIE_KEYS: string[] = [
  ...KEY_LAMA,
  ...ENEMIES.map((e) => e.key).filter((k) => !KEY_LAMA.includes(k)),
]

export const HERO_KEYS = ['haqi', 'nafis', 'shaka'] as const
const DIRS = ['down', 'up', 'left', 'right'] as const

// [id, keyIdx, x, y, hp, maxHp, isBoss?1:0]
export type PackedZombie = [number, number, number, number, number, number, number]
// [id, heroIdx, x, y, dirIdx, moving?1:0, hp, maxHp, level]
export type PackedHero = [number, number, number, number, number, number, number, number, number]

export function packZombie(z: ZombieNetState): PackedZombie {
  const k = ZOMBIE_KEYS.indexOf(z.key)
  return [z.id, k < 0 ? 0 : k, Math.round(z.x), Math.round(z.y), z.hp, z.maxHp, z.isBoss ? 1 : 0]
}

export function unpackZombie(p: PackedZombie): ZombieNetState {
  return {
    id: p[0],
    key: ZOMBIE_KEYS[p[1]] ?? ZOMBIE_KEYS[0],
    x: p[2],
    y: p[3],
    hp: p[4],
    maxHp: p[5],
    isBoss: p[6] === 1,
  }
}

export function packHero(h: HeroNetState): PackedHero {
  const k = HERO_KEYS.indexOf(h.heroId as (typeof HERO_KEYS)[number])
  const d = DIRS.indexOf(h.lastDir as (typeof DIRS)[number])
  return [
    h.id, k < 0 ? 0 : k, Math.round(h.x), Math.round(h.y),
    d < 0 ? 0 : d, h.moving ? 1 : 0, h.hp, h.maxHp, h.level,
  ]
}

export function unpackHero(p: PackedHero): HeroNetState {
  return {
    id: p[0],
    heroId: HERO_KEYS[p[1]] ?? HERO_KEYS[0],
    x: p[2],
    y: p[3],
    lastDir: DIRS[p[4]] ?? 'down',
    moving: p[5] === 1,
    hp: p[6],
    maxHp: p[7],
    level: p[8],
  }
}

// Radius kirim musuh ke client (px). Layar terlebar ~1440px, jadi 1100 udah
// lebih dari cukup + margin biar musuh ga "muncul mendadak" di tepi layar.
export const CULL_RADIUS = 1100

// ===== ICE config (satu sumber, dipakai NetHost & NetClient) =====
// JANGAN set iceTransportPolicy:'relay'. Itu MELARANG kandidat host & srflx,
// jadi dua tab di satu laptop (yang cuma butuh kandidat host) ga akan pernah
// nyambung — kandidat yang terkumpul nol. Default 'all' bikin WebRTC coba
// host -> srflx -> relay berurutan, jadi lokal instan dan remote tetap bisa
// jatuh ke TURN.
//
// ---- TURN ----
// Kenapa perlu: Chrome nyamarin IP lokal jadi nama mDNS (xxxx.local). Kalau
// router blokir multicast, kandidat LAN sampai tapi ga bisa di-resolve, dan
// koneksi mentok di 'checking' -> 'disconnected'. TURN kasih jalur relay yang
// selalu bisa dipakai, jadi ga tergantung mDNS maupun tembus-menembus NAT.
//
// Kredensial TURN memang kebaca di bundle publik (begitu desainnya), jadi
// pilih layanan yang kuotanya bisa dibatasi.
//
// ExpressTURN free tier: 1000 GB/bulan, kredensial statis, cuma port 3478
// (port 80/443 khusus paket premium). Kalau ada jaringan yang cuma
// mengizinkan 443, di situ TURN ini ga tembus — tapi wifi rumah aman.
const TURN_SERVERS: RTCIceServer[] = [
  {
    urls: [
      'turn:free.expressturn.com:3478?transport=udp',
      'turn:free.expressturn.com:3478?transport=tcp',
    ],
    username: '000000002101372744',
    credential: '6QECn3sdZHQvoHe6CUDvvyLI/po=',
  },
]

export const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
    ...TURN_SERVERS,
  ],
}

export const punyaTurn = () => TURN_SERVERS.length > 0
