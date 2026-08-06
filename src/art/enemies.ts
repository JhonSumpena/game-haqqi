import Phaser from 'phaser'
import { tone, shade, INK, ovalPx, ovalTopPx, rrPx, pxRect as px } from './palette'
import { ENEMIES, BOSS_FRAME, type ArtSpec, type EnemySpec } from '../enemies_data'

// ===== Musuh chibi — digambar dari resep, bukan satu fungsi per musuh =====
// Dulu tiap musuh punya fungsi gambarnya sendiri (9 musuh = 9 fungsi, ~470
// baris). Buat 35+ musuh cara itu ga kepakai, dan gayanya jadi ga seragam.
//
// Sekarang: 6 bentuk dasar + tempelan fitur. Musuh baru cukup nambah satu
// baris data di enemies_data.ts.
//
// Semua digambar di ruang 48x48. Boss pakai frame 96 — di-scale 2x PERSIS
// (integer), jadi tetap tajam per pixel, cuma tiap pixel jadi 2x2.

export const EFRAME = 48
const GROUND = 45

// Semua musuh punya mata menyala + bayangan: dua hal ini yang bikin sekumpulan
// bentuk beda-beda tetap kebaca sebagai "satu keluarga musuh".
function bayangan(ctx: CanvasRenderingContext2D, cx: number, rx: number, y = GROUND) {
  ctx.fillStyle = 'rgba(0,0,0,0.30)'
  ctx.beginPath()
  ctx.ellipse(cx, y, rx, Math.max(2, rx * 0.32), 0, 0, Math.PI * 2)
  ctx.fill()
}

function mataNyala(ctx: CanvasRenderingContext2D, cx: number, cy: number, warna: string, jarak: number, r: number) {
  for (const dx of [-jarak, jarak]) {
    ovalPx(ctx, cx + dx, cy, r + 1, r + 1, 'rgba(0,0,0,0.55)')
    ovalPx(ctx, cx + dx, cy, r, r, warna)
    px(ctx, cx + dx - 1, cy - 1, 1, 1, '#ffffff')
  }
}

// ===== Bentuk dasar =====

// Humanoid jalan — zombie, tengkorak, tuyul, anak
function bentukZombi(ctx: CanvasRenderingContext2D, cx: number, a: ArtSpec, step: number) {
  const k = a.ukuran
  const kulit = tone(a.kulit)
  const baju = tone(a.baju ?? a.kulit)
  const goyang = step % 2 === 0 ? 1 : -1
  const angkatL = step === 0 ? 3 : step === 2 ? 0 : 1
  const angkatR = step === 2 ? 3 : step === 0 ? 0 : 1

  const kakiY = GROUND - Math.round(9 * k)
  const badanH = Math.round(13 * k)
  const badanW = Math.round(15 * k)
  const badanY = kakiY - badanH + 2
  const kepalaR = Math.round(9 * k)
  const kepalaCy = badanY - kepalaR + 2

  bayangan(ctx, cx, Math.round(9 * k))

  // Kaki
  const lebarKaki = Math.max(3, Math.round(5 * k))
  rrPx(ctx, cx - Math.round(6 * k), kakiY - angkatL, lebarKaki, Math.round(10 * k), 2, baju.out)
  rrPx(ctx, cx + Math.round(6 * k) - lebarKaki, kakiY - angkatR, lebarKaki, Math.round(10 * k), 2, baju.out)

  // Badan
  rrPx(ctx, cx - badanW / 2, badanY, badanW, badanH, Math.round(4 * k), baju.out)
  rrPx(ctx, cx - badanW / 2 + 1, badanY + 1, badanW - 2, badanH - 2, Math.round(3 * k), baju.base)
  px(ctx, cx - badanW / 2 + 2, badanY + 1, badanW - 4, 1, baju.light)

  // Lengan menjulur ke depan (khas zombie) — ayun berlawanan kaki
  const lenganY = badanY + Math.round(2 * k)
  const lebarLengan = Math.max(3, Math.round(4 * k))
  const panjangLengan = Math.round(11 * k)
  rrPx(ctx, cx - badanW / 2 - lebarLengan + 1, lenganY + goyang, lebarLengan, panjangLengan, 2, kulit.out)
  rrPx(ctx, cx + badanW / 2 - 1, lenganY - goyang, lebarLengan, panjangLengan, 2, kulit.out)
  rrPx(ctx, cx - badanW / 2 - lebarLengan + 2, lenganY + 1 + goyang, lebarLengan - 2, panjangLengan - 2, 1, kulit.base)
  rrPx(ctx, cx + badanW / 2, lenganY + 1 - goyang, lebarLengan - 2, panjangLengan - 2, 1, kulit.base)

  // Kepala bulat gede
  ovalPx(ctx, cx, kepalaCy, kepalaR + 1, kepalaR, INK)
  ovalPx(ctx, cx, kepalaCy, kepalaR, kepalaR - 1, kulit.out)
  ovalPx(ctx, cx, kepalaCy, kepalaR - 1, kepalaR - 2, kulit.base)
  ovalPx(ctx, cx - Math.round(3 * k), kepalaCy - Math.round(3 * k), Math.round(3 * k), Math.round(2 * k), kulit.light)

  return { cx, kepalaCy, kepalaR, badanY, badanW, badanH, kakiY, k }
}

// Melayang — pocong, kunti, banaspati, roh kabut
function bentukHantu(ctx: CanvasRenderingContext2D, cx: number, a: ArtSpec, step: number) {
  const k = a.ukuran
  const kulit = tone(a.kulit)
  const apung = step % 2 === 0 ? 0 : -2

  const kepalaR = Math.round(10 * k)
  const kepalaCy = Math.round(15 * k) + apung
  const ekorBawah = GROUND - Math.round(2 * k) + apung
  const lebar = Math.round(11 * k)

  bayangan(ctx, cx, Math.round(7 * k))

  // Badan meruncing ke bawah + ujung bergelombang (bukan dipotong lurus)
  ctx.fillStyle = kulit.out
  for (let y = kepalaCy; y <= ekorBawah; y++) {
    const t = (y - kepalaCy) / Math.max(1, ekorBawah - kepalaCy)
    let w = Math.round(lebar * (1 - t * 0.35))
    // Ujung bawah bergelombang — kesan melayang, bukan patung
    if (t > 0.82) {
      const gel = Math.sin((y + step * 2) * 1.1) * 2
      w = Math.round(w * 0.75 + gel)
    }
    if (w > 0) ctx.fillRect(cx - w, y, w * 2, 1)
  }
  ctx.fillStyle = kulit.base
  for (let y = kepalaCy; y <= ekorBawah - 2; y++) {
    const t = (y - kepalaCy) / Math.max(1, ekorBawah - kepalaCy)
    let w = Math.round((lebar - 1) * (1 - t * 0.35)) - 1
    if (t > 0.82) w = Math.round(w * 0.7)
    if (w > 0) ctx.fillRect(cx - w, y, w * 2, 1)
  }

  ovalPx(ctx, cx, kepalaCy, kepalaR + 1, kepalaR, kulit.out)
  ovalPx(ctx, cx, kepalaCy, kepalaR, kepalaR - 1, kulit.base)
  ovalPx(ctx, cx - Math.round(3 * k), kepalaCy - Math.round(4 * k), Math.round(3 * k), Math.round(2 * k), kulit.light)

  return { cx, kepalaCy, kepalaR, badanY: kepalaCy, badanW: lebar * 2, badanH: ekorBawah - kepalaCy, kakiY: ekorBawah, k }
}

// Gumpalan — slime, jamur, lintah
function bentukBlob(ctx: CanvasRenderingContext2D, cx: number, a: ArtSpec, step: number) {
  const k = a.ukuran
  const kulit = tone(a.kulit)
  // Squash-stretch: gumpalan mesti kelihatan lembek
  const gepeng = step % 2 === 0 ? 1 : -1
  const rx = Math.round(12 * k) + gepeng
  const ry = Math.round(10 * k) - gepeng
  const cy = GROUND - ry

  bayangan(ctx, cx, rx - 1)
  ovalPx(ctx, cx, cy, rx + 1, ry + 1, kulit.out)
  ovalPx(ctx, cx, cy, rx, ry, kulit.base)
  // Kilau atas-kiri + bagian bawah lebih pekat (kesan cairan)
  ovalPx(ctx, cx - Math.round(rx * 0.35), cy - Math.round(ry * 0.4), Math.round(rx * 0.34), Math.round(ry * 0.26), kulit.light)
  ovalPx(ctx, cx, cy + Math.round(ry * 0.55), Math.round(rx * 0.7), Math.round(ry * 0.28), kulit.dark)
  // Tetesan
  px(ctx, cx + rx - 2, cy - 1, 2, 4, kulit.base)
  px(ctx, cx - rx, cy + 1, 2, 3, kulit.base)

  return { cx, kepalaCy: cy - Math.round(ry * 0.2), kepalaR: rx, badanY: cy, badanW: rx * 2, badanH: ry * 2, kakiY: GROUND, k }
}

// Binatang merayap — tikus, monyet, kalajengking, ular, laba-laba
function bentukHewan(ctx: CanvasRenderingContext2D, cx: number, a: ArtSpec, step: number) {
  const k = a.ukuran
  const kulit = tone(a.kulit)
  const bob = step % 2 === 0 ? 0 : -1

  const badanRx = Math.round(11 * k)
  const badanRy = Math.round(7 * k)
  const badanCy = GROUND - Math.round(7 * k) + bob

  bayangan(ctx, cx, badanRx)

  // Kaki pendek (4) — gerak bergantian. Laba-laba punya kakinya sendiri
  // (fitur 'jaring'), jadi jangan dobel.
  if (!a.fitur?.includes('jaring')) {
    const kakiH = Math.round(5 * k)
    for (let i = 0; i < 4; i++) {
      const kx = cx - badanRx + 2 + i * Math.round((badanRx * 2 - 4) / 3)
      const naik = (i + step) % 2 === 0 ? 1 : 0
      rrPx(ctx, kx, badanCy + badanRy - 1 - naik, 3, kakiH, 1, kulit.out)
    }
  }

  // Badan lonjong
  ovalPx(ctx, cx, badanCy, badanRx + 1, badanRy + 1, kulit.out)
  ovalPx(ctx, cx, badanCy, badanRx, badanRy, kulit.base)
  ovalPx(ctx, cx - Math.round(badanRx * 0.3), badanCy - Math.round(badanRy * 0.45), Math.round(badanRx * 0.35), Math.round(badanRy * 0.3), kulit.light)

  // Kepala di depan (kanan)
  const kepalaR = Math.round(5.5 * k)
  const kepalaCx = cx + badanRx - Math.round(2 * k)
  const kepalaCy = badanCy - Math.round(2 * k)
  ovalPx(ctx, kepalaCx, kepalaCy, kepalaR + 1, kepalaR, kulit.out)
  ovalPx(ctx, kepalaCx, kepalaCy, kepalaR, kepalaR - 1, kulit.base)
  // Telinga kecil
  ovalPx(ctx, kepalaCx - Math.round(2 * k), kepalaCy - kepalaR, Math.round(2 * k), Math.round(2 * k), kulit.dark)

  return { cx: kepalaCx, kepalaCy, kepalaR, badanY: badanCy, badanW: badanRx * 2, badanH: badanRy * 2, kakiY: GROUND, k, pusat: cx }
}

// Bersayap — kelelawar, gagak, kuyang, leak
function bentukTerbang(ctx: CanvasRenderingContext2D, cx: number, a: ArtSpec, step: number) {
  const k = a.ukuran
  const kulit = tone(a.kulit)
  const kepakan = step % 2 === 0 ? 0 : 1

  const badanRx = Math.round(6 * k)
  const badanRy = Math.round(7 * k)
  const cy = Math.round(20 * k) + (step % 2 === 0 ? 0 : -2)

  bayangan(ctx, cx, Math.round(6 * k), GROUND)

  // Sayap — naik-turun jelas biar kebaca terbang
  const sayapW = Math.round(13 * k)
  const sayapH = Math.round(8 * k)
  const sy = cy - Math.round(2 * k) - kepakan * Math.round(4 * k)
  for (const arah of [-1, 1]) {
    const x0 = cx + arah * badanRx
    ctx.fillStyle = kulit.out
    for (let i = 0; i < sayapW; i++) {
      const t = i / sayapW
      const h = Math.round(sayapH * (1 - t * t))
      if (h <= 0) continue
      ctx.fillRect(x0 + arah * i - (arah < 0 ? 1 : 0), sy + Math.round(t * 3 * k), 1, h)
    }
  }

  ovalPx(ctx, cx, cy, badanRx + 1, badanRy + 1, kulit.out)
  ovalPx(ctx, cx, cy, badanRx, badanRy, kulit.base)
  const kepalaR = Math.round(5 * k)
  const kepalaCy = cy - badanRy - kepalaR + 2
  ovalPx(ctx, cx, kepalaCy, kepalaR + 1, kepalaR, kulit.out)
  ovalPx(ctx, cx, kepalaCy, kepalaR, kepalaR - 1, kulit.base)
  // Telinga runcing
  for (const arah of [-1, 1]) {
    px(ctx, cx + arah * Math.round(3 * k), kepalaCy - kepalaR - 2, 2, 3, kulit.out)
  }

  return { cx, kepalaCy, kepalaR, badanY: cy - badanRy, badanW: badanRx * 2, badanH: badanRy * 2, kakiY: cy + badanRy, k }
}

// Bongsor — brute, genderuwo, golem, buto ijo, raja zombie
function bentukRaksasa(ctx: CanvasRenderingContext2D, cx: number, a: ArtSpec, step: number) {
  const k = a.ukuran
  const kulit = tone(a.kulit)
  const baju = a.baju ? tone(a.baju) : kulit
  const berat = step % 2 === 0 ? 0 : 1

  const badanW = Math.round(24 * k)
  const badanH = Math.round(17 * k)
  const kakiY = GROUND - Math.round(7 * k)
  const badanY = kakiY - badanH + 1 + berat
  const kepalaR = Math.round(8 * k)
  const kepalaCy = badanY - kepalaR + 3

  bayangan(ctx, cx, Math.round(13 * k))

  // Kaki bongsor
  const kw = Math.round(8 * k)
  rrPx(ctx, cx - Math.round(9 * k), kakiY + berat, kw, Math.round(9 * k), 3, baju.out)
  rrPx(ctx, cx + Math.round(9 * k) - kw, kakiY - berat, kw, Math.round(9 * k), 3, baju.out)

  // Badan lebar + bahu bulat
  rrPx(ctx, cx - badanW / 2, badanY, badanW, badanH, Math.round(7 * k), kulit.out)
  rrPx(ctx, cx - badanW / 2 + 1, badanY + 1, badanW - 2, badanH - 2, Math.round(6 * k), kulit.base)
  ovalPx(ctx, cx - Math.round(6 * k), badanY + Math.round(4 * k), Math.round(5 * k), Math.round(3 * k), kulit.light)
  if (a.baju) {
    rrPx(ctx, cx - badanW / 2 + 2, badanY + Math.round(7 * k), badanW - 4, badanH - Math.round(7 * k) - 1, 3, baju.base)
  }

  // Lengan gede menggantung
  const lw = Math.round(7 * k)
  const lh = Math.round(15 * k)
  rrPx(ctx, cx - badanW / 2 - lw + 2, badanY + Math.round(2 * k) - berat, lw, lh, 3, kulit.out)
  rrPx(ctx, cx + badanW / 2 - 2, badanY + Math.round(2 * k) + berat, lw, lh, 3, kulit.out)
  rrPx(ctx, cx - badanW / 2 - lw + 3, badanY + Math.round(3 * k) - berat, lw - 2, lh - 2, 2, kulit.base)
  rrPx(ctx, cx + badanW / 2 - 1, badanY + Math.round(3 * k) + berat, lw - 2, lh - 2, 2, kulit.base)

  // Kepala kecil (bikin badannya kelihatan makin gede)
  ovalPx(ctx, cx, kepalaCy, kepalaR + 1, kepalaR, kulit.out)
  ovalPx(ctx, cx, kepalaCy, kepalaR, kepalaR - 1, kulit.base)

  return { cx, kepalaCy, kepalaR, badanY, badanW, badanH, kakiY, k }
}

type Anatomi = ReturnType<typeof bentukZombi> & { pusat?: number }

// ===== Fitur tempelan =====
function gambarFitur(ctx: CanvasRenderingContext2D, a: ArtSpec, an: Anatomi, step: number) {
  const { cx, kepalaCy, kepalaR, badanY, badanW, badanH, k } = an
  const kulit = tone(a.kulit)
  const f = new Set(a.fitur ?? [])

  if (f.has('jubah')) {
    const j = tone(shade(a.baju ?? '#3a1f3a', -0.1))
    rrPx(ctx, cx - badanW / 2 - Math.round(4 * k), badanY - 2, badanW + Math.round(8 * k), badanH + Math.round(9 * k), Math.round(5 * k), j.out)
    rrPx(ctx, cx - badanW / 2 - Math.round(3 * k), badanY - 1, badanW + Math.round(6 * k), badanH + Math.round(7 * k), Math.round(4 * k), j.base)
  }
  if (f.has('jaring')) {
    // Kaki laba-laba: 4 pasang, tekuk ke ATAS dulu baru turun ke tanah.
    // Harus keluar jauh dari badan — versi pertama cuma sepanjang jari-jari
    // badannya sendiri, jadi kakinya ketutup badan dan cuma kelihatan
    // gumpalan gelap.
    const p = an.pusat ?? cx
    const bodyRx = badanW / 2
    for (let i = 0; i < 4; i++) {
      const naik = (i + step) % 2 === 0 ? 2 : 0
      const jauh = Math.round((7 + i * 4) * k)
      const tinggiLutut = Math.round((11 - i * 1.5) * k)
      for (const arah of [-1, 1]) {
        const x0 = p + arah * Math.round(bodyRx * 0.6)
        const y0 = badanY
        const lx = p + arah * (bodyRx + jauh)
        const ly = y0 - tinggiLutut - naik
        garis(ctx, x0, y0, lx, ly, INK)
        garis(ctx, lx, ly, lx + arah * Math.round(3 * k), GROUND - 2, INK)
      }
    }
  }
  if (f.has('ekor')) {
    const p = an.pusat ?? cx
    const e = tone(a.kulit)
    ctx.fillStyle = e.out
    for (let i = 0; i < Math.round(12 * k); i++) {
      const t = i / (12 * k)
      const ex = p - Math.round(11 * k) - i
      const ey = badanY + Math.round(2 * k) - Math.round(Math.sin(t * 2.6 + step) * 5 * k)
      ctx.fillRect(ex, ey, 2, 2)
    }
  }
  if (f.has('sayap') && a.bentuk !== 'terbang') {
    const w = tone(shade(a.kulit, -0.25))
    for (const arah of [-1, 1]) {
      ovalPx(ctx, cx + arah * Math.round(11 * k), badanY + Math.round(3 * k), Math.round(6 * k), Math.round(8 * k), w.out)
    }
  }
  if (f.has('kafan')) {
    // Ikatan tali atas & bawah + lipatan kain
    const t = tone('#c8b98a')
    px(ctx, cx - Math.round(9 * k), kepalaCy - Math.round(6 * k), Math.round(18 * k), Math.round(3 * k), t.base)
    px(ctx, cx - Math.round(8 * k), badanY + Math.round(12 * k), Math.round(16 * k), Math.round(3 * k), t.base)
    px(ctx, cx - Math.round(2 * k), kepalaCy - Math.round(8 * k), Math.round(4 * k), Math.round(3 * k), t.dark)
  }
  if (f.has('rambutPanjang')) {
    const r = tone('#14121a')
    // Tirai rambut nutup separuh muka + menjuntai panjang
    ovalTopPx(ctx, cx, kepalaCy, kepalaR + 1, kepalaR, Math.round(kepalaR * 0.35), r.base)
    for (let i = -3; i <= 3; i++) {
      const hx = cx + i * Math.round(3 * k)
      const hh = Math.round((14 + Math.abs(i) * 2) * k)
      px(ctx, hx - 1, kepalaCy, 3, hh, r.base)
    }
    px(ctx, cx - Math.round(5 * k), kepalaCy - Math.round(5 * k), Math.round(4 * k), 2, shade('#14121a', 0.4))
  }
  if (f.has('tulang')) {
    // Rusuk + rongga mata gelap (dipakai sebelum mata digambar)
    const b = tone('#e8e4d6')
    for (let i = 0; i < 3; i++) {
      px(ctx, cx - Math.round(5 * k), badanY + Math.round((3 + i * 3) * k), Math.round(10 * k), 1, b.dark)
    }
    px(ctx, cx - 1, badanY + Math.round(2 * k), 2, Math.round(9 * k), b.dark)
  }
  if (f.has('perban')) {
    const b = tone('#d8d0bc')
    px(ctx, cx - Math.round(7 * k), badanY + Math.round(4 * k), Math.round(14 * k), 2, b.base)
    px(ctx, cx - Math.round(6 * k), badanY + Math.round(8 * k), Math.round(12 * k), 2, b.base)
    px(ctx, cx - kepalaR, kepalaCy - Math.round(2 * k), Math.round(kepalaR * 1.2), 2, b.base)
  }
  if (f.has('batu')) {
    const b = tone(a.kulit)
    for (const [dx, dy] of [[-5, 2], [3, 5], [-2, 9], [6, 1]]) {
      px(ctx, cx + Math.round(dx * k), badanY + Math.round(dy * k), Math.round(3 * k), 1, b.dark)
    }
    px(ctx, cx - Math.round(3 * k), kepalaCy + Math.round(2 * k), Math.round(5 * k), 1, b.dark)
  }
  if (f.has('hazmat')) {
    // Tudung kaca + tabung udara
    ovalPx(ctx, cx, kepalaCy, kepalaR + 2, kepalaR + 1, 'rgba(180,230,255,0.30)')
    px(ctx, cx - kepalaR - 1, kepalaCy - 2, Math.round(2 * k), Math.round(5 * k), '#c8d8e0')
    rrPx(ctx, cx + badanW / 2 - 2, badanY + Math.round(3 * k), Math.round(4 * k), Math.round(9 * k), 2, '#9aa5b1')
  }
  if (f.has('topi')) {
    // Caping petani — kerucut lebar
    const t = tone('#c9a961')
    ctx.fillStyle = t.out
    const lebar = Math.round(14 * k)
    for (let i = 0; i < Math.round(7 * k); i++) {
      const w = Math.round(lebar * (i / (7 * k)))
      ctx.fillRect(cx - w, kepalaCy - kepalaR - Math.round(6 * k) + i, w * 2, 1)
    }
    px(ctx, cx - lebar, kepalaCy - kepalaR + 1, lebar * 2, 2, t.base)
  }
  if (f.has('helm')) {
    const h = tone('#9aa5b1')
    ovalTopPx(ctx, cx, kepalaCy - 1, kepalaR + 1, kepalaR, -Math.round(kepalaR * 0.25), h.out)
    ovalTopPx(ctx, cx, kepalaCy - 1, kepalaR, kepalaR - 1, -Math.round(kepalaR * 0.35), h.base)
    px(ctx, cx - kepalaR, kepalaCy - Math.round(2 * k), kepalaR * 2, 2, h.dark)
  }
  if (f.has('tanduk')) {
    const t = tone('#e8dcc0')
    for (const arah of [-1, 1]) {
      const bx = cx + arah * Math.round(kepalaR * 0.7)
      for (let i = 0; i < Math.round(7 * k); i++) {
        px(ctx, bx + arah * Math.round(i * 0.5), kepalaCy - kepalaR - i, 2, 2, i > 4 * k ? t.light : t.base)
      }
    }
  }
  if (f.has('mahkota')) {
    // Duduk NEMPEL di batok — versi sebelumnya digeser 4px ke atas dan
    // kelihatan ngambang di atas kepala, kayak benda terpisah.
    const m = tone('#ffd93d')
    const w = Math.round(kepalaR * 1.8)
    const my = kepalaCy - kepalaR + Math.round(1 * k)
    for (let i = 0; i < 3; i++) {
      px(ctx, cx - w / 2 + i * Math.round(w / 2.6), my - Math.round(4 * k), Math.round(3 * k), Math.round(5 * k), m.base)
    }
    px(ctx, cx - w / 2, my - 1, w, Math.round(3 * k), m.out)
    px(ctx, cx - w / 2, my - 1, w, Math.round(2 * k), m.base)
    px(ctx, cx - 1, my - Math.round(5 * k), 2, 2, '#ff5a5a')
  }
  if (f.has('api')) {
    // Kobaran di atas kepala — bentuknya beda tiap frame biar hidup
    const warna = ['#ffe066', '#ff9a2a', '#ff5a1a']
    for (let i = 0; i < 3; i++) {
      const tinggi = Math.round((5 + i * 2 + ((step + i) % 2) * 2) * k)
      const lebar = Math.round((7 - i * 2) * k)
      ovalPx(ctx, cx + (i - 1) * Math.round(3 * k), kepalaCy - kepalaR - tinggi / 2, lebar, tinggi, warna[i])
    }
  }
  if (f.has('kabut')) {
    for (let i = 0; i < 4; i++) {
      const t = (i + step) % 4
      ovalPx(ctx, cx + (i - 2) * Math.round(6 * k), badanY + Math.round((4 + t * 3) * k), Math.round(5 * k), Math.round(2 * k), 'rgba(220,235,255,0.28)')
    }
  }
  if (f.has('jamur')) {
    const j = tone('#c8434f')
    const lebar = Math.round(13 * k)
    ovalTopPx(ctx, cx, kepalaCy - Math.round(2 * k), lebar, Math.round(9 * k), 0, j.out)
    ovalTopPx(ctx, cx, kepalaCy - Math.round(2 * k), lebar - 1, Math.round(8 * k), -1, j.base)
    for (const [dx, dy] of [[-6, -5], [2, -7], [7, -3]]) {
      ovalPx(ctx, cx + Math.round(dx * k), kepalaCy - Math.round(2 * k) + Math.round(dy * k), Math.round(2 * k), Math.round(1.5 * k), '#f4e8d0')
    }
  }
  if (f.has('jeroan')) {
    // Kuyang/leak: usus menjuntai di bawah kepala
    const u = tone('#b0424f')
    for (let i = 0; i < 5; i++) {
      const ux = cx + (i - 2) * Math.round(3 * k)
      const uh = Math.round((7 + ((i + step) % 3) * 4) * k)
      px(ctx, ux, an.kakiY - 2, 2, uh, i % 2 === 0 ? u.base : u.dark)
      px(ctx, ux - 1, an.kakiY - 2 + uh, 3, 2, u.dark)
    }
  }
  if (f.has('busur')) {
    const b = tone('#8a6a3a')
    const bx = cx + Math.round(9 * k)
    ctx.fillStyle = b.base
    for (let i = -Math.round(8 * k); i <= Math.round(8 * k); i++) {
      const w = Math.round(Math.cos((i / (8 * k)) * 1.4) * 3 * k)
      ctx.fillRect(bx + w, badanY + Math.round(6 * k) + i, 2, 1)
    }
    px(ctx, bx, badanY + Math.round(6 * k) - Math.round(8 * k), 1, Math.round(16 * k), '#e8e4d6')
  }
  if (f.has('gada')) {
    const g = tone('#6a5136')
    const gx = cx + Math.round(13 * k)
    px(ctx, gx, badanY, Math.round(3 * k), Math.round(16 * k), g.out)
    px(ctx, gx, badanY + Math.round(1 * k), Math.round(2 * k), Math.round(14 * k), g.base)
    ovalPx(ctx, gx + 1, badanY - Math.round(2 * k), Math.round(5 * k), Math.round(5 * k), g.out)
    ovalPx(ctx, gx + 1, badanY - Math.round(2 * k), Math.round(4 * k), Math.round(4 * k), g.base)
  }

  // ---- Mata (selalu terakhir biar ga ketutup fitur) ----
  const mataY = kepalaCy + Math.round(1 * k)
  const jarak = Math.round(kepalaR * 0.45)
  const rMata = Math.max(1, Math.round(2 * k))
  if (f.has('tulang')) {
    // Tengkorak: rongga gelap dulu, baru titik menyala di dalamnya
    for (const dx of [-jarak, jarak]) ovalPx(ctx, cx + dx, mataY, rMata + 2, rMata + 2, '#2a2620')
  }
  mataNyala(ctx, cx, mataY, a.mata, jarak, rMata)

  if (f.has('taring')) {
    const my = mataY + Math.round(4 * k)
    px(ctx, cx - Math.round(3 * k), my, Math.round(2 * k), Math.round(3 * k), '#ffffff')
    px(ctx, cx + Math.round(2 * k), my, Math.round(2 * k), Math.round(3 * k), '#ffffff')
    px(ctx, cx - Math.round(4 * k), my - 1, Math.round(8 * k), 1, shade(a.kulit, -0.55))
  } else if (a.bentuk === 'zombi' || a.bentuk === 'raksasa') {
    // Mulut menganga
    px(ctx, cx - Math.round(3 * k), mataY + Math.round(4 * k), Math.round(6 * k), Math.round(2 * k), shade(a.kulit, -0.55))
  }
  void kulit
}

function garis(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, warna: string) {
  ctx.fillStyle = warna
  const dx = Math.abs(x1 - x0)
  const dy = Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx - dy
  let x = x0
  let y = y0
  for (let i = 0; i < 200; i++) {
    ctx.fillRect(x, y, 2, 2)
    if (x === x1 && y === y1) break
    const e2 = 2 * err
    if (e2 > -dy) {
      err -= dy
      x += sx
    }
    if (e2 < dx) {
      err += dx
      y += sy
    }
  }
}

const BENTUK = {
  zombi: bentukZombi,
  hantu: bentukHantu,
  blob: bentukBlob,
  hewan: bentukHewan,
  terbang: bentukTerbang,
  raksasa: bentukRaksasa,
}

export function drawEnemy(ctx: CanvasRenderingContext2D, a: ArtSpec, step: number) {
  const an = BENTUK[a.bentuk](ctx, EFRAME / 2, a, step) as Anatomi
  gambarFitur(ctx, a, an, step)
}

// ===== Generate atlas =====
export function generateEnemyAtlases(scene: Phaser.Scene) {
  if (scene.textures.exists('zombie')) return

  const bikin = (spec: EnemySpec) => {
    const boss = spec.tier === 'boss'
    const F = boss ? BOSS_FRAME : EFRAME
    const zoom = F / EFRAME // 1 atau 2 — integer, jadi tetap tajam
    const canvas = scene.textures.createCanvas(spec.key, F * 4, F)
    if (!canvas) return
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    for (let f = 0; f < 4; f++) {
      ctx.save()
      ctx.translate(f * F, 0)
      ctx.scale(zoom, zoom)
      drawEnemy(ctx, spec.art, f)
      ctx.restore()
    }
    canvas.refresh()
    scene.textures.addSpriteSheet(spec.key, canvas, { frameWidth: F, frameHeight: F })
  }

  for (const spec of ENEMIES) bikin(spec)
}

export { shade }
