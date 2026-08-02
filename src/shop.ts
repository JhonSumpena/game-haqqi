// Shop — barang dagangan + logika beli
import type { SaveData } from './config'

export interface ShopItem {
  id: string
  name: string
  desc: string
  price: number
  emoji: string
  // tipe: weapon | armor | cosmetic | food
  type: 'weapon' | 'armor' | 'cosmetic' | 'food'
  // value: weaponId | armorId | cosmeticId | heal amount
  value: string
}

export const SHOP_ITEMS: ShopItem[] = [
  // Senjata — lebih mahal dari upgrade bab, bisa dibeli lebih awal
  { id: 'wp_police', name: 'Senjata Polisi', desc: 'Damage +1', price: 50, emoji: '🔫', type: 'weapon', value: 'police' },
  { id: 'wp_bat', name: 'Stik Bisbol', desc: 'Damage +2', price: 90, emoji: '🏏', type: 'weapon', value: 'bat' },
  // Armor — kurangi damage zombie
  { id: 'ar_rompi', name: 'Rompi Polisi', desc: 'Tahan 25% damage', price: 30, emoji: '🦺', type: 'armor', value: 'rompi' },
  { id: 'ar_jaket', name: 'Jaket Kulit', desc: 'Tahan 40% damage', price: 60, emoji: '🧥', type: 'armor', value: 'jaket' },
  { id: 'ar_besi', name: 'Baju Zirah', desc: 'Tahan 55% damage', price: 120, emoji: '🛡️', type: 'armor', value: 'besi' },
  // Kosmetik superhero
  { id: 'co_super', name: 'Kostum Merah-Biru', desc: 'Kostum superhero!', price: 40, emoji: '🦸', type: 'cosmetic', value: 'super' },
  { id: 'co_bat', name: 'Ksatria Malam', desc: 'Kostum superhero!', price: 40, emoji: '🦇', type: 'cosmetic', value: 'bat' },
  { id: 'co_spider', name: 'Laba-laba Merah', desc: 'Kostum superhero!', price: 50, emoji: '🕷️', type: 'cosmetic', value: 'spider' },
  { id: 'co_iron', name: 'Baju Besi Emas', desc: 'Kostum superhero!', price: 60, emoji: '🤖', type: 'cosmetic', value: 'iron' },
  { id: 'co_captain', name: 'Kapten Bintang', desc: 'Kostum superhero!', price: 50, emoji: '⭐', type: 'cosmetic', value: 'captain' },
  { id: 'co_ninja', name: 'Ninja Bayangan', desc: 'Kostum superhero!', price: 40, emoji: '🥷', type: 'cosmetic', value: 'ninja' },
  // Makanan — heal instan
  { id: 'fd_nasuduk', name: 'Nasi Uduk', desc: 'Heal +3', price: 10, emoji: '🍚', type: 'food', value: '3' },
  { id: 'fd_soto', name: 'Soto Betawi', desc: 'Heal +5', price: 18, emoji: '🍲', type: 'food', value: '5' },
]

// Hasil beli — null kalo gagal (gold kurang)
export type BuyResult =
  | { ok: true; save: SaveData; note: string; heal?: number }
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
      // Heal hero utama
      const heal = parseInt(item.value, 10) || 0
      // HP restore dilakukan di GameScene (butuh konteks hero) — di sini cuma bayar
      return { ok: true, save: next, note: `Heal +${heal}`, heal }
    }
  }
}
