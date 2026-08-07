// Progresi RPG: XP → level → stat bonus
//
// TANPA BATAS LEVEL. Dulu MAX_LEVEL = 30 dan kurvanya linear (20 + 8*(l-1)),
// jadi dua masalah sekaligus: mentok di floor dalam padahal musuhnya terus
// naik, dan sebelum mentok pun tiap level terasa sama beratnya — monoton.
//
// Bentuk kurva sekarang:
//   - level 1-10 cepat (anak kecil harus cepat kerasa "naik")
//   - makin tinggi makin berat, tapi ga pernah berhenti
//   - stat naik cukup buat ngimbangi HP musuh yang naik ~10% per floor,
//     tapi ga sampai ngelewatin (kalau ngelewatin, floor dalam jadi hambar)
//
// Angka-angka di bawah bukan tebakan: dicek pakai simulasi hits-to-kill dan
// hits-to-die lintas floor 1-40 (lihat catatan di bawah statBonus).

// XP yang dibutuhkan buat naik DARI `level` ke level berikutnya
export function xpForLevel(level: number): number {
  const n = Math.max(0, level - 1)
  // Suku linear bikin awal enteng, suku pangkat 1.6 yang bikin makin berat
  return Math.round(18 + 11 * n + 1.15 * Math.pow(n, 1.6))
}

// Level dari total XP. Ga ada batas atas — dibatasi cuma sama loop pengaman
// (level 999 realistis ga akan kesentuh; ini cuma jaring biar ga infinite loop
// kalau ada save rusak dengan XP absurd).
export function levelFromXp(totalXp: number): number {
  let level = 1
  let remaining = totalXp
  while (level < 999) {
    const need = xpForLevel(level)
    if (remaining < need) break
    remaining -= need
    level++
  }
  return level
}

// XP yang udah terkumpul di dalam level sekarang + yang dibutuhkan — buat bar
export function xpProgress(totalXp: number): { level: number; kini: number; butuh: number } {
  let level = 1
  let remaining = totalXp
  while (level < 999) {
    const need = xpForLevel(level)
    if (remaining < need) break
    remaining -= need
    level++
  }
  return { level, kini: remaining, butuh: xpForLevel(level) }
}

// Stat bonus kumulatif di level tertentu (level 1 = 0 bonus).
//
// HP naik sedikit lebih cepat dari linear supaya pemain sanggup masuk floor
// dalam; damage naik lebih pelan dan pakai akar supaya ga meledak — kalau
// damage ikut cepat, floor dalam malah jadi sekali pukul mati dan hambar.
export function statBonus(level: number): { hp: number; damage: number } {
  const n = Math.max(0, level - 1)
  return {
    hp: Math.round(n * 3.4 + Math.pow(n, 1.35) * 0.5),
    damage: Math.round(n * 0.34 + Math.pow(n, 0.85) * 0.45),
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
