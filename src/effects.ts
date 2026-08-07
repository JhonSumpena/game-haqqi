// ===== Efek status: buff & debuff =====
//
// Satu daftar terpusat, bukan efek yang ditempel ad-hoc di sana-sini. Dulu
// cuma ada satu efek (jaring laba-laba) dan itu pun ditulis langsung di
// GameScene pakai data field sendiri — nambah efek kedua berarti nyalin
// polanya lagi dan lagi.
//
// Aturan main:
//   - Efek nempel di HERO. Sumbernya bisa musuh (debuff), makanan, senjata,
//     atau armor (buff).
//   - Host yang menghitung. Client cuma ikut supaya prediksi geraknya sama —
//     kalau client ga ikut melambat/menguat, dua sisi langsung beda kecepatan
//     dan hero-nya balik kerasa "ketahan" (bug yang udah pernah kita kejar).
//   - Pengali digabung dengan cara DIKALI, jadi dua efek yang sama arah ga
//     saling menimpa tapi juga ga meledak.

export type EfekId =
  // --- debuff dari musuh ---
  | 'jaring' // laba-laba: gerak lambat
  | 'racun' // ular / jamur: HP terkikis pelan
  | 'bakar' // banaspati / hantu api: HP terkikis cepat tapi sebentar
  | 'lemah' // kunti / drakula: damage turun
  | 'gemetar' // genderuwo / golem: serangan jadi lambat
  // --- buff dari makanan / senjata / armor ---
  | 'kenyang' // makanan berat: HP pulih pelan
  | 'gesit' // makanan ringan / job agi: gerak & serang lebih cepat
  | 'garang' // senjata berat: damage naik
  | 'tameng' // armor tebal: damage masuk berkurang

export interface EfekSpec {
  nama: string
  buff: boolean
  warna: string // dipakai buat tint hero & ikon HUD
  // Pengali (1 = ga ngaruh)
  laju?: number // kecepatan jalan
  damage?: number // damage serangan
  cooldown?: number // >1 = serangan jadi lebih lambat
  tahan?: number // pengurangan damage masuk, 0..0.6
  // Per detik: minus = kena damage, plus = sembuh. Dalam % maxHp.
  hpPerDetik?: number
  durasiDefault: number // ms
}

export const EFEK: Record<EfekId, EfekSpec> = {
  jaring: { nama: 'Terjerat', buff: false, warna: '#d8e4f0', laju: 0.45, durasiDefault: 1600 },
  racun: { nama: 'Keracunan', buff: false, warna: '#7ee08a', hpPerDetik: -2.2, durasiDefault: 5000 },
  bakar: { nama: 'Terbakar', buff: false, warna: '#ff9a4d', hpPerDetik: -4.5, durasiDefault: 2600 },
  lemah: { nama: 'Lemas', buff: false, warna: '#c9a7ff', damage: 0.65, durasiDefault: 4000 },
  gemetar: { nama: 'Gemetar', buff: false, warna: '#ffd93d', cooldown: 1.5, durasiDefault: 3000 },

  kenyang: { nama: 'Kenyang', buff: true, warna: '#7ed957', hpPerDetik: 3.2, durasiDefault: 6000 },
  gesit: { nama: 'Gesit', buff: true, warna: '#5ad0ff', laju: 1.28, cooldown: 0.78, durasiDefault: 8000 },
  garang: { nama: 'Garang', buff: true, warna: '#ff6b6b', damage: 1.35, durasiDefault: 8000 },
  tameng: { nama: 'Tameng', buff: true, warna: '#8fa8ff', tahan: 0.3, durasiDefault: 6000 },
}

export const SEMUA_EFEK = Object.keys(EFEK) as EfekId[]

// Kantong efek aktif di satu hero: id -> waktu kedaluwarsa (ms, jam scene)
export type KantongEfek = Partial<Record<EfekId, number>>

export function pasangEfek(kantong: KantongEfek, id: EfekId, sekarang: number, durasi?: number): KantongEfek {
  const sampai = sekarang + (durasi ?? EFEK[id].durasiDefault)
  // Perpanjang, bukan reset — kena racun dua kali berturut-turut mestinya
  // makin lama, bukan malah ke-reset ke durasi awal
  if ((kantong[id] ?? 0) < sampai) kantong[id] = sampai
  return kantong
}

export function efekAktif(kantong: KantongEfek, sekarang: number): EfekId[] {
  return (Object.keys(kantong) as EfekId[]).filter((id) => (kantong[id] ?? 0) > sekarang)
}

export interface GabunganEfek {
  laju: number
  damage: number
  cooldown: number
  tahan: number
  hpPerDetik: number
}

// Gabungkan semua efek yang lagi aktif jadi satu set pengali.
// Pengali dikali (bukan dijumlah) supaya dua buff sejenis ga bikin angkanya
// meledak; hpPerDetik dijumlah karena itu laju, bukan pengali.
export function gabungEfek(kantong: KantongEfek, sekarang: number): GabunganEfek {
  const g: GabunganEfek = { laju: 1, damage: 1, cooldown: 1, tahan: 0, hpPerDetik: 0 }
  for (const id of efekAktif(kantong, sekarang)) {
    const e = EFEK[id]
    if (e.laju) g.laju *= e.laju
    if (e.damage) g.damage *= e.damage
    if (e.cooldown) g.cooldown *= e.cooldown
    if (e.tahan) g.tahan += e.tahan
    if (e.hpPerDetik) g.hpPerDetik += e.hpPerDetik
  }
  // Batas atas ketahanan — biar numpuk armor + tameng ga bikin kebal total
  g.tahan = Math.min(0.75, g.tahan)
  return g
}

// ===== Sumber efek =====

// Debuff yang dilepas musuh waktu kena serangannya. Key = key musuh.
export const EFEK_MUSUH: Record<string, EfekId> = {
  laba_laba: 'jaring',
  laba_laba_ratu: 'jaring',
  ular_mistis: 'racun',
  jamur_beracun: 'racun',
  lintah_raksasa: 'racun',
  banaspati: 'bakar',
  hantu_api: 'bakar',
  ghost_kunti: 'lemah',
  boss_kunti: 'lemah',
  ghost_drakula: 'lemah',
  ghost_vampir: 'lemah',
  genderuwo: 'gemetar',
  boss_genderuwo: 'gemetar',
  golem_batu: 'gemetar',
  ghost_buto_ijo: 'gemetar',
  boss_butoijo: 'gemetar',
}

// Buff dari makanan. Makin berat makanannya, makin bagus efeknya —
// jadi harga di toko kebayar bukan cuma dari jumlah heal.
export const EFEK_MAKANAN: Record<string, EfekId> = {
  fd_nasuduk: 'kenyang',
  fd_soto: 'kenyang',
  fd_mieayam: 'gesit',
  fd_rendang: 'garang',
  fd_rawon: 'garang',
}

// Buff pasif dari senjata yang lagi dipegang — nempel terus selama dipakai.
export const EFEK_SENJATA: Record<string, EfekId> = {
  katana: 'gesit', // ringan & tajam
  shotgun: 'garang', // berat, sekali hantam
}

// Buff pasif dari armor tier atas
export const EFEK_ARMOR: Record<string, EfekId> = {
  besi: 'tameng',
  titan: 'tameng',
}
