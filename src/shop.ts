// Shop — barang dagangan + logika beli
import type { SaveData } from './config'

export interface ShopItem {
  id: string
  name: string
  desc: string
  price: number
  // Emoji lama — TIDAK dipakai lagi buat tampilan (toko sekarang pakai sprite
  // senjata/armor asli + ikon pixel). Disimpan cuma buat referensi isi toko.
  emoji: string
  // tipe: weapon | armor | cosmetic | food
  type: 'weapon' | 'armor' | 'cosmetic' | 'food'
  // value: weaponId | armorId | cosmeticId | heal pct (food)
  value: string
  // Level minimum buat item muncul (shop AI — ikut progresi hero)
  minLevel?: number
  // Food heal sebagai % maxHp (bukan flat) — relevan di semua level
  healPct?: number
}

export const SHOP_ITEMS: ShopItem[] = [
  // Senjata — lebih mahal dari upgrade bab, bisa dibeli lebih awal
  { id: 'wp_police', name: 'Senjata Polisi', desc: 'Damage +1', price: 50, emoji: '🔫', type: 'weapon', value: 'police' },
  { id: 'wp_bat', name: 'Stik Bisbol', desc: 'Damage +2', price: 90, emoji: '🏏', type: 'weapon', value: 'bat' },
  { id: 'wp_katana', name: 'Katana Sakti', desc: 'Damage +3', price: 220, emoji: '⚔️', type: 'weapon', value: 'katana', minLevel: 8 },
  { id: 'wp_shotgun', name: 'Shotgun', desc: 'Damage +4', price: 350, emoji: '🔫', type: 'weapon', value: 'shotgun', minLevel: 12 },
  // Armor — kurangi damage zombie
  { id: 'ar_rompi', name: 'Rompi Polisi', desc: 'Tahan 25% damage', price: 30, emoji: '🦺', type: 'armor', value: 'rompi' },
  { id: 'ar_jaket', name: 'Jaket Kulit', desc: 'Tahan 40% damage', price: 60, emoji: '🧥', type: 'armor', value: 'jaket' },
  { id: 'ar_besi', name: 'Baju Zirah', desc: 'Tahan 55% damage', price: 120, emoji: '🛡️', type: 'armor', value: 'besi' },
  { id: 'ar_titan', name: 'Zirah Titan', desc: 'Tahan 70% damage', price: 280, emoji: '🛡️', type: 'armor', value: 'titan', minLevel: 10 },
  // Kosmetik superhero
  { id: 'co_super', name: 'Kostum Merah-Biru', desc: 'Kostum superhero!', price: 40, emoji: '🦸', type: 'cosmetic', value: 'super' },
  { id: 'co_bat', name: 'Ksatria Malam', desc: 'Kostum superhero!', price: 40, emoji: '🦇', type: 'cosmetic', value: 'bat' },
  { id: 'co_spider', name: 'Laba-laba Merah', desc: 'Kostum superhero!', price: 50, emoji: '🕷️', type: 'cosmetic', value: 'spider' },
  { id: 'co_iron', name: 'Baju Besi Emas', desc: 'Kostum superhero!', price: 60, emoji: '🤖', type: 'cosmetic', value: 'iron' },
  { id: 'co_captain', name: 'Kapten Bintang', desc: 'Kostum superhero!', price: 50, emoji: '⭐', type: 'cosmetic', value: 'captain' },
  { id: 'co_ninja', name: 'Ninja Bayangan', desc: 'Kostum superhero!', price: 40, emoji: '🥷', type: 'cosmetic', value: 'ninja' },
  // Makanan — heal % maxHp (ikut level hero, ga ketinggalan di floor tinggi)
  { id: 'fd_nasuduk', name: 'Nasi Uduk', desc: 'Heal 15% max HP', price: 10, emoji: '🍚', type: 'food', value: '15', healPct: 15 },
  { id: 'fd_soto', name: 'Soto Betawi', desc: 'Heal 25% max HP', price: 18, emoji: '🍲', type: 'food', value: '25', healPct: 25 },
  { id: 'fd_mieayam', name: 'Mie Ayam', desc: 'Heal 40% max HP', price: 30, emoji: '🍜', type: 'food', value: '40', healPct: 40, minLevel: 5 },
  { id: 'fd_rendang', name: 'Rendang', desc: 'Heal 60% max HP', price: 50, emoji: '🥘', type: 'food', value: '60', healPct: 60, minLevel: 10 },
  { id: 'fd_rawon', name: 'Rawon', desc: 'Heal 90% max HP', price: 80, emoji: '🍖', type: 'food', value: '90', healPct: 90, minLevel: 15 },
]

// Shop AI — item yang muncul ikut level hero:
// - filter item dengan minLevel <= level
// - harga food di-scale ikut level (gold income naik per floor, food tetep relevan)
export function getShopItems(level: number): ShopItem[] {
  return SHOP_ITEMS.filter((it) => (it.minLevel ?? 0) <= level).map((it) => {
    if (it.type !== 'food' || !it.healPct) return it
    // Harga food scale: ×(1 + (level-1)×0.1), bulatkan ke 5 terdekat
    const scaled = it.price * (1 + (level - 1) * 0.1)
    const rounded = Math.max(it.price, Math.round(scaled / 5) * 5)
    return { ...it, price: rounded }
  })
}

// Hasil beli — null kalo gagal (gold kurang)
export type BuyResult =
  | { ok: true; save: SaveData; note: string; healPct?: number }
  | { ok: false; note: string }

// Cek apakah barang uda dimiliki (kosmetik) / setara (armor/senjata lebih baik)
export function isOwned(item: ShopItem, save: SaveData): boolean {
  if (item.type === 'cosmetic') return (save.ownedCosmetics ?? []).includes(item.value)
  if (item.type === 'armor') return save.armorId === item.value
  if (item.type === 'weapon') return save.weaponId === item.value
  return false
}

export function canAfford(item: ShopItem, gold: number): boolean {
  return gold >= item.price
}

// Beli barang — mutate salinan save, return save baru
export function buyItem(item: ShopItem, save: SaveData): BuyResult {
  const gold = save.gold ?? 0
  if (gold < item.price) return { ok: false, note: 'Gold kurang!' }

  const next: SaveData = { ...save, gold: gold - item.price }
  switch (item.type) {
    case 'weapon':
      next.weaponId = item.value
      return { ok: true, save: next, note: `${item.name} dibeli!` }
    case 'armor':
      next.armorId = item.value
      return { ok: true, save: next, note: `${item.name} dipakai!` }
    case 'cosmetic': {
      const owned = [...(save.ownedCosmetics ?? [])]
      if (!owned.includes(item.value)) owned.push(item.value)
      next.ownedCosmetics = owned
      next.cosmeticId = item.value
      return { ok: true, save: next, note: `${item.name} dipakai!` }
    }
    case 'food': {
      // Heal % maxHp — GameScene hitung actual dari maxHp hero
      return { ok: true, save: next, note: `Heal ${item.healPct ?? 0}% HP`, healPct: item.healPct ?? 0 }
    }
  }
}
