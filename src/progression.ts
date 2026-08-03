// Progresi RPG: XP → level → stat bonus

export const MAX_LEVEL = 30

// Total XP yang dibutuhkan buat naik ke level berikutnya
export function xpForLevel(level: number): number {
  // Naik tiap level makin berat: 20 + 8*(level-1)
  return 20 + 8 * (level - 1)
}

// Level dari total XP — iterasi dari level 1
export function levelFromXp(totalXp: number): number {
  let level = 1
  let remaining = totalXp
  while (level < MAX_LEVEL) {
    const need = xpForLevel(level)
    if (remaining < need) break
    remaining -= need
    level++
  }
  return level
}

// Stat bonus kumulatif di level tertentu (level 1 = 0 bonus)
export function statBonus(level: number): { hp: number; damage: number } {
  return {
    hp: (level - 1) * 3,
    damage: Math.floor((level - 1) / 3),
  }
}

// ===== Formula stat hero =====
// Ditaruh di sini (bukan inline di GameScene) karena dulu rumusnya dicopy di
// createHero() DAN applyStatsToHeroes() — gampang beda kalau salah satu diubah.

export interface JobStats {
  baseStr: number
  baseVit: number
  dmgMult: number
}

// HP dasar sengaja tebal: di mode adventure pemain mulai level 1, solo, tanpa
// armor. Sebelumnya Haqi cuma 10 HP dan Shaka 5 HP — padahal musuh floor 1
// mukul 9-11, jadi mati sekali kena.
export function heroMaxHp(baseHp: number, job: JobStats, vit: number, level: number): number {
  return baseHp * 2 + 6 + job.baseVit * 2 + vit * 3 + statBonus(level).hp
}

// Damage senjata AKHIRNYA kepakai. Sebelumnya WEAPONS[..].damage ga pernah
// dibaca sama sekali — beli Katana 220 gold cuma nambah jangkauan, damage tetap.
export function heroDamage(
  baseDamage: number,
  weaponDamage: number,
  job: JobStats,
  str: number,
  level: number
): number {
  const raw = baseDamage + weaponDamage + job.baseStr + str + statBonus(level).damage
  return Math.max(1, Math.round(raw * job.dmgMult))
}
