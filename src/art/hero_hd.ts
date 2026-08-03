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
  // Baju dasar (selalu digambar — jadi lengan & pinggir tetap kelihatan)
  px(ctx, x, y, w, h, t.out)
  px(ctx, x + 1, y + 1, w - 2, h - 2, t.base)
  px(ctx, x + 1, y + 1, w - 2, 1, t.light)
  px(ctx, x + 1, y + h - 3, w - 2, 2, t.dark)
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

// ===== Hero lengkap =====
function drawHeroHD(
  ctx: CanvasRenderingContext2D,
  ox: number,
  c: HeroPalette,
  dir: string,
  step: number,
  cos: Cosmetic | null,
  armorId: string
) {
  const skin = tone(cos?.mask ? c.skin : c.skin)
  const hair = tone(c.hair)
  const pants = tone(cos?.pants ?? c.pants)
  const shoes = tone(c.shoes)
  const shirt = cos?.shirt ?? c.shirt
  const back = dir === 'up'
  const side = dir === 'left' || dir === 'right'

  const idle = step < 0
  const s0 = idle ? 0 : step
  // Bob badan: fase stance turun, fase passing naik
  const bodyY = idle ? 1 : s0 % 2 === 1 ? -1 : 0
  const liftL = idle ? 0 : s0 === 0 ? 4 : s0 === 2 ? 0 : 2
  const liftR = idle ? 0 : s0 === 2 ? 4 : s0 === 0 ? 0 : 2
  const offL = idle ? 0 : s0 === 0 ? -2 : s0 === 2 ? 2 : 0
  const offR = idle ? 0 : s0 === 2 ? -2 : s0 === 0 ? 2 : 0

  // Bayangan lonjong di tanah
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.ellipse(ox + 24, 45, 11, 3.5, 0, 0, Math.PI * 2)
  ctx.fill()

  // Jubah kosmetik — paling belakang
  if (cos?.cape) {
    const cp = tone(cos.cape)
    px(ctx, ox + 8, 18 + bodyY, 32, 24, cp.out)
    px(ctx, ox + 9, 19 + bodyY, 30, 22, cp.base)
    px(ctx, ox + 9, 19 + bodyY, 30, 2, cp.light)
    px(ctx, ox + 14, 24 + bodyY, 1, 16, cp.dark)
    px(ctx, ox + 33, 24 + bodyY, 1, 16, cp.dark)
  }

  // ---- Kaki + sepatu ----
  const legY = 33
  px(ctx, ox + 15 + offL, legY, 7, 10 - liftL, pants.out)
  px(ctx, ox + 16 + offL, legY, 5, 9 - liftL, pants.base)
  px(ctx, ox + 16 + offL, legY, 2, 9 - liftL, pants.light)
  px(ctx, ox + 26 + offR, legY, 7, 10 - liftR, pants.out)
  px(ctx, ox + 27 + offR, legY, 5, 9 - liftR, pants.base)
  px(ctx, ox + 27 + offR, legY, 2, 9 - liftR, pants.light)
  // Sepatu
  px(ctx, ox + 14 + offL, 43 - liftL, 9, 4, shoes.out)
  px(ctx, ox + 15 + offL, 43 - liftL, 7, 2, shoes.base)
  px(ctx, ox + 15 + offL, 43 - liftL, 3, 1, shoes.light)
  px(ctx, ox + 25 + offR, 43 - liftR, 9, 4, shoes.out)
  px(ctx, ox + 26 + offR, 43 - liftR, 7, 2, shoes.base)
  px(ctx, ox + 26 + offR, 43 - liftR, 3, 1, shoes.light)

  // ---- Badan + armor ----
  drawTorso(ctx, ox + 13, 19 + bodyY, 22, 16, shirt, armorId, back, cos?.emblem)

  // ---- Tangan (ayun berlawanan kaki) ----
  const armSwing = idle ? 0 : s0 === 0 ? -2 : s0 === 2 ? 2 : 0
  // Zirah/jaket nutup lengan sampai pergelangan; baju biasa cuma separuh
  const sleeveHex = ARMOR_SLEEVE[armorId] ?? shirt
  const armored = ARMOR_SLEEVE[armorId] != null
  const drawArm = (ax: number, ay: number) => {
    px(ctx, ax, ay, 5, 11, skin.out)
    px(ctx, ax + 1, ay + 1, 3, 9, skin.base)
    px(ctx, ax + 1, ay + 1, 1, 9, skin.light)
    const sl = tone(sleeveHex)
    const sleeveH = armored ? 9 : 5
    px(ctx, ax, ay, 5, sleeveH, sl.out)
    px(ctx, ax + 1, ay + 1, 3, sleeveH - 1, sl.base)
    px(ctx, ax + 1, ay + 1, 1, sleeveH - 1, sl.light)
    // Sarung tangan besi buat zirah
    if (armorId === 'besi' || armorId === 'titan') {
      px(ctx, ax, ay + sleeveH, 5, 3, sl.out)
      px(ctx, ax + 1, ay + sleeveH, 3, 2, sl.dark)
    }
  }
  if (side) {
    drawArm(ox + 9 + armSwing, 21 + bodyY)
    drawArm(ox + 34 - armSwing, 21 + bodyY)
  } else {
    drawArm(ox + 9, 21 + bodyY - armSwing)
    drawArm(ox + 34, 21 + bodyY + armSwing)
  }

  // ---- Leher ----
  px(ctx, ox + 21, 17 + bodyY, 6, 3, skin.dark)

  // ---- Kepala ----
  const hy = 5 + bodyY
  px(ctx, ox + 14, hy, 20, 14, skin.out)
  px(ctx, ox + 15, hy + 1, 18, 12, skin.base)
  // Shading pipi kanan (cahaya dari kiri-atas)
  px(ctx, ox + 29, hy + 3, 4, 9, skin.dark)
  px(ctx, ox + 16, hy + 2, 4, 4, skin.light)

  // ---- Rambut / helm ----
  if (cos?.helmet) {
    const hm = tone(cos.helmet)
    px(ctx, ox + 13, hy - 3, 22, 9, hm.out)
    px(ctx, ox + 14, hy - 2, 20, 7, hm.base)
    px(ctx, ox + 14, hy - 2, 20, 2, hm.light)
    px(ctx, ox + 13, hy + 3, 3, 7, hm.out)
    px(ctx, ox + 32, hy + 3, 3, 7, hm.out)
    px(ctx, ox + 14, hy + 4, 1, 5, hm.base)
    px(ctx, ox + 33, hy + 4, 1, 5, hm.base)
  } else if (back) {
    // Tampak belakang: yang kelihatan hampir semuanya rambut, bukan kulit
    px(ctx, ox + 13, hy - 2, 22, 16, hair.out)
    px(ctx, ox + 14, hy - 1, 20, 14, hair.base)
    px(ctx, ox + 15, hy, 8, 3, hair.light)
    // Pusaran rambut + ujung bawah bergerigi (tengkuk)
    px(ctx, ox + 22, hy + 2, 3, 3, hair.dark)
    for (let i = 0; i < 5; i++) {
      px(ctx, ox + 15 + i * 4, hy + 13, 3, i % 2 === 0 ? 2 : 1, hair.dark)
    }
  } else {
    // Rambut ikal — poni bergerigi, bukan blok rata
    px(ctx, ox + 13, hy - 2, 22, 7, hair.out)
    px(ctx, ox + 14, hy - 1, 20, 5, hair.base)
    px(ctx, ox + 15, hy - 1, 8, 2, hair.light)
    // Gerigi poni
    for (let i = 0; i < 5; i++) {
      const gx = ox + 15 + i * 4
      px(ctx, gx, hy + 4, 3, i % 2 === 0 ? 2 : 1, hair.base)
    }
    // Sisi rambut nutup telinga
    px(ctx, ox + 13, hy + 2, 3, 6, hair.out)
    px(ctx, ox + 32, hy + 2, 3, 6, hair.out)
    px(ctx, ox + 14, hy + 3, 1, 4, hair.base)
  }

  // ---- Muka (tampak belakang: kosong) ----
  if (back) return

  const eyeY = hy + 7
  if (cos?.mask) {
    const mk = tone(cos.mask)
    px(ctx, ox + 14, eyeY - 2, 20, 6, mk.out)
    px(ctx, ox + 15, eyeY - 1, 18, 4, mk.base)
    px(ctx, ox + 18, eyeY, 5, 3, '#ffffff')
    px(ctx, ox + 26, eyeY, 5, 3, '#ffffff')
    px(ctx, ox + 20, eyeY + 1, 2, 2, '#2b2b2b')
    px(ctx, ox + 28, eyeY + 1, 2, 2, '#2b2b2b')
  } else if (c.glasses) {
    // Kacamata bulat khas Haqi — bingkai + lensa + kilau
    px(ctx, ox + 16, eyeY - 2, 8, 7, INK)
    px(ctx, ox + 25, eyeY - 2, 8, 7, INK)
    px(ctx, ox + 17, eyeY - 1, 6, 5, '#cfe4f0')
    px(ctx, ox + 26, eyeY - 1, 6, 5, '#cfe4f0')
    px(ctx, ox + 19, eyeY, 3, 3, '#2b2b2b')
    px(ctx, ox + 28, eyeY, 3, 3, '#2b2b2b')
    px(ctx, ox + 19, eyeY, 1, 1, '#ffffff')
    px(ctx, ox + 28, eyeY, 1, 1, '#ffffff')
    px(ctx, ox + 24, eyeY, 1, 1, INK) // jembatan
    px(ctx, ox + 17, eyeY - 1, 2, 1, 'rgba(255,255,255,0.75)')
  } else {
    // Mata + alis
    px(ctx, ox + 18, eyeY - 2, 5, 1, hair.dark)
    px(ctx, ox + 26, eyeY - 2, 5, 1, hair.dark)
    px(ctx, ox + 18, eyeY, 4, 4, '#ffffff')
    px(ctx, ox + 26, eyeY, 4, 4, '#ffffff')
    px(ctx, ox + 19, eyeY + 1, 2, 2, '#2b2b2b')
    px(ctx, ox + 28, eyeY + 1, 2, 2, '#2b2b2b')
    px(ctx, ox + 19, eyeY + 1, 1, 1, '#ffffff')
    px(ctx, ox + 28, eyeY + 1, 1, 1, '#ffffff')
  }
  // Hidung + mulut
  px(ctx, ox + 23, eyeY + 4, 2, 2, skin.dark)
  px(ctx, ox + 21, eyeY + 7, 6, 1, shade(c.skin, -0.42))
  px(ctx, ox + 22, eyeY + 8, 4, 1, shade(c.skin, -0.25))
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
