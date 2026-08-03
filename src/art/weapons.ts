import Phaser from 'phaser'
import { shade, tone, INK } from './palette'

// ===== Senjata HD — sprite terpisah yang nempel di tangan hero =====
// Sengaja BUKAN di-bake ke atlas hero: kombinasi hero x kosmetik x armor x senjata
// = 525 atlas (~19 MB VRAM). Sebagai sprite sendiri, ganti senjata = ganti texture,
// dan tiap senjata punya siluet yang beda jelas.
//
// Tiap senjata 3 frame di canvas 48x48:
//   0 = samping (gagang di kiri, ujung ke kanan) — dipakai arah left/right
//   1 = atas    (nunjuk ke atas, hero lagi mbelakangi kamera)
//   2 = bawah   (nunjuk ke bawah/depan, hero ngadep kamera)

const F = 48

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

// Batang kayu bertekstur — dipakai stick & gagang bat
function woodGrain(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, hex: string) {
  const t = tone(hex)
  px(ctx, x, y, w, h, t.out)
  px(ctx, x, y + 1, w, h - 2, t.base)
  px(ctx, x, y + 1, w, 1, t.light)
  px(ctx, x, y + h - 2, w, 1, t.dark)
  // Serat kayu — garis putus gelap
  for (let i = x + 2; i < x + w - 2; i += 5) {
    px(ctx, i, y + 2, 2, 1, t.dark)
  }
}

// ---- Kayu Tajam: ranting kasar, ujung diruncingin, ada mata kayu ----
function drawStick(ctx: CanvasRenderingContext2D, ox: number, pose: number) {
  const t = tone('#8b5a2b')
  if (pose === 0) {
    woodGrain(ctx, ox + 10, 21, 26, 6, '#8b5a2b')
    // Ujung runcing
    px(ctx, ox + 36, 22, 3, 4, t.out)
    px(ctx, ox + 36, 23, 3, 2, t.light)
    px(ctx, ox + 39, 23, 3, 2, t.out)
    px(ctx, ox + 39, 24, 2, 1, '#e8d9b0')
    // Mata kayu
    px(ctx, ox + 20, 23, 2, 2, t.dark)
    // Ranting kecil nyempil
    px(ctx, ox + 26, 19, 1, 3, t.dark)
  } else {
    const cx = pose === 1 ? ox + 22 : ox + 26
    woodGrain(ctx, cx, 14, 6, 24, '#8b5a2b')
    px(ctx, cx + 1, 10, 4, 4, t.out)
    px(ctx, cx + 1, 11, 3, 2, t.light)
    px(ctx, cx + 2, 7, 2, 3, t.out)
    px(ctx, cx + 2, 8, 1, 2, '#e8d9b0')
  }
}

// ---- Senjata Polisi: pistol, slide + grip miring + trigger guard ----
function drawPolice(ctx: CanvasRenderingContext2D, ox: number, pose: number) {
  const m = tone('#3a3a6a')
  const grip = tone('#22222e')
  if (pose === 0) {
    // Slide atas
    px(ctx, ox + 14, 19, 24, 6, m.out)
    px(ctx, ox + 15, 20, 22, 4, m.base)
    px(ctx, ox + 15, 20, 22, 1, m.light)
    px(ctx, ox + 15, 23, 22, 1, m.dark)
    // Alur slide
    px(ctx, ox + 17, 21, 6, 1, m.dark)
    // Moncong
    px(ctx, ox + 38, 21, 3, 3, m.out)
    px(ctx, ox + 39, 22, 2, 1, '#0e0e14')
    // Grip miring ke belakang-bawah
    px(ctx, ox + 14, 25, 8, 10, grip.out)
    px(ctx, ox + 15, 25, 6, 9, grip.base)
    px(ctx, ox + 15, 25, 2, 9, grip.light)
    // Tekstur grip
    for (let i = 27; i < 33; i += 2) px(ctx, ox + 16, i, 4, 1, grip.dark)
    // Trigger guard
    px(ctx, ox + 22, 25, 7, 2, m.out)
    px(ctx, ox + 22, 27, 2, 4, m.out)
    px(ctx, ox + 27, 27, 2, 4, m.out)
    px(ctx, ox + 23, 29, 4, 2, m.out)
  } else {
    const cx = pose === 1 ? ox + 21 : ox + 25
    px(ctx, cx, 14, 6, 16, m.out)
    px(ctx, cx + 1, 15, 4, 14, m.base)
    px(ctx, cx + 1, 15, 1, 14, m.light)
    px(ctx, cx + 1, 11, 4, 4, m.out)
    px(ctx, cx + 2, 12, 2, 2, '#0e0e14')
    px(ctx, cx, 30, 6, 7, grip.out)
    px(ctx, cx + 1, 30, 4, 6, grip.base)
  }
}

// ---- Stik Bisbol: gada tapered, gagang dililit lakban merah ----
function drawBat(ctx: CanvasRenderingContext2D, ox: number, pose: number) {
  const w = tone('#b0783c')
  const tape = tone('#c0392b')
  if (pose === 0) {
    // Gagang tipis (kiri) → badan gede (kanan)
    px(ctx, ox + 9, 22, 10, 4, w.out)
    px(ctx, ox + 10, 23, 9, 2, w.base)
    px(ctx, ox + 18, 20, 12, 8, w.out)
    px(ctx, ox + 19, 21, 11, 6, w.base)
    px(ctx, ox + 19, 21, 11, 1, w.light)
    px(ctx, ox + 19, 26, 11, 1, w.dark)
    px(ctx, ox + 29, 19, 12, 10, w.out)
    px(ctx, ox + 30, 20, 11, 8, w.base)
    px(ctx, ox + 30, 20, 11, 2, w.light)
    px(ctx, ox + 30, 26, 11, 2, w.dark)
    // Ujung bulat
    px(ctx, ox + 41, 21, 2, 6, w.out)
    // Lakban merah di gagang
    px(ctx, ox + 9, 22, 3, 4, tape.base)
    px(ctx, ox + 13, 22, 2, 4, tape.dark)
    px(ctx, ox + 9, 22, 3, 1, tape.light)
    // Knob pangkal
    px(ctx, ox + 7, 21, 2, 6, w.out)
  } else {
    const cx = pose === 1 ? ox + 21 : ox + 25
    px(ctx, cx + 1, 30, 4, 8, w.out)
    px(ctx, cx + 1, 31, 3, 6, tape.base)
    px(ctx, cx, 20, 6, 10, w.out)
    px(ctx, cx + 1, 21, 4, 9, w.base)
    px(ctx, cx - 1, 9, 8, 12, w.out)
    px(ctx, cx, 10, 6, 10, w.base)
    px(ctx, cx, 10, 2, 10, w.light)
  }
}

// ---- Katana Sakti: bilah melengkung, garis hamon, tsuba, tsuka dililit ----
function drawKatana(ctx: CanvasRenderingContext2D, ox: number, pose: number) {
  const steel = tone('#c3ccd8')
  const guard = tone('#b8860b')
  const wrap = tone('#2b1f3a')
  if (pose === 0) {
    // Tsuka (gagang) — lilitan diamond
    px(ctx, ox + 7, 22, 12, 5, wrap.out)
    px(ctx, ox + 8, 23, 10, 3, wrap.base)
    for (let i = 8; i < 18; i += 3) px(ctx, ox + i, 23, 1, 3, wrap.light)
    // Kashira (pangkal)
    px(ctx, ox + 6, 22, 2, 5, guard.dark)
    // Tsuba (pelindung) — oval kuningan
    px(ctx, ox + 19, 19, 3, 11, guard.out)
    px(ctx, ox + 19, 20, 2, 9, guard.base)
    px(ctx, ox + 19, 20, 2, 3, guard.light)
    // Bilah melengkung — naik dikit ke ujung (sori khas katana)
    px(ctx, ox + 22, 21, 8, 5, steel.out)
    px(ctx, ox + 22, 22, 8, 3, steel.base)
    px(ctx, ox + 30, 20, 8, 5, steel.out)
    px(ctx, ox + 30, 21, 8, 3, steel.base)
    px(ctx, ox + 38, 19, 6, 4, steel.out)
    px(ctx, ox + 38, 20, 5, 2, steel.base)
    // Hamon — garis terang di punggung bilah
    px(ctx, ox + 22, 22, 8, 1, steel.light)
    px(ctx, ox + 30, 21, 8, 1, steel.light)
    px(ctx, ox + 38, 20, 4, 1, '#ffffff')
    // Kissaki (ujung runcing)
    px(ctx, ox + 43, 18, 3, 3, steel.out)
    px(ctx, ox + 43, 19, 2, 1, '#ffffff')
  } else {
    const cx = pose === 1 ? ox + 22 : ox + 26
    px(ctx, cx + 1, 30, 5, 11, wrap.out)
    px(ctx, cx + 2, 31, 3, 9, wrap.base)
    px(ctx, cx - 1, 27, 9, 3, guard.out)
    px(ctx, cx, 28, 7, 1, guard.base)
    px(ctx, cx + 1, 8, 5, 19, steel.out)
    px(ctx, cx + 2, 9, 3, 18, steel.base)
    px(ctx, cx + 2, 9, 1, 18, steel.light)
    px(ctx, cx + 2, 5, 3, 4, steel.out)
    px(ctx, cx + 3, 6, 1, 3, '#ffffff')
  }
}

// ---- Shotgun: laras ganda, popor kayu, pump ----
function drawShotgun(ctx: CanvasRenderingContext2D, ox: number, pose: number) {
  const metal = tone('#4a4f57')
  const wood = tone('#6b4423')
  if (pose === 0) {
    // Popor kayu (kiri)
    px(ctx, ox + 5, 22, 11, 8, wood.out)
    px(ctx, ox + 6, 23, 10, 6, wood.base)
    px(ctx, ox + 6, 23, 10, 1, wood.light)
    px(ctx, ox + 6, 28, 10, 1, wood.dark)
    // Receiver
    px(ctx, ox + 16, 21, 9, 7, metal.out)
    px(ctx, ox + 17, 22, 8, 5, metal.base)
    px(ctx, ox + 17, 22, 8, 1, metal.light)
    // Laras ganda — dua tabung sejajar
    px(ctx, ox + 25, 20, 18, 4, metal.out)
    px(ctx, ox + 25, 21, 17, 2, metal.base)
    px(ctx, ox + 25, 21, 17, 1, metal.light)
    px(ctx, ox + 25, 24, 18, 4, metal.out)
    px(ctx, ox + 25, 25, 17, 2, metal.base)
    // Moncong
    px(ctx, ox + 42, 21, 2, 2, '#0e0e14')
    px(ctx, ox + 42, 25, 2, 2, '#0e0e14')
    // Pump/forend kayu
    px(ctx, ox + 28, 24, 8, 5, wood.out)
    px(ctx, ox + 29, 25, 7, 3, wood.base)
    // Trigger guard
    px(ctx, ox + 18, 28, 6, 2, metal.out)
  } else {
    const cx = pose === 1 ? ox + 21 : ox + 25
    px(ctx, cx, 32, 7, 9, wood.out)
    px(ctx, cx + 1, 33, 5, 7, wood.base)
    px(ctx, cx, 24, 7, 8, metal.out)
    px(ctx, cx + 1, 25, 5, 6, metal.base)
    px(ctx, cx + 1, 8, 2, 17, metal.out)
    px(ctx, cx + 4, 8, 2, 17, metal.out)
    px(ctx, cx + 1, 9, 2, 15, metal.base)
    px(ctx, cx + 4, 9, 2, 15, metal.base)
    px(ctx, cx + 1, 6, 5, 3, wood.out)
  }
}

const WEAPON_ART: Record<string, (ctx: CanvasRenderingContext2D, ox: number, pose: number) => void> = {
  stick: drawStick,
  police: drawPolice,
  bat: drawBat,
  katana: drawKatana,
  shotgun: drawShotgun,
}

// Texture key buat sprite senjata yang nempel di hero
export const weaponTextureKey = (weaponId: string) => `wpn_${weaponId}`

export function generateWeaponTextures(scene: Phaser.Scene) {
  for (const [id, draw] of Object.entries(WEAPON_ART)) {
    const key = weaponTextureKey(id)
    if (scene.textures.exists(key)) continue
    const canvas = scene.textures.createCanvas(key, F * 3, F)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    for (let pose = 0; pose < 3; pose++) draw(ctx, pose * F, pose)
    canvas.refresh()
    scene.textures.addSpriteSheet(key, canvas, { frameWidth: F, frameHeight: F })
  }
}

// ===== Ikon senjata & armor buat shop / HUD =====
// 48x48, satu frame, dipakai sebagai gambar item di panel toko.
export const weaponIconKey = (weaponId: string) => `icon_wpn_${weaponId}`

export function generateWeaponIcons(scene: Phaser.Scene) {
  for (const [id, draw] of Object.entries(WEAPON_ART)) {
    const key = weaponIconKey(id)
    if (scene.textures.exists(key)) continue
    const canvas = scene.textures.createCanvas(key, F, F)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    // Pose samping, diputar dikit biar kelihatan kayak ikon inventori
    ctx.save()
    ctx.translate(F / 2, F / 2)
    ctx.rotate(-Math.PI / 5)
    ctx.translate(-F / 2, -F / 2)
    draw(ctx, 0, 0)
    ctx.restore()
    canvas.refresh()
  }
}

// Ikon armor — torso kecil pakai armornya, jadi beda tiap tier kelihatan
export const armorIconKey = (armorId: string) => `icon_arm_${armorId}`

export function generateArmorIcons(
  scene: Phaser.Scene,
  drawTorso: (ctx: CanvasRenderingContext2D, ox: number, armorId: string) => void,
  armorIds: string[]
) {
  for (const id of armorIds) {
    const key = armorIconKey(id)
    if (scene.textures.exists(key)) continue
    const canvas = scene.textures.createCanvas(key, F, F)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false
    drawTorso(ctx, 0, id)
    canvas.refresh()
  }
}

// Dipakai efek tebas melee — warna trail ikut senjata
export const WEAPON_TRAIL: Record<string, string> = {
  stick: '#c89a5b',
  police: '#8fa0ff',
  bat: '#ff8f7a',
  katana: '#9fe8ff',
  shotgun: '#ffc46b',
}

export { shade, INK }
