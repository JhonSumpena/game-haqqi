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
