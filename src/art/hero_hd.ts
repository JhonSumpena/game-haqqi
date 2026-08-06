import Phaser from 'phaser'
import { COSMETICS, ARMORS, type Cosmetic } from '../config'
import { tone, shade, INK } from './palette'

// ===== Hero HD — 48x48 native (dulu 24x24 di-scale 2x) =====
// Resolusi 4x lipat = detail muka, lipatan baju, dan armor bisa kebaca.
// Armor digambar sebagai LAYER di atas badan, jadi tiap tier beda siluet:
// rompi taktis, jaket kulit berkerah, zirah plat, sampai zirah titan berbahu lebar.

export const FRAME = 48
export const DIRS = ['down', 'up', 'left', 'right'] as const
export const FRAMES_PER_DIR = 5 // idle + 4 walk

export type HeroPalette = {
  skin: string
  hair: string
  shirt: string
  pants: string
  glasses: boolean
  shoes: string
}

// Palette diambil dari foto tiap anak (haqi.png / shaka.png)
export const HERO_PALETTES: Record<string, HeroPalette> = {
  haqi: { skin: '#c08a63', hair: '#4a352e', shirt: '#0e304e', pants: '#0e2c54', glasses: true, shoes: '#ee7329' },
  nafis: { skin: '#e8b78a', hair: '#6b4a2b', shirt: '#2e9e5b', pants: '#3a3f4a', glasses: false, shoes: '#3a3f4a' },
  shaka: { skin: '#f0c49b', hair: '#1c1c1c', shirt: '#d97a2e', pants: '#3a3f4a', glasses: false, shoes: '#3a3f4a' },
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

// ===== Bentuk bulat, tetap pixel-perfect =====
// Semua badan dulu digambar pakai fillRect lurus, makanya siluetnya kotak dan
// kaku. Dua helper ini bikin bentuk bulat dengan cara menggambar baris per
// baris (bukan arc bawaan canvas) — hasilnya tetap tajam per pixel, ga
// blur/anti-alias, tapi lekuknya kebaca sebagai bulat.

// Elips isi penuh, berpusat di (cx, cy)
function ovalPx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string
) {
  ctx.fillStyle = color
  for (let y = -ry; y <= ry; y++) {
    const t = 1 - (y * y) / (ry * ry)
    if (t <= 0) continue
    const w = Math.round(rx * Math.sqrt(t))
    if (w <= 0) continue
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1)
  }
}

// Setengah elips atas — dipakai buat rambut/helm yang nutup batok kepala
function ovalTopPx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sampaiY: number,
  color: string
) {
  ctx.fillStyle = color
  for (let y = -ry; y <= sampaiY; y++) {
    const t = 1 - (y * y) / (ry * ry)
    if (t <= 0) continue
    const w = Math.round(rx * Math.sqrt(t))
    if (w <= 0) continue
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1)
  }
}

// Kotak sudut tumpul — badan, lengan, kaki
function rrPx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string
) {
  ctx.fillStyle = color
  const rad = Math.min(r, Math.floor(w / 2), Math.floor(h / 2))
  for (let i = 0; i < h; i++) {
    let inset = 0
    if (i < rad) {
      const d = rad - i - 0.5
      inset = rad - Math.round(Math.sqrt(Math.max(0, rad * rad - d * d)))
    } else if (i >= h - rad) {
      const d = i - (h - rad) + 0.5
      inset = rad - Math.round(Math.sqrt(Math.max(0, rad * rad - d * d)))
    }
    const ww = w - inset * 2
    if (ww > 0) ctx.fillRect(x + inset, y + i, ww, 1)
  }
}

// Warna lengan per armor. Rompi taktis emang ga berlengan, jadi tetep pakai
// warna baju — tapi jaket & zirah harus nutup lengan juga, kalau ga badannya
// keliatan nyambung sama lengan kain (aneh).
const ARMOR_SLEEVE: Record<string, string | null> = {
  none: null,
  rompi: null,
  jaket: '#5a3a2a',
  besi: '#9aa5b1',
  titan: '#2c2c3a',
}

// ===== Layer armor =====
// Digambar di atas kotak badan. `back` = tampak belakang (arah 'up'):
// ga ada kancing/emblem, gantinya jahitan punggung.
function drawArmorLayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  armorId: string,
  back: boolean
) {
  switch (armorId) {
    case 'rompi': {
      // Rompi polisi — vest taktis. Sengaja slate terang, bukan navy:
      // baju Haqi sendiri navy, kalau rompinya navy juga jadi ga kebaca.
      const t = tone('#5b6a8c')
      px(ctx, x + 2, y, w - 4, h, t.out)
      px(ctx, x + 3, y + 1, w - 6, h - 2, t.base)
      px(ctx, x + 3, y + 1, w - 6, 1, t.light)
      px(ctx, x + 3, y + h - 3, w - 6, 2, t.dark)
      if (!back) {
        // Belahan depan + webbing horizontal
        px(ctx, x + w / 2 - 1, y + 1, 1, h - 3, t.dark)
        for (let i = 1; i <= 3; i++) px(ctx, x + 4, y + 2 + i * 3, w - 8, 1, t.dark)
        // Tali bahu gelap — kontras kuat sama baju
        px(ctx, x + 4, y, 3, h - 3, '#20242e')
        px(ctx, x + w - 7, y, 3, h - 3, '#20242e')
        // Gesper perak
        px(ctx, x + 4, y + 5, 3, 2, '#d8dce4')
        px(ctx, x + w - 7, y + 5, 3, 2, '#d8dce4')
        // Radio di dada kiri
        px(ctx, x + 3, y + 2, 3, 4, '#14141a')
        px(ctx, x + 4, y + 1, 1, 2, '#6a6a78')
      } else {
        px(ctx, x + 4, y + 4, w - 8, 1, t.dark)
        px(ctx, x + 4, y + 8, w - 8, 1, t.dark)
        // Tulisan punggung (blok terang kecil, ala "POLISI")
        px(ctx, x + 6, y + 5, w - 12, 3, '#e8ecf4')
      }
      break
    }
    case 'jaket': {
      // Jaket kulit — kerah lebar, resleting, bahu berjahit
      const t = tone('#5a3a2a')
      px(ctx, x + 1, y, w - 2, h, t.out)
      px(ctx, x + 2, y + 1, w - 4, h - 2, t.base)
      px(ctx, x + 2, y + 1, w - 4, 1, t.light)
      px(ctx, x + 2, y + h - 3, w - 4, 2, t.dark)
      // Kilap kulit di bahu
      px(ctx, x + 3, y + 2, 3, 2, shade('#5a3a2a', 0.35))
      if (!back) {
        // Belahan depan kebuka — kelihatan baju dalem
        px(ctx, x + w / 2 - 2, y + 2, 4, h - 4, shade('#5a3a2a', -0.5))
        // Resleting
        px(ctx, x + w / 2, y + 2, 1, h - 4, '#d8d0c0')
        // Kerah lapel
        px(ctx, x + w / 2 - 5, y + 1, 4, 4, t.dark)
        px(ctx, x + w / 2 + 2, y + 1, 4, 4, t.dark)
        px(ctx, x + w / 2 - 5, y + 1, 4, 1, t.light)
        px(ctx, x + w / 2 + 2, y + 1, 4, 1, t.light)
        // Saku dada
        px(ctx, x + 3, y + 7, 3, 3, t.dark)
      } else {
        px(ctx, x + 2, y + 5, w - 4, 1, t.dark)
        px(ctx, x + w / 2 - 1, y + 5, 2, h - 7, t.dark)
      }
      break
    }
    case 'besi': {
      // Baju zirah — plat baja, pauldron, rivet
      const t = tone('#9aa5b1')
      px(ctx, x + 1, y, w - 2, h, t.out)
      px(ctx, x + 2, y + 1, w - 4, h - 2, t.base)
      px(ctx, x + 2, y + 1, w - 4, 2, t.light)
      px(ctx, x + 2, y + h - 4, w - 4, 3, t.dark)
      // Pauldron kiri-kanan nongol di bahu
      px(ctx, x - 1, y, 5, 6, t.out)
      px(ctx, x, y + 1, 3, 4, t.base)
      px(ctx, x, y + 1, 3, 1, t.light)
      px(ctx, x + w - 4, y, 5, 6, t.out)
      px(ctx, x + w - 3, y + 1, 3, 4, t.base)
      px(ctx, x + w - 3, y + 1, 3, 1, t.light)
      if (!back) {
        // Lekuk dada tengah
        px(ctx, x + w / 2 - 1, y + 3, 2, h - 6, t.dark)
        px(ctx, x + w / 2, y + 3, 1, h - 6, t.light)
        // Rivet
        for (const rx of [x + 4, x + w - 5]) {
          px(ctx, rx, y + 3, 1, 1, t.light)
          px(ctx, rx, y + 8, 1, 1, t.light)
        }
        // Sabuk bawah
        px(ctx, x + 2, y + h - 4, w - 4, 2, shade('#5a4a2a', 0))
      } else {
        px(ctx, x + 3, y + 4, w - 6, 1, t.dark)
        px(ctx, x + 3, y + 9, w - 6, 1, t.dark)
      }
      break
    }
    case 'titan': {
      // Zirah Titan — plat gelap, list emas, inti bercahaya
      const t = tone('#2c2c3a')
      const g = tone('#c9a227')
      // Melebar 2px kiri-kanan dari kotak badan — kesan zirah tebal & berat
      px(ctx, x - 2, y - 1, w + 4, h + 1, t.out)
      px(ctx, x - 1, y, w + 2, h - 1, t.base)
      px(ctx, x - 1, y, w + 2, 2, t.light)
      px(ctx, x - 1, y + h - 4, w + 2, 3, t.dark)
      // Pauldron gede
      px(ctx, x - 3, y - 1, 7, 8, t.out)
      px(ctx, x - 2, y, 5, 6, t.base)
      px(ctx, x - 2, y, 5, 1, g.base)
      px(ctx, x + w - 4, y - 1, 7, 8, t.out)
      px(ctx, x + w - 3, y, 5, 6, t.base)
      px(ctx, x + w - 3, y, 5, 1, g.base)
      if (!back) {
        // List emas
        px(ctx, x - 1, y + 2, w + 2, 1, g.base)
        px(ctx, x - 1, y + h - 5, w + 2, 1, g.base)
        // Inti energi di dada
        px(ctx, x + w / 2 - 2, y + 5, 4, 4, g.out)
        px(ctx, x + w / 2 - 1, y + 6, 2, 2, '#ffe98a')
        px(ctx, x + w / 2 - 2, y + 5, 1, 1, g.light)
        // Rusuk plat
        px(ctx, x + 3, y + 6, 2, 5, t.dark)
        px(ctx, x + w - 5, y + 6, 2, 5, t.dark)
      } else {
        px(ctx, x + 1, y + 2, w - 2, 1, g.base)
        px(ctx, x + w / 2 - 1, y + 4, 2, h - 8, t.dark)
      }
      break
    }
    default:
      break // 'none' — badan polos, ga ada layer
  }
}

// Torso lengkap: baju + armor. Dipakai in-game & buat ikon armor di toko.
function drawTorso(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  shirt: string,
  armorId: string,
  back: boolean,
  emblem?: string
) {
  const t = tone(shirt)
  // Baju dasar (selalu digambar — jadi lengan & pinggir tetap kelihatan).
  // Sudutnya ditumpulin: bahu kotak itu yang paling bikin siluetnya kaku.
  rrPx(ctx, x, y, w, h, 4, t.out)
  rrPx(ctx, x + 1, y + 1, w - 2, h - 2, 3, t.base)
  px(ctx, x + 3, y + 1, w - 6, 1, t.light)
  px(ctx, x + 2, y + h - 3, w - 4, 2, t.dark)
  // Lipatan kain
  px(ctx, x + 3, y + 4, 1, h - 8, t.dark)
  px(ctx, x + w - 4, y + 4, 1, h - 8, t.dark)

  if (armorId !== 'none') {
    drawArmorLayer(ctx, x, y, w, h, armorId, back)
    return
  }

  if (back) {
    px(ctx, x + 2, y + 5, w - 4, 1, t.dark)
    return
  }
  // Kerah
  px(ctx, x + w / 2 - 3, y, 6, 2, t.dark)
  if (emblem) {
    const e = tone(emblem)
    px(ctx, x + w / 2 - 3, y + 4, 6, 5, e.out)
    px(ctx, x + w / 2 - 2, y + 5, 4, 3, e.base)
    px(ctx, x + w / 2 - 2, y + 5, 2, 1, e.light)
  } else {
    // Kancing
    px(ctx, x + w / 2, y + 4, 1, 1, shade(shirt, 0.5))
    px(ctx, x + w / 2, y + 8, 1, 1, shade(shirt, 0.5))
  }
}

// Ikon armor buat panel toko — torso doang, tanpa kepala
export function drawArmorIconTorso(ctx: CanvasRenderingContext2D, ox: number, armorId: string) {
  drawTorso(ctx, ox + 13, 14, 22, 20, '#7a8090', armorId, false)
  // Sedikit lengan biar kebaca sebagai baju
  const sk = tone('#c08a63')
  px(ctx, ox + 9, 17, 4, 10, sk.out)
  px(ctx, ox + 10, 18, 2, 8, sk.base)
  px(ctx, ox + 35, 17, 4, 10, sk.out)
  px(ctx, ox + 36, 18, 2, 8, sk.base)
}

// ===== Hero lengkap — proporsi chibi =====
// Dulu proporsinya semi-realistis (kepala 14px, badan 16px) dan semuanya
// digambar pakai fillRect lurus — itu yang kebaca "kotak & kaku".
//
// Sekarang chibi: batok bulat gede (~2,5 kepala tinggi total), badan mungil,
// tangan/kaki buntek berujung tumpul, mata besar. Siluetnya dibentuk pakai
// ovalPx/rrPx jadi lekuknya bulat tapi tetap tajam per pixel (bukan blur).
//
// Tata letak (frame 48px):
//   kepala  cy=14, r 11x10   -> y 4..24
//   leher   y 21..25 (di belakang badan)
//   badan   y 24..36
//   kaki    y 34..41, sepatu sampai 45
function drawHeroHD(
  ctx: CanvasRenderingContext2D,
  ox: number,
  c: HeroPalette,
  dir: string,
  step: number,
  cos: Cosmetic | null,
  armorId: string
) {
  const skin = tone(c.skin)
  const hair = tone(c.hair)
  // Kilau rambut sengaja diangkat lebih jauh dari tone().light: rambut Shaka
  // itu #1c1c1c, highlight standar masih kelihatan hitam juga.
  const kilauRambut = shade(c.hair, 0.42)
  const pants = tone(cos?.pants ?? c.pants)
  const shoes = tone(c.shoes)
  const shirt = cos?.shirt ?? c.shirt
  const back = dir === 'up'
  const side = dir === 'left' || dir === 'right'
  const hadapKiri = dir === 'left'

  const idle = step < 0
  const s0 = idle ? 0 : step

  // ---- Gerak: bob + squash/stretch ----
  // Kepala chibi itu berat, jadi jalannya mesti mantul. Fase stance (0/2)
  // badan turun & agak gepeng, fase passing (1/3) naik & agak jangkung.
  const stance = s0 === 0 || s0 === 2
  const bodyY = idle ? 1 : stance ? 1 : -1
  const squash = idle ? 0 : stance ? 1 : 0
  const headY = idle ? 1 : stance ? 1 : 0
  const lean = idle ? 0 : s0 === 0 ? -1 : s0 === 2 ? 1 : 0

  const liftL = idle ? 0 : s0 === 0 ? 3 : s0 === 2 ? 0 : 1
  const liftR = idle ? 0 : s0 === 2 ? 3 : s0 === 0 ? 0 : 1
  const offL = idle ? 0 : s0 === 0 ? -1 : s0 === 2 ? 2 : 0
  const offR = idle ? 0 : s0 === 2 ? -1 : s0 === 0 ? 2 : 0

  const cx = ox + 24

  // ---- Bayangan ----
  ctx.fillStyle = 'rgba(0,0,0,0.26)'
  ctx.beginPath()
  ctx.ellipse(cx, 45, idle ? 10 : 9, 3.2, 0, 0, Math.PI * 2)
  ctx.fill()

  // ---- Jubah kosmetik (paling belakang) ----
  if (cos?.cape) {
    const cp = tone(cos.cape)
    rrPx(ctx, ox + 13, 23 + bodyY, 22, 19, 6, cp.out)
    rrPx(ctx, ox + 14, 24 + bodyY, 20, 17, 5, cp.base)
    px(ctx, ox + 17, 25 + bodyY, 14, 2, cp.light)
    px(ctx, ox + 19, 29 + bodyY, 1, 11, cp.dark)
    px(ctx, ox + 28, 29 + bodyY, 1, 11, cp.dark)
  }

  // ---- Kaki buntek + sepatu bulat ----
  const legY = 34 + bodyY
  const kaki = (x: number, lift: number) => {
    rrPx(ctx, x, legY - lift, 7, 8, 3, pants.out)
    rrPx(ctx, x + 1, legY + 1 - lift, 5, 6, 2, pants.base)
    px(ctx, x + 2, legY + 2 - lift, 1, 3, pants.light)
  }
  const sepatu = (x: number, lift: number) => {
    rrPx(ctx, x - 1, legY + 6 - lift, 9, 5, 2, shoes.out)
    rrPx(ctx, x, legY + 7 - lift, 7, 3, 2, shoes.base)
    px(ctx, x + 1, legY + 7 - lift, 3, 1, shoes.light)
  }
  kaki(ox + 16 + offL + lean, liftL)
  kaki(ox + 25 + offR + lean, liftR)
  sepatu(ox + 16 + offL + lean, liftL)
  sepatu(ox + 25 + offR + lean, liftR)

  // ---- Leher (di belakang badan, cuma nyembul dikit) ----
  const hcx = cx + lean + (side ? (hadapKiri ? -1 : 1) : 0)
  const hcy = 14 + headY
  px(ctx, hcx - 3, hcy + 8, 6, 4, skin.dark)

  // ---- Badan mungil ----
  const bx = cx - 8 + lean
  const by = 24 + bodyY + squash
  const bw = 16
  const bh = 12 - squash
  drawTorso(ctx, bx, by, bw, bh, shirt, armorId, back, cos?.emblem)

  // ---- Tangan buntek (ayun berlawanan kaki) ----
  const armSwing = idle ? 0 : s0 === 0 ? -2 : s0 === 2 ? 2 : 0
  const sleeveHex = ARMOR_SLEEVE[armorId] ?? shirt
  const armored = ARMOR_SLEEVE[armorId] != null
  const drawArm = (ax: number, ay: number) => {
    rrPx(ctx, ax, ay, 5, 10, 2, skin.out)
    rrPx(ctx, ax + 1, ay + 1, 3, 8, 1, skin.base)
    const sl = tone(sleeveHex)
    const sleeveH = armored ? 7 : 4
    rrPx(ctx, ax, ay, 5, sleeveH, 2, sl.out)
    rrPx(ctx, ax + 1, ay + 1, 3, sleeveH - 1, 1, sl.base)
    px(ctx, ax + 1, ay + 1, 1, sleeveH - 2, sl.light)
    if (armorId === 'besi' || armorId === 'titan') {
      rrPx(ctx, ax, ay + sleeveH, 5, 4, 2, sl.out)
      rrPx(ctx, ax + 1, ay + sleeveH, 3, 3, 1, sl.dark)
    }
  }
  // Lengan nempel di bahu (dulu ada jarak, jadi kelihatan copot)
  const armY = 25 + bodyY
  if (side) {
    drawArm(bx - 4 + armSwing, armY)
    drawArm(bx + bw - 1 - armSwing, armY)
  } else {
    drawArm(bx - 4, armY - armSwing)
    drawArm(bx + bw - 1, armY + armSwing)
  }

  // ---- Kepala bulat gede (ciri chibi) ----
  ovalPx(ctx, hcx, hcy, 11, 10, INK)
  ovalPx(ctx, hcx, hcy, 10, 9, skin.out)
  ovalPx(ctx, hcx, hcy, 9, 8, skin.base)
  // Shading pipi kanan-bawah (cahaya dari kiri-atas). Sengaja tipis —
  // versi tebal bikin dagunya kelihatan kotor / kayak berjenggot.
  ovalPx(ctx, hcx + 6, hcy + 2, 3, 4, shade(c.skin, -0.16))
  ovalPx(ctx, hcx - 4, hcy - 2, 4, 3, skin.light)

  // ---- Rambut / helm ----
  if (cos?.helmet) {
    const hm = tone(cos.helmet)
    ovalTopPx(ctx, hcx, hcy, 11, 10, 0, hm.out)
    ovalTopPx(ctx, hcx, hcy, 10, 9, -1, hm.base)
    ovalPx(ctx, hcx - 4, hcy - 5, 4, 2, hm.light)
    rrPx(ctx, hcx - 11, hcy - 1, 3, 8, 1, hm.out)
    rrPx(ctx, hcx + 8, hcy - 1, 3, 8, 1, hm.out)
    px(ctx, hcx - 10, hcy, 1, 6, hm.base)
    px(ctx, hcx + 9, hcy, 1, 6, hm.dark)
  } else if (back) {
    // Tampak belakang: batok penuh rambut
    ovalPx(ctx, hcx, hcy - 1, 11, 10, hair.out)
    ovalPx(ctx, hcx, hcy - 1, 10, 9, hair.base)
    // Rim light — WAJIB buat rambut gelap. Tanpa ini kepala Shaka (hitam)
    // dari belakang cuma gumpalan hitam polos tanpa bentuk.
    ovalTopPx(ctx, hcx - 1, hcy - 1, 9, 8, -6, kilauRambut)
    px(ctx, hcx - 8, hcy - 3, 1, 3, kilauRambut)
    ovalPx(ctx, hcx + 1, hcy - 2, 2, 1, hair.dark) // pusaran
    for (let i = 0; i < 4; i++) {
      px(ctx, hcx - 8 + i * 4, hcy + 6, 3, i % 2 === 0 ? 3 : 2, hair.dark)
    }
    // Rambut samping — biar siluet belakang ga cuma bulat polos kayak bola
    rrPx(ctx, hcx - 11, hcy - 4, 2, 9, 1, hair.out)
    rrPx(ctx, hcx + 9, hcy - 4, 2, 9, 1, hair.out)
  } else {
    // Batok atas — berhenti di atas mata, jadi mukanya lega
    ovalTopPx(ctx, hcx, hcy, 11, 10, -4, hair.out)
    ovalTopPx(ctx, hcx, hcy, 10, 9, -5, hair.base)
    // Poni: lengkung kecil tinggi-rendah, BERHENTI di atas mata. Versi
    // sebelumnya turun sampai nutupin separuh mata — mukanya jadi mengantuk
    // dan wajahnya cuma kebagian celah sempit.
    const poniY = hcy - 8
    const poni = [
      [hcx - 9, 4],
      [hcx - 4, 6],
      [hcx + 1, 5],
      [hcx + 6, 3],
    ] as const
    for (const [gx, gh] of poni) {
      rrPx(ctx, gx, poniY, 5, gh, 2, hair.base)
    }
    // Kilau rambut — dikuatkan biar rambut hitam tetap ada bentuknya
    rrPx(ctx, hcx - 8, hcy - 9, 5, 2, 1, kilauRambut)
    px(ctx, hcx - 3, hcy - 10, 3, 1, kilauRambut)
    // Rambut samping nutup telinga — tipis, biar muka ga kejepit
    rrPx(ctx, hcx - 11, hcy - 4, 2, 8, 1, hair.out)
    rrPx(ctx, hcx + 9, hcy - 4, 2, 8, 1, hair.out)
  }

  // ---- Muka (tampak belakang: kosong) ----
  if (back) return

  // Mata BESAR — paling nentuin kesan "lucu"
  const eyeY = hcy + 2
  const geser = side ? (hadapKiri ? -2 : 2) : 0
  const exL = hcx - 5 + geser
  const exR = hcx + 5 + geser

  const mataBulat = (ex: number) => {
    ovalPx(ctx, ex, eyeY, 3, 4, INK)
    ovalPx(ctx, ex, eyeY, 2, 3, '#ffffff')
    ovalPx(ctx, ex, eyeY + 1, 2, 2, '#33304a') // iris
    px(ctx, ex - 2, eyeY - 2, 2, 2, '#ffffff') // kilau
  }

  if (cos?.mask) {
    const mk = tone(cos.mask)
    rrPx(ctx, hcx - 10, eyeY - 4, 20, 8, 3, mk.out)
    rrPx(ctx, hcx - 9, eyeY - 3, 18, 6, 2, mk.base)
    ovalPx(ctx, exL, eyeY, 3, 3, '#ffffff')
    ovalPx(ctx, exR, eyeY, 3, 3, '#ffffff')
    ovalPx(ctx, exL, eyeY, 2, 2, '#2b2b2b')
    ovalPx(ctx, exR, eyeY, 2, 2, '#2b2b2b')
  } else {
    if (c.glasses) {
      // Kacamata bulat khas Haqi. ovalPx itu ISI PENUH, bukan garis — jadi
      // cincinnya dibikin dua langkah: piringan INK dulu, lalu isinya
      // "dikembalikan" ke warna kulit. Kalau cuma ditumpuk tint transparan,
      // hasilnya piringan gelap pekat yang nutupin mata (sempat kejadian).
      for (const ex of [exL, exR]) {
        ovalPx(ctx, ex, eyeY, 6, 6, INK)
        ovalPx(ctx, ex, eyeY, 5, 5, skin.base)
      }
      px(ctx, exL + 6, eyeY, 4, 1, INK) // jembatan
    } else {
      // Alis melengkung tipis
      px(ctx, exL - 2, eyeY - 5, 4, 1, hair.dark)
      px(ctx, exR - 2, eyeY - 5, 4, 1, hair.dark)
    }
    mataBulat(exL)
    mataBulat(exR)
    if (c.glasses) {
      // Kilau lensa — digambar TERAKHIR biar kelihatan di atas kaca
      px(ctx, exL - 4, eyeY - 3, 2, 1, 'rgba(255,255,255,0.55)')
      px(ctx, exR - 4, eyeY - 3, 2, 1, 'rgba(255,255,255,0.55)')
    }
  }

  // Pipi merona — kecil & tipis. Versi sebelumnya kegedean sampai kebaca
  // kayak coretan perang, bukan semu merah.
  const blush = 'rgba(255,165,165,0.32)'
  px(ctx, exL - 3, eyeY + 4, 3, 1, blush)
  px(ctx, exR + 1, eyeY + 4, 3, 1, blush)

  // Hidung titik + senyum kecil melengkung
  px(ctx, hcx + geser, eyeY + 3, 1, 1, skin.dark)
  const my = eyeY + 6
  const mulut = shade(c.skin, -0.5)
  px(ctx, hcx - 1 + geser, my, 3, 1, mulut)
  px(ctx, hcx - 2 + geser, my - 1, 1, 1, mulut)
  px(ctx, hcx + 2 + geser, my - 1, 1, 1, mulut)
}


// Key atlas per kombinasi. Di-generate lazy — cuma kombo yang kepakai.
export function heroAtlasKey(heroId: string, cosmeticId: string, armorId: string) {
  return `heroHD_${heroId}_${cosmeticId || 'none'}_${armorId || 'none'}`
}

// Bikin atlas hero buat satu kombinasi. Balikin key-nya.
export function ensureHeroAtlas(
  scene: Phaser.Scene,
  heroId: string,
  cosmeticId: string,
  armorId: string
): string {
  const key = heroAtlasKey(heroId, cosmeticId, armorId)
  if (scene.textures.exists(key)) return key
  const palette = HERO_PALETTES[heroId] ?? HERO_PALETTES.haqi
  const cos = COSMETICS.find((x) => x.id === cosmeticId) ?? null
  const canvas = scene.textures.createCanvas(key, FRAME * DIRS.length * FRAMES_PER_DIR, FRAME)
  if (!canvas) return heroAtlasKey('haqi', 'none', 'none')
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  DIRS.forEach((dir, di) => {
    const base = di * FRAMES_PER_DIR
    drawHeroHD(ctx, base * FRAME, palette, dir, -1, cos, armorId)
    for (let f = 0; f < 4; f++) {
      drawHeroHD(ctx, (base + 1 + f) * FRAME, palette, dir, f, cos, armorId)
    }
  })
  canvas.refresh()
  scene.textures.addSpriteSheet(key, canvas, { frameWidth: FRAME, frameHeight: FRAME })
  return key
}

// Atlas dasar semua hero (tanpa kosmetik & armor) — dipanggil di BootScene
export function generateBaseHeroAtlases(scene: Phaser.Scene) {
  for (const id of Object.keys(HERO_PALETTES)) ensureHeroAtlas(scene, id, 'none', 'none')
}

export const ARMOR_IDS = ARMORS.map((a) => a.id)

// ===== Portrait bust buat kartu menu =====
// Haqi & Shaka pakai foto asli. Nafis belum ada fotonya, jadi digambar
// procedural dengan gaya yang sama — bukan lagi fallback emoji.
export function generateHeroPortrait(scene: Phaser.Scene, heroId: string): string {
  const key = `portrait_${heroId}_gen`
  if (scene.textures.exists(key)) return key
  const S = 128
  const canvas = scene.textures.createCanvas(key, S, S)
  if (!canvas) return key
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  const c = HERO_PALETTES[heroId] ?? HERO_PALETTES.haqi
  const skin = tone(c.skin)
  const hair = tone(c.hair)
  const shirt = tone(c.shirt)

  // Latar gradasi lembut
  const g = ctx.createLinearGradient(0, 0, 0, S)
  g.addColorStop(0, shade(c.shirt, 0.15))
  g.addColorStop(1, shade(c.shirt, -0.55))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)

  // Bahu / badan — mepet bawah biar muka ngisi lingkaran kayak portrait foto
  ctx.fillStyle = shirt.out
  ctx.beginPath()
  ctx.ellipse(S / 2, S + 14, 60, 44, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = shirt.base
  ctx.beginPath()
  ctx.ellipse(S / 2, S + 17, 55, 40, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = shirt.light
  ctx.fillRect(S / 2 - 44, S - 18, 18, 6)

  // Leher
  ctx.fillStyle = skin.dark
  ctx.fillRect(S / 2 - 15, 92, 30, 22)

  // Kepala — gede, seukuran portrait foto Haqi/Shaka
  ctx.fillStyle = skin.out
  ctx.fillRect(S / 2 - 40, 20, 80, 76)
  ctx.fillStyle = skin.base
  ctx.fillRect(S / 2 - 36, 24, 72, 70)
  ctx.fillStyle = skin.dark
  ctx.fillRect(S / 2 + 18, 32, 18, 56)
  // Highlight di pipi, BUKAN dahi — kalau di dahi ketabrak poni, jadi belang pucat
  ctx.fillStyle = skin.light
  ctx.fillRect(S / 2 - 32, 52, 14, 20)

  // Rambut
  ctx.fillStyle = hair.out
  ctx.fillRect(S / 2 - 42, 8, 84, 30)
  ctx.fillStyle = hair.base
  ctx.fillRect(S / 2 - 38, 12, 76, 24)
  // Kilau rambut tipis aja — jangan selebar kepala, bikin keliatan ubanan
  ctx.fillStyle = shade(c.hair, 0.16)
  ctx.fillRect(S / 2 - 32, 14, 20, 5)
  ctx.fillStyle = hair.out
  ctx.fillRect(S / 2 - 42, 24, 10, 34)
  ctx.fillRect(S / 2 + 32, 24, 10, 34)
  // Poni bergerigi
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = hair.base
    ctx.fillRect(S / 2 - 38 + i * 9, 34, 7, i % 2 === 0 ? 10 : 5)
  }

  // Mata
  const ey = 58
  if (c.glasses) {
    ctx.fillStyle = INK
    ctx.fillRect(S / 2 - 30, ey - 8, 26, 24)
    ctx.fillRect(S / 2 + 5, ey - 8, 26, 24)
    ctx.fillStyle = '#cfe4f0'
    ctx.fillRect(S / 2 - 26, ey - 4, 18, 16)
    ctx.fillRect(S / 2 + 9, ey - 4, 18, 16)
    ctx.fillStyle = '#2b2b2b'
    ctx.fillRect(S / 2 - 21, ey + 1, 8, 8)
    ctx.fillRect(S / 2 + 14, ey + 1, 8, 8)
    ctx.fillStyle = INK
    ctx.fillRect(S / 2 - 5, ey + 1, 10, 4)
  } else {
    ctx.fillStyle = hair.dark
    ctx.fillRect(S / 2 - 28, ey - 11, 21, 4)
    ctx.fillRect(S / 2 + 8, ey - 11, 21, 4)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(S / 2 - 27, ey, 19, 15)
    ctx.fillRect(S / 2 + 9, ey, 19, 15)
    ctx.fillStyle = '#2b2b2b'
    ctx.fillRect(S / 2 - 22, ey + 4, 8, 8)
    ctx.fillRect(S / 2 + 14, ey + 4, 8, 8)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(S / 2 - 22, ey + 4, 3, 3)
    ctx.fillRect(S / 2 + 14, ey + 4, 3, 3)
  }
  // Hidung + senyum
  ctx.fillStyle = skin.dark
  ctx.fillRect(S / 2 - 4, ey + 18, 8, 8)
  ctx.fillStyle = shade(c.skin, -0.45)
  ctx.fillRect(S / 2 - 14, ey + 31, 28, 4)
  ctx.fillStyle = shade(c.skin, -0.2)
  ctx.fillRect(S / 2 - 10, ey + 35, 20, 3)

  // Crop lingkaran biar sama kayak portrait foto
  ctx.globalCompositeOperation = 'destination-in'
  ctx.beginPath()
  ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'

  canvas.refresh()
  return key
}
