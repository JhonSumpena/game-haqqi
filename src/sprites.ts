import Phaser from 'phaser'
import { COSMETICS, type Cosmetic } from './config'

// Palette tiap hero — dipakai atlas normal + atlas kosmetik
const HERO_PALETTES: Record<string, HeroPalette> = {
  // Palette Haqi dari foto (haqi.png): rambut coklat gelap, baju navy, sepatu oranye
  haqi: { skin: '#c08a63', hair: '#4a352e', shirt: '#0e304e', pants: '#0e2c54', glasses: true, shoes: '#ee7329' },
  nafis: { skin: '#e8b78a', hair: '#6b4a2b', shirt: '#2e9e5b', pants: '#3a3f4a', glasses: false, shoes: '#3a3f4a' },
  shaka: { skin: '#f0c49b', hair: '#1c1c1c', shirt: '#d97a2e', pants: '#3a3f4a', glasses: false, shoes: '#3a3f4a' },
}

export function generateCharacterAtlases(scene: Phaser.Scene) {
  // Guard: kalau texture uda ada (HMR reload), skip biar ga dobel
  if (scene.textures.exists('hero_haqi')) return
  const frameSize = 24
  const dirs = ['down', 'up', 'left', 'right'] as const
  const FRAMES_PER_DIR = 5 // idle + 4 walk

  for (const [key, c] of Object.entries(HERO_PALETTES)) {
    const canvas = scene.textures.createCanvas(`hero_${key}`, frameSize * dirs.length * FRAMES_PER_DIR, frameSize)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false

    dirs.forEach((dir, di) => {
      const base = di * FRAMES_PER_DIR
      // Idle (frame 0) — pose berdiri
      drawHero(ctx, base * frameSize, c, dir, -1)
      // Walk cycle 4 frame — gait natural: maju, passing, undur, passing
      for (let f = 0; f < 4; f++) {
        drawHero(ctx, (base + 1 + f) * frameSize, c, dir, f)
      }
    })

    canvas.refresh()
    scene.textures.addSpriteSheet(`hero_${key}`, canvas, {
      frameWidth: frameSize,
      frameHeight: frameSize,
    })
  }

    // Zombie — 24x24, 4 frame walk (gait goyah ala zombie)
    const zCanvas = scene.textures.createCanvas('zombie', frameSize * 4, frameSize)
    if (zCanvas) {
      const ctx = zCanvas.getContext()
      ctx.imageSmoothingEnabled = false
      for (let f = 0; f < 4; f++) {
        drawZombie(ctx, f * frameSize, f)
      }
      zCanvas.refresh()
      scene.textures.addSpriteSheet('zombie', zCanvas, {
        frameWidth: frameSize,
        frameHeight: frameSize,
      })
    }

    // Zombie runner — 24x24, postur lari, rambut gondrong kusut
    const rCanvas = scene.textures.createCanvas('zombie_runner', frameSize * 4, frameSize)
    if (rCanvas) {
      const ctx = rCanvas.getContext()
      ctx.imageSmoothingEnabled = false
      for (let f = 0; f < 4; f++) {
        drawZombieRunner(ctx, f * frameSize, f)
      }
      rCanvas.refresh()
      scene.textures.addSpriteSheet('zombie_runner', rCanvas, {
        frameWidth: frameSize,
        frameHeight: frameSize,
      })
    }

    // Zombie brute — 32x32, badan lebar, baju robek, perban
    const bruteSize = 32
    const bruteCanvas = scene.textures.createCanvas('zombie_brute', bruteSize * 4, bruteSize)
    if (bruteCanvas) {
      const ctx = bruteCanvas.getContext()
      ctx.imageSmoothingEnabled = false
      for (let f = 0; f < 4; f++) {
        drawZombieBrute(ctx, f * bruteSize, f % 2 === 1)
      }
      bruteCanvas.refresh()
      scene.textures.addSpriteSheet('zombie_brute', bruteCanvas, {
        frameWidth: bruteSize,
        frameHeight: bruteSize,
      })
    }

  // Zombie raja (boss) — 48x48 detail
  const bossSize = frameSize * 2
  const bCanvas = scene.textures.createCanvas('zombie_boss', bossSize, bossSize)
  if (bCanvas) {
    const ctx = bCanvas.getContext()
    ctx.imageSmoothingEnabled = false
    drawBoss(ctx)
    bCanvas.refresh()
    scene.textures.addSpriteSheet('zombie_boss', bCanvas, {
      frameWidth: bossSize,
      frameHeight: bossSize,
    })
  }

  // ===== Hantu — 24x24, 4 frame bobol (ghost float)
  const ghostDefs: [string, (c: CanvasRenderingContext2D, o: number, s: boolean) => void][] = [
    ['ghost_pocong', drawGhostPocong],
    ['ghost_tuyul', drawGhostTuyul],
    ['ghost_kunti', drawGhostKunti],
    ['ghost_kuyang', drawGhostKuyang],
    ['ghost_drakula', drawGhostDrakula],
    ['ghost_vampir', drawGhostVampir],
  ]
  for (const [key, fn] of ghostDefs) {
    const gCanvas = scene.textures.createCanvas(key, frameSize * 4, frameSize)
    if (!gCanvas) continue
    const ctx = gCanvas.getContext()
    ctx.imageSmoothingEnabled = false
    for (let f = 0; f < 4; f++) {
      fn(ctx, f * frameSize, f % 2 === 1)
    }
    gCanvas.refresh()
    scene.textures.addSpriteSheet(key, gCanvas, {
      frameWidth: frameSize,
      frameHeight: frameSize,
    })
  }

  // Buto Ijo — 32x32, badan gede
  const butoSize = 32
  const butoCanvas = scene.textures.createCanvas('ghost_buto_ijo', butoSize * 4, butoSize)
  if (butoCanvas) {
    const ctx = butoCanvas.getContext()
    ctx.imageSmoothingEnabled = false
    for (let f = 0; f < 4; f++) {
      drawGhostButoIjo(ctx, f * butoSize, f % 2 === 1)
    }
    butoCanvas.refresh()
    scene.textures.addSpriteSheet('ghost_buto_ijo', butoCanvas, {
      frameWidth: butoSize,
      frameHeight: butoSize,
    })
  }

  // Weapon sprite (kayu)
  const wCanvas = scene.textures.createCanvas('weapon_stick', frameSize, frameSize)
  if (wCanvas) {
    const ctx = wCanvas.getContext()
    ctx.fillStyle = '#7c4a1e'
    ctx.fillRect(frameSize / 2 - 2, 2, 4, frameSize - 5)
    ctx.fillStyle = '#9c6428'
    ctx.fillRect(frameSize / 2 - 2, 2, 2, frameSize - 5)
    ctx.fillStyle = '#5c3414'
    ctx.fillRect(frameSize / 2, 2, 1, frameSize - 5)
    wCanvas.refresh()
    scene.textures.addSpriteSheet('weapon_stick', wCanvas, {
      frameWidth: frameSize,
      frameHeight: frameSize,
    })
  }
}

// Atlas kosmetik superhero — tiap hero × tiap costume. Layout sama persis atlas normal
// (4 arah × 5 frame × 24px). Texture: hero_{heroId}_{cosmeticId}
export function generateCosmeticAtlases(scene: Phaser.Scene) {
  // Guard: kalau texture uda ada (HMR reload), skip biar ga dobel
  if (scene.textures.exists('hero_haqi_super')) return
  const frameSize = 24
  const dirs = ['down', 'up', 'left', 'right'] as const
  const FRAMES_PER_DIR = 5

  for (const [heroKey, palette] of Object.entries(HERO_PALETTES)) {
    for (const cos of COSMETICS) {
      const key = `hero_${heroKey}_${cos.id}`
      if (scene.textures.exists(key)) continue
      const canvas = scene.textures.createCanvas(key, frameSize * dirs.length * FRAMES_PER_DIR, frameSize)
      if (!canvas) continue
      const ctx = canvas.getContext()
      ctx.imageSmoothingEnabled = false
      dirs.forEach((dir, di) => {
        const base = di * FRAMES_PER_DIR
        drawHero(ctx, base * frameSize, palette, dir, -1, cos)
        for (let f = 0; f < 4; f++) {
          drawHero(ctx, (base + 1 + f) * frameSize, palette, dir, f, cos)
        }
      })
      canvas.refresh()
      scene.textures.addSpriteSheet(key, canvas, { frameWidth: frameSize, frameHeight: frameSize })
    }
  }
}

// NPC pedagang (kakek Jakarta): peci hitam, baju koko putih, sarung, tongkat
// 24x24, 2 frame idle bob
function drawNpc(ctx: CanvasRenderingContext2D, ox: number, step: number) {
  const skin = '#a0714f'
  const cloth = '#f0ece0'
  const sarong = '#5a3a2a'
  const bob = step === 1 ? 1 : 0

  // Bayangan
  px(ctx, ox + 6, 22, 12, 2, 'rgba(0,0,0,0.25)')

  // Kaki (sarung)
  px(ctx, ox + 7, 18, 3, 5, sarong)
  px(ctx, ox + 14, 18, 3, 5, sarong)
  // Sandal
  px(ctx, ox + 7, 22, 3, 1, '#3a2a1a')
  px(ctx, ox + 14, 22, 3, 1, '#3a2a1a')

  // Badan (baju koko) + bob
  px(ctx, ox + 5, 10 + bob, 14, 9, OUTLINE)
  px(ctx, ox + 6, 10 + bob, 12, 9, cloth)
  // Kancing koko
  px(ctx, ox + 11, 12 + bob, 2, 4, '#b8b0a0')

  // Tongkat (di tangan kanan)
  px(ctx, ox + 20, 4 + bob, 2, 18, '#6b4a2b')
  px(ctx, ox + 20, 4 + bob, 2, 2, '#8b6a4b')

  // Tangan
  px(ctx, ox + 4, 11 + bob, 2, 5, skin)
  px(ctx, ox + 18, 11 + bob, 2, 5, skin)

  // Kepala
  px(ctx, ox + 7, 2 + bob, 10, 9, OUTLINE)
  px(ctx, ox + 8, 3 + bob, 8, 7, skin)

  // Peci hitam
  px(ctx, ox + 7, 1 + bob, 10, 3, '#1a1a1a')
  px(ctx, ox + 8, 0 + bob, 8, 1, '#1a1a1a')

  // Jenggot putih
  px(ctx, ox + 8, 8 + bob, 8, 2, '#e8e8e8')
  px(ctx, ox + 10, 10 + bob, 4, 1, '#e8e8e8')

  // Mata
  px(ctx, ox + 10, 5 + bob, 2, 2, '#2b2b2b')
  px(ctx, ox + 14, 5 + bob, 2, 2, '#2b2b2b')

  // Alis putih
  px(ctx, ox + 9, 4 + bob, 4, 1, '#d8d8d8')
  px(ctx, ox + 13, 4 + bob, 4, 1, '#d8d8d8')
}

export function generateNpcTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('npc_kakek')) return
  const frameSize = 24
  const canvas = scene.textures.createCanvas('npc_kakek', frameSize * 2, frameSize)
  if (!canvas) return
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  drawNpc(ctx, 0, 0)
  drawNpc(ctx, frameSize, 1)
  canvas.refresh()
  scene.textures.addSpriteSheet('npc_kakek', canvas, { frameWidth: frameSize, frameHeight: frameSize })
}

// NPC Mang DODO — tukang ganti job: blangkon, baju hijau, sarung coklat
function drawNpcDodo(ctx: CanvasRenderingContext2D, ox: number, step: number) {
  const skin = '#8a6a4a'
  const cloth = '#2e8b57'
  const sarong = '#4a3020'
  const OUTLINE = '#1a1a1a'
  const bob = step === 1 ? 1 : 0

  // Bayangan
  px(ctx, ox + 6, 22, 12, 2, 'rgba(0,0,0,0.25)')

  // Kaki (sarung)
  px(ctx, ox + 7, 18, 3, 5, sarong)
  px(ctx, ox + 14, 18, 3, 5, sarong)
  // Sandal
  px(ctx, ox + 7, 22, 3, 1, '#2a1a10')
  px(ctx, ox + 14, 22, 3, 1, '#2a1a10')

  // Badan (baju hijau) + bob
  px(ctx, ox + 5, 10 + bob, 14, 9, OUTLINE)
  px(ctx, ox + 6, 10 + bob, 12, 9, cloth)
  // Kancing
  px(ctx, ox + 11, 12 + bob, 2, 4, '#1e5c3a')

  // Tangan
  px(ctx, ox + 4, 11 + bob, 2, 5, skin)
  px(ctx, ox + 18, 11 + bob, 2, 5, skin)

  // Kepala
  px(ctx, ox + 7, 2 + bob, 10, 9, OUTLINE)
  px(ctx, ox + 8, 3 + bob, 8, 7, skin)

  // Blangkon hitam (ikat Jawa)
  px(ctx, ox + 6, 1 + bob, 12, 3, '#1a1a1a')
  px(ctx, ox + 6, 0 + bob, 2, 1, '#1a1a1a')
  px(ctx, ox + 16, 0 + bob, 2, 1, '#1a1a1a')

  // Kumis
  px(ctx, ox + 9, 8 + bob, 6, 1, '#2a2a2a')

  // Mata
  px(ctx, ox + 10, 5 + bob, 2, 2, '#2b2b2b')
  px(ctx, ox + 14, 5 + bob, 2, 2, '#2b2b2b')
}

export function generateDodoTexture(scene: Phaser.Scene) {
  if (scene.textures.exists('npc_dodo')) return
  const frameSize = 24
  const canvas = scene.textures.createCanvas('npc_dodo', frameSize * 2, frameSize)
  if (!canvas) return
  const ctx = canvas.getContext()
  ctx.imageSmoothingEnabled = false
  drawNpcDodo(ctx, 0, 0)
  drawNpcDodo(ctx, frameSize, 1)
  canvas.refresh()
  scene.textures.addSpriteSheet('npc_dodo', canvas, { frameWidth: frameSize, frameHeight: frameSize })
}

// Kendaraan decor pixel-art (mobil, motor, sepeda) — diparkir di pinggir jalan
export function generateVehicleTextures(scene: Phaser.Scene) {
  // Guard: kalau texture uda ada (HMR reload), skip biar ga dobel
  if (scene.textures.exists('vehicle_car_red')) return
  const drawWheel = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    px(ctx, x, y, 4, 4, OUTLINE)
    px(ctx, x + 1, y + 1, 2, 2, '#555555')
    // Hub roda (detail kecil — ga kotak polos)
    px(ctx, x + 1, y + 1, 1, 1, '#9a9a9a')
  }
  const drawShadow = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    px(ctx, x, y, w, h, 'rgba(0,0,0,0.3)')
    px(ctx, x + 1, y + 1, w - 2, Math.max(1, h - 2), 'rgba(0,0,0,0.15)')
  }

  // Mobil — 28x16 (samping), 3 warna
  const carColors = [
    { id: 'vehicle_car_red', body: '#c0392b', dark: '#922b21', roof: '#e74c3c' },
    { id: 'vehicle_car_blue', body: '#2980b9', dark: '#1f618d', roof: '#3498db' },
    { id: 'vehicle_car_yellow', body: '#d4ac0d', dark: '#9a7d0a', roof: '#f1c40f' },
  ]
  for (const c of carColors) {
    const cv = scene.textures.createCanvas(c.id, 28, 16)
    if (!cv) continue
    const ctx = cv.getContext()
    ctx.imageSmoothingEnabled = false

    // Bayangan bawah
    drawShadow(ctx, 0, 13, 28, 3)
    // Badan bawah
    px(ctx, 1, 8, 26, 6, OUTLINE)
    px(ctx, 2, 8, 24, 5, c.body)
    // Bagasi & kap mesin (lebih gelap)
    px(ctx, 2, 8, 6, 5, c.dark)
    px(ctx, 20, 8, 6, 5, c.dark)
    // Kabin / atap
    px(ctx, 7, 3, 14, 6, OUTLINE)
    px(ctx, 8, 3, 12, 5, c.roof)
    // Kaca depan & belakang + refleksi
    px(ctx, 8, 4, 3, 3, '#aed6f1')
    px(ctx, 17, 4, 3, 3, '#aed6f1')
    px(ctx, 9, 4, 1, 2, 'rgba(255,255,255,0.7)') // kilau kaca
    px(ctx, 18, 4, 1, 2, 'rgba(255,255,255,0.7)')
    // Spion
    px(ctx, 6, 4, 1, 2, c.dark)
    px(ctx, 21, 4, 1, 2, c.dark)
    // Lampu depan menyala (tema malam — glow)
    px(ctx, 1, 10, 1, 2, '#fff3b0')
    px(ctx, 0, 10, 1, 2, 'rgba(255,243,176,0.5)') // glow
    // Lampu belakang merah
    px(ctx, 26, 10, 1, 2, '#ff2d2d')
    px(ctx, 27, 10, 1, 2, 'rgba(255,45,45,0.5)')
    // Garis body highlight (bukan flat)
    px(ctx, 3, 9, 22, 1, 'rgba(255,255,255,0.15)')

    cv.refresh()
    scene.textures.addSpriteSheet(c.id, cv, { frameWidth: 28, frameHeight: 16 })
  }

  // Motor — 14x16 (samping)
  const mv = scene.textures.createCanvas('vehicle_motor', 14, 16)
  if (mv) {
    const ctx = mv.getContext()
    ctx.imageSmoothingEnabled = false
    // Bayangan
    drawShadow(ctx, 0, 13, 14, 3)
    // Roda
    drawWheel(ctx, 1, 10)
    drawWheel(ctx, 9, 10)
    // Rangka
    px(ctx, 4, 5, 7, 2, '#2c2c2c')
    px(ctx, 5, 6, 2, 5, '#2c2c2c')
    px(ctx, 10, 7, 2, 4, '#2c2c2c')
    // Stang
    px(ctx, 2, 3, 5, 2, '#4a4a4a')
    // Jok
    px(ctx, 6, 3, 4, 2, '#7b241c')
    // Lampu depan menyala
    px(ctx, 11, 7, 2, 1, '#fff3b0')
    px(ctx, 12, 7, 2, 1, 'rgba(255,243,176,0.5)')
    // Spion
    px(ctx, 3, 2, 1, 2, '#4a4a4a')
    // Highlight rangka
    px(ctx, 5, 6, 1, 3, 'rgba(255,255,255,0.15)')
    mv.refresh()
    scene.textures.addSpriteSheet('vehicle_motor', mv, { frameWidth: 14, frameHeight: 16 })
  }

  // Sepeda — 16x14 (samping)
  const bv = scene.textures.createCanvas('vehicle_bike', 16, 14)
  if (bv) {
    const ctx = bv.getContext()
    ctx.imageSmoothingEnabled = false
    // Bayangan
    drawShadow(ctx, 0, 11, 16, 3)
    // Roda
    drawWheel(ctx, 0, 8)
    drawWheel(ctx, 12, 8)
    // Rangka segitiga
    px(ctx, 3, 6, 2, 3, '#e67e22')
    px(ctx, 4, 5, 6, 2, '#e67e22')
    px(ctx, 8, 6, 2, 3, '#e67e22')
    // Setang
    px(ctx, 2, 2, 5, 2, '#8e44ad')
    px(ctx, 2, 3, 1, 3, '#8e44ad')
    // Jok
    px(ctx, 6, 3, 4, 1, '#2c3e50')
    // Pedal
    px(ctx, 5, 9, 2, 1, '#7f8c8d')
    // Highlight rangka
    px(ctx, 4, 5, 1, 1, 'rgba(255,255,255,0.4)')
    bv.refresh()
    scene.textures.addSpriteSheet('vehicle_bike', bv, { frameWidth: 16, frameHeight: 14 })
  }
}

// ---- Detail pixel-art ----

type HeroPalette = { skin: string; hair: string; shirt: string; pants: string; glasses: boolean; shoes: string }

const OUTLINE = '#1a1a1a'

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

function drawHero(ctx: CanvasRenderingContext2D, ox: number, c: HeroPalette, dir: string, step: number, cos?: Cosmetic | null) {
  const s = c.skin
  const h = c.hair
  const shirt = cos?.shirt ?? c.shirt
  const pants = cos?.pants ?? c.pants
  // step: -1 = idle (kaki rapat, napas bob), 0-3 = walk cycle:
  // 0 = kaki kiri maju, 1 = passing (badan naik), 2 = kaki kanan maju, 3 = passing
  const idle = step < 0
  const s0 = idle ? 0 : step
  // Body bob: stance (0,2) badan turun, passing (1,3) badan naik → bounce alami
  const bodyY = idle ? 1 : s0 % 2 === 1 ? -1 : 0
  // Lift + geser tiap kaki — kaki maju angkat tinggi & geser ke depan
  const liftL = idle ? 0 : s0 === 0 ? 2 : s0 === 2 ? 0 : 1
  const liftR = idle ? 0 : s0 === 2 ? 2 : s0 === 0 ? 0 : 1
  const offL = idle ? 0 : s0 === 0 ? -1 : s0 === 2 ? 1 : 0
  const offR = idle ? 0 : s0 === 2 ? -1 : s0 === 0 ? 1 : 0

  // Bayangan tipis di bawah kaki
  px(ctx, ox + 6, 22, 12, 2, 'rgba(0,0,0,0.25)')

  // Cape — di belakang badan (paling awal biar ketutup badan)
  if (cos?.cape) {
    px(ctx, ox + 1, 8 + bodyY, 22, 13, cos.cape)
    px(ctx, ox + 1, 8 + bodyY, 22, 2, OUTLINE)
    px(ctx, ox + 21, 9 + bodyY, 1, 10, OUTLINE)
    px(ctx, ox + 2, 8 + bodyY, 1, 12, OUTLINE)
  }

  // Kaki (belakang) — lift beda tiap fase, geser sesuai arah langkah
  px(ctx, ox + 6 + offL, 17, 4, 6, OUTLINE)
  px(ctx, ox + 14 + offR, 17, 4, 6, OUTLINE)
  px(ctx, ox + 7 + offL, 17, 2, 6 - liftL, pants)
  px(ctx, ox + 15 + offR, 17, 2, 6 - liftR, pants)
  // Sepatu berwarna (ciri khas tiap karakter)
  px(ctx, ox + 6 + offL, 21, 4, 2, OUTLINE)
  px(ctx, ox + 14 + offR, 21, 4, 2, OUTLINE)
  px(ctx, ox + 7 + offL, 21, 3, 1, c.shoes)

  // Badan (baju) — ikut body bob
  px(ctx, ox + 4, 10 + bodyY, 16, 8, OUTLINE)
  px(ctx, ox + 6, 10 + bodyY, 12, 8, shirt)
  // Emblem di dada (kosmetik superhero)
  if (cos?.emblem) {
    px(ctx, ox + 10, 12 + bodyY, 4, 3, cos.emblem)
    px(ctx, ox + 11, 12 + bodyY, 2, 1, 'rgba(255,255,255,0.6)')
  }
  // Kancing / detail baju
  if (!cos?.emblem) px(ctx, ox + 11, 13 + bodyY, 2, 3, 'rgba(255,255,255,0.25)')

  // Tangan — ayun berlawanan kaki (natural swing)
  if (dir === 'left' || dir === 'right') {
    // Side view: tangan depan/belakang geser horizontal
    const f = idle ? 0 : s0 === 0 ? -1 : s0 === 2 ? 1 : 0
    px(ctx, ox + 3 + f, 11 + bodyY, 2, 5, s)
    px(ctx, ox + 19 - f, 11 + bodyY, 2, 5, s)
  } else {
    // Front/back: tangan naik-turun bergantian
    const f = idle ? 0 : s0 === 0 ? 1 : s0 === 2 ? -1 : 0
    px(ctx, ox + 4, 11 + bodyY - f, 2, 5, s)
    px(ctx, ox + 18, 11 + bodyY + f, 2, 5, s)
  }

  // Leher
  px(ctx, ox + 10, 9 + bodyY, 4, 2, s)

  // Kepala
  px(ctx, ox + 6, 2 + bodyY, 12, 8, OUTLINE)
  px(ctx, ox + 8, 2 + bodyY, 8, 7, s)

  // Helm (kosmetik) ganti rambut
  if (cos?.helmet) {
    px(ctx, ox + 6, 0 + bodyY, 12, 4, cos.helmet)
    px(ctx, ox + 6, 2 + bodyY, 2, 3, cos.helmet)
    px(ctx, ox + 16, 2 + bodyY, 2, 3, cos.helmet)
    px(ctx, ox + 8, 0 + bodyY, 2, 1, cos.helmet)
    px(ctx, ox + 14, 0 + bodyY, 2, 1, cos.helmet)
  } else {
    // Rambut (ikal, menutup dahi)
    px(ctx, ox + 6, 1 + bodyY, 12, 3, h)
    px(ctx, ox + 6, 2 + bodyY, 2, 2, h)
    px(ctx, ox + 16, 2 + bodyY, 2, 2, h)
    px(ctx, ox + 8, 1 + bodyY, 2, 1, h)
    px(ctx, ox + 14, 1 + bodyY, 2, 1, h)
  }

  // Mata: mask (kosmetik) > kacamata > normal
  const eyeY = 5 + bodyY
  if (cos?.mask) {
    // Mask superhero — strip gelap sepanjang mata
    px(ctx, ox + 7, 4 + bodyY, 10, 3, cos.mask)
    px(ctx, ox + 9, 5 + bodyY, 2, 2, '#ffffff')
    px(ctx, ox + 14, 5 + bodyY, 2, 2, '#ffffff')
    px(ctx, ox + 10, 5 + bodyY, 1, 1, '#2b2b2b')
    px(ctx, ox + 15, 5 + bodyY, 1, 1, '#2b2b2b')
  } else if (c.glasses) {
    // Kacamata bulat Haqi
    px(ctx, ox + 7, eyeY - 1, 4, 4, OUTLINE)
    px(ctx, ox + 13, eyeY - 1, 4, 4, OUTLINE)
    px(ctx, ox + 8, eyeY, 2, 2, '#2b2b2b')
    px(ctx, ox + 14, eyeY, 2, 2, '#2b2b2b')
    // Jembatan kacamata
    px(ctx, ox + 11, eyeY, 2, 1, OUTLINE)
    // Kilau lensa
    px(ctx, ox + 8, eyeY, 1, 1, 'rgba(255,255,255,0.6)')
    px(ctx, ox + 14, eyeY, 1, 1, 'rgba(255,255,255,0.6)')
  } else {
    px(ctx, ox + 9, eyeY, 2, 2, '#2b2b2b')
    px(ctx, ox + 14, eyeY, 2, 2, '#2b2b2b')
    px(ctx, ox + 10, eyeY, 1, 1, '#fff')
  }

  // Mulut / alis
  px(ctx, ox + 10, 8 + bodyY, 4, 1, '#b98a6a')
}

function drawZombie(ctx: CanvasRenderingContext2D, ox: number, step: number) {
  const skin = '#8fbf8f'
  const skinDark = '#6da06d'
  const cloth = '#4a5d4a'
  // step: 0-3 gait goyah ala zombie — lift beda tiap fase + badan miring
  const s0 = step % 4
  const liftL = s0 === 0 ? 2 : s0 === 2 ? 0 : 1
  const liftR = s0 === 2 ? 2 : s0 === 0 ? 0 : 1
  const offL = s0 === 0 ? -1 : s0 === 2 ? 1 : 0
  const offR = s0 === 2 ? -1 : s0 === 0 ? 1 : 0
  // Goyah: badan miring pelan (1px) kiri-kanan
  const sway = s0 % 2 === 0 ? 0 : 1

  px(ctx, ox + 6, 22, 12, 2, 'rgba(0,0,0,0.25)')

  // Kaki — lift beda tiap fase, geser goyah
  px(ctx, ox + 6 + offL, 17, 4, 6, OUTLINE)
  px(ctx, ox + 14 + offR, 17, 4, 6, OUTLINE)
  px(ctx, ox + 7 + offL, 17, 2, 6 - liftL, skinDark)
  px(ctx, ox + 15 + offR, 17, 2, 6 - liftR, skinDark)

  // Badan compang-camping — miring (sway)
  px(ctx, ox + 4 + sway, 10, 16, 8, OUTLINE)
  px(ctx, ox + 6 + sway, 10, 12, 8, cloth)
  px(ctx, ox + 8 + sway, 12, 3, 2, skinDark) // sobekan
  px(ctx, ox + 14 + sway, 14, 3, 2, skinDark)

  // Tangan terangkat ke depan — goyang pelan
  px(ctx, ox + 5 + sway, 9, 2, 6, skin)
  px(ctx, ox + 17 - sway, 9, 2, 6, skin)

  // Kepala miring — ikut sway
  px(ctx, ox + 6 + sway, 2, 12, 8, OUTLINE)
  px(ctx, ox + 8 + sway, 2, 8, 7, skin)

  // Rambut kusut
  px(ctx, ox + 6 + sway, 1, 12, 3, '#2f4a2f')
  px(ctx, ox + 9 + sway, 0, 2, 1, '#2f4a2f')
  px(ctx, ox + 13 + sway, 0, 2, 1, '#2f4a2f')

  // Mata merah menyala
  px(ctx, ox + 9 + sway, 5, 2, 2, '#e63946')
  px(ctx, ox + 14 + sway, 5, 2, 2, '#e63946')
  px(ctx, ox + 10 + sway, 5, 1, 1, '#ffb3b3')

  // Luka di kepala
  px(ctx, ox + 7 + sway, 6, 1, 2, '#7a2e2e')
}

function drawBoss(ctx: CanvasRenderingContext2D) {
  // Zombie raja — 48x48, detail lebih besar
  const skin = '#5f8f5f'
  const skinDark = '#456f45'
  const cloth = '#2f3f2f'

  // Bayangan
  px(ctx, 14, 44, 20, 4, 'rgba(0,0,0,0.3)')

  // Kaki besar
  px(ctx, 12, 34, 10, 12, OUTLINE)
  px(ctx, 26, 34, 10, 12, OUTLINE)
  px(ctx, 14, 34, 6, 10, skinDark)
  px(ctx, 28, 34, 6, 10, skinDark)

  // Badan
  px(ctx, 8, 20, 32, 16, OUTLINE)
  px(ctx, 12, 20, 24, 16, cloth)
  // Sabuk
  px(ctx, 12, 31, 24, 3, '#5a3a1a')
  px(ctx, 21, 31, 6, 3, '#c9a227')
  // Sobekan
  px(ctx, 16, 24, 5, 4, skinDark)
  px(ctx, 28, 27, 5, 4, skinDark)

  // Tangan
  px(ctx, 8, 18, 5, 12, skin)
  px(ctx, 35, 18, 5, 12, skin)
  px(ctx, 6, 16, 4, 4, skin)
  px(ctx, 38, 16, 4, 4, skin)

  // Leher & kepala
  px(ctx, 20, 17, 8, 4, skin)
  px(ctx, 13, 4, 22, 16, OUTLINE)
  px(ctx, 16, 4, 16, 14, skin)

  // Rambut liar
  px(ctx, 12, 2, 24, 5, '#1a2f1a')
  px(ctx, 14, 1, 4, 2, '#1a2f1a')
  px(ctx, 22, 0, 4, 2, '#1a2f1a')
  px(ctx, 30, 1, 4, 2, '#1a2f1a')

  // Mata merah
  px(ctx, 18, 10, 5, 5, '#e63946')
  px(ctx, 27, 10, 5, 5, '#e63946')
  px(ctx, 20, 11, 2, 2, '#ff9a9a')
  px(ctx, 29, 11, 2, 2, '#ff9a9a')

  // Mulut bergigi
  px(ctx, 17, 16, 15, 4, '#2b2b2b')
  px(ctx, 18, 16, 3, 2, '#e8e0c8')
  px(ctx, 23, 16, 3, 2, '#e8e0c8')
  px(ctx, 28, 16, 3, 2, '#e8e0c8')

  // Luka di pipi
  px(ctx, 12, 8, 2, 4, '#7a2e2e')
}

// Zombie runner — lari, rambut gondrong, baju olahraga robek
function drawZombieRunner(ctx: CanvasRenderingContext2D, ox: number, step: number) {
  const skin = '#a8c8a0'
  const skinDark = '#7fa877'
  const cloth = '#8e3b3b' // merah kusam
  // step: 0-3 gait lari — lift gede (kaki angkat tinggi), badan bounce
  const s0 = step % 4
  const liftL = s0 === 0 ? 3 : s0 === 2 ? 1 : 2
  const liftR = s0 === 2 ? 3 : s0 === 0 ? 1 : 2
  const offL = s0 === 0 ? -2 : s0 === 2 ? 2 : 0
  const offR = s0 === 2 ? -2 : s0 === 0 ? 2 : 0
  const bounce = s0 % 2 === 1 ? -1 : 0
  const f = s0 === 0 ? 2 : s0 === 2 ? -2 : 0

  px(ctx, ox + 6, 22, 12, 2, 'rgba(0,0,0,0.25)')

  // Kaki lari — angkat tinggi (beda sama walker)
  px(ctx, ox + 5 + offL, 16 + bounce, 4, 7, OUTLINE)
  px(ctx, ox + 15 + offR, 16 + bounce, 4, 7, OUTLINE)
  px(ctx, ox + 6 + offL, 16 + bounce, 2, 7 - liftL, skinDark)
  px(ctx, ox + 16 + offR, 16 + bounce, 2, 7 - liftR, skinDark)

  // Badan condong ke depan — bounce pas passing
  px(ctx, ox + 3, 9 + bounce, 18, 9, OUTLINE)
  px(ctx, ox + 4, 10 + bounce, 16, 7, cloth)
  // Garis tengah baju
  px(ctx, ox + 10, 10 + bounce, 2, 7, 'rgba(0,0,0,0.3)')
  // Sobekan
  px(ctx, ox + 6, 12 + bounce, 3, 2, skinDark)

  // Tangan ayun — satu ke depan, satu ke belakang (berlawanan kaki)
  px(ctx, ox + 2 + f, 9 + bounce, 2, 7, skin)
  px(ctx, ox + 20 - f, 8 + bounce, 2, 6, skin)

  // Kepala — bounce
  px(ctx, ox + 6, 1 + bounce, 12, 9, OUTLINE)
  px(ctx, ox + 8, 2 + bounce, 8, 7, skin)

  // Rambut gondrong kusut
  px(ctx, ox + 6, 0 + bounce, 12, 4, '#3a2a1a')
  px(ctx, ox + 5, 2 + bounce, 2, 5, '#3a2a1a')
  px(ctx, ox + 5, 5 + bounce, 1, 3, '#3a2a1a')

  // Mata merah
  px(ctx, ox + 9, 5 + bounce, 2, 2, '#ff2d2d')
  px(ctx, ox + 14, 5 + bounce, 2, 2, '#ff2d2d')
  px(ctx, ox + 10, 5 + bounce, 1, 1, '#ffb3b3')

  // Luka kepala
  px(ctx, ox + 16, 3 + bounce, 1, 2, '#7a2e2e')
}

// Zombie brute — 32x32, badan besar, perban, bekas luka
function drawZombieBrute(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = '#7fa07f'
  const skinDark = '#5c7c5c'
  const cloth = '#4a3a4a' // ungu kusam
  const legLift = step ? 1 : 0

  px(ctx, ox + 8, 30, 16, 2, 'rgba(0,0,0,0.3)')

  // Kaki tebal
  px(ctx, ox + 6, 24, 8, 8, OUTLINE)
  px(ctx, ox + 18, 24, 8, 8, OUTLINE)
  px(ctx, ox + 7, 24, 6, 8 - legLift, skinDark)
  px(ctx, ox + 19, 24, 6, 8 + legLift, skinDark)

  // Badan besar (lebih lebar dari kepala)
  px(ctx, ox + 2, 14, 28, 12, OUTLINE)
  px(ctx, ox + 4, 14, 24, 12, cloth)
  // Perban
  px(ctx, ox + 10, 18, 12, 3, '#d8d0c0')
  px(ctx, ox + 12, 18, 2, 3, '#b0a890')
  // Sabuk
  px(ctx, ox + 4, 24, 24, 3, '#3a2a1a')
  px(ctx, ox + 14, 24, 5, 3, '#c9a227')
  // Sobekan luka
  px(ctx, ox + 6, 16, 4, 3, '#7a2e2e')
  px(ctx, ox + 24, 20, 4, 3, '#7a2e2e')

  // Tangan besar
  px(ctx, ox + 2, 12, 4, 10, skin)
  px(ctx, ox + 26, 12, 4, 10, skin)
  px(ctx, ox + 1, 10, 3, 4, skin)
  px(ctx, ox + 28, 10, 3, 4, skin)

  // Leher & kepala
  px(ctx, ox + 13, 12, 6, 3, skin)
  px(ctx, ox + 7, 2, 18, 12, OUTLINE)
  px(ctx, ox + 9, 2, 14, 10, skin)

  // Rambut pendek botak sebagian
  px(ctx, ox + 7, 1, 18, 3, '#1a2f1a')
  px(ctx, ox + 12, 0, 4, 2, '#1a2f1a')

  // Mata merah kecil
  px(ctx, ox + 12, 6, 3, 3, '#e63946')
  px(ctx, ox + 19, 6, 3, 3, '#e63946')
  px(ctx, ox + 13, 7, 1, 1, '#ff9a9a')

  // Mulut lebar bergigi
  px(ctx, ox + 11, 11, 12, 3, '#2b2b2b')
  px(ctx, ox + 13, 11, 3, 2, '#e8e0c8')
  px(ctx, ox + 19, 11, 3, 2, '#e8e0c8')

  // Luka di dahi
  px(ctx, ox + 15, 3, 3, 1, '#7a2e2e')
}

// ===== Hantu Indonesia =====

// Pocong — putih, tali di kepala, ga punya kaki (melayang)
function drawGhostPocong(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const body = '#f0f0f0'
  const bodyDark = '#d8d8d8'
  const rope = '#8a6d1a'
  const bob = step ? 1 : 0

  // Ekor kain melayang
  px(ctx, ox + 8, 22 - bob, 8, 3, bodyDark)
  px(ctx, ox + 10, 24 - bob, 4, 2, bodyDark)

  // Badan kain panjang (ga ada kaki)
  px(ctx, ox + 5, 10 - bob, 14, 13, OUTLINE)
  px(ctx, ox + 6, 10 - bob, 12, 13, body)

  // Tali pocong di badan
  px(ctx, ox + 6, 14 - bob, 12, 2, rope)
  px(ctx, ox + 6, 17 - bob, 12, 2, rope)

  // Kepala
  px(ctx, ox + 6, 2 - bob, 12, 9, OUTLINE)
  px(ctx, ox + 7, 3 - bob, 10, 8, body)

  // Tali di kepala (bundelan)
  px(ctx, ox + 7, 3 - bob, 10, 2, rope)

  // Mata hitam kosong
  px(ctx, ox + 9, 6 - bob, 2, 3, '#1a1a1a')
  px(ctx, ox + 14, 6 - bob, 2, 3, '#1a1a1a')
}

// Tuyul — kecil, gundul, cebol
function drawGhostTuyul(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = '#c97b4a'
  const skinDark = '#a55f33'
  const loin = '#d8d0c0'
  const legLift = step ? 1 : 0

  px(ctx, ox + 7, 22, 10, 2, 'rgba(0,0,0,0.25)')

  // Kaki cebol
  px(ctx, ox + 7, 19, 3, 4, OUTLINE)
  px(ctx, ox + 14, 19, 3, 4, OUTLINE)
  px(ctx, ox + 8, 19, 2, 3 - legLift, skinDark)
  px(ctx, ox + 15, 19, 2, 3 + legLift, skinDark)

  // Cawat
  px(ctx, ox + 6, 15, 12, 4, loin)

  // Badan kecil
  px(ctx, ox + 6, 9, 12, 7, OUTLINE)
  px(ctx, ox + 7, 9, 10, 7, skin)

  // Tangan kurus
  px(ctx, ox + 5, 10, 2, 6, skin)
  px(ctx, ox + 17, 10, 2, 6, skin)

  // Kepala gundul — agak gede dari badan
  px(ctx, ox + 5, 1, 14, 9, OUTLINE)
  px(ctx, ox + 6, 1, 12, 8, skin)
  px(ctx, ox + 6, 1, 12, 2, skinDark) // botak kilat

  // Mata nyengir
  px(ctx, ox + 8, 4, 2, 2, '#1a1a1a')
  px(ctx, ox + 14, 4, 2, 2, '#1a1a1a')

  // Senyum lebar
  px(ctx, ox + 8, 7, 8, 1, '#1a1a1a')
}

// Kunti — kuntilanak, rambut panjang, ga punya kaki, melayang
function drawGhostKunti(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = '#f5dcc8'
  const dress = '#f8f8f8'
  const hair = '#1a1a1a'
  const bob = step ? 1 : 0

  // Ekor gaun
  px(ctx, ox + 6, 22 - bob, 12, 3, dress)
  px(ctx, ox + 8, 24 - bob, 8, 2, dress)

  // Gaun panjang
  px(ctx, ox + 4, 10 - bob, 16, 13, OUTLINE)
  px(ctx, ox + 5, 10 - bob, 14, 13, dress)

  // Tangan pucat
  px(ctx, ox + 4, 9 - bob, 2, 8, skin)
  px(ctx, ox + 18, 9 - bob, 2, 8, skin)

  // Rambut panjang tergerai — nutup muka
  px(ctx, ox + 3, 0 - bob, 18, 12, OUTLINE)
  px(ctx, ox + 4, 0 - bob, 16, 12, hair)
  px(ctx, ox + 3, 3 - bob, 2, 8, hair)
  px(ctx, ox + 19, 3 - bob, 2, 8, hair)

  // Muka pucat di balik rambut
  px(ctx, ox + 7, 2 - bob, 10, 7, skin)
  px(ctx, ox + 7, 7 - bob, 10, 2, hair) // poni nutup mata

  // Mata merah menyala di balik poni
  px(ctx, ox + 9, 4 - bob, 2, 2, '#e63946')
  px(ctx, ox + 14, 4 - bob, 2, 2, '#e63946')
}

// Kuyang — kepala terbang, organ dalam, lidah panjang
function drawGhostKuyang(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = '#d8b4a0'
  const bob = step ? 1 : 0

  // Organ dalam (usus) — di bawah kepala
  px(ctx, ox + 8, 18 - bob, 2, 6, '#c0392b')
  px(ctx, ox + 14, 18 - bob, 2, 6, '#c0392b')
  px(ctx, ox + 10, 20 - bob, 4, 3, '#e74c3c')
  px(ctx, ox + 11, 23 - bob, 3, 2, '#8e44ad')

  // Leher robek
  px(ctx, ox + 7, 15 - bob, 10, 4, '#7a2e2e')

  // Kepala
  px(ctx, ox + 5, 2 - bob, 14, 14, OUTLINE)
  px(ctx, ox + 6, 2 - bob, 12, 13, skin)

  // Rambut gondrong
  px(ctx, ox + 5, 1 - bob, 14, 4, '#2a1a0a')
  px(ctx, ox + 4, 3 - bob, 2, 6, '#2a1a0a')

  // Mata kosong
  px(ctx, ox + 8, 7 - bob, 2, 2, '#1a1a1a')
  px(ctx, ox + 14, 7 - bob, 2, 2, '#1a1a1a')

  // Mulut terbuka lebar + lidah
  px(ctx, ox + 8, 11 - bob, 8, 3, '#2b0a0a')
  px(ctx, ox + 11, 12 - bob, 2, 4, '#e74c3c')
}

// Drakula — jubah hitam, kerah tinggi, kulit pucat
function drawGhostDrakula(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = '#e8dcc8'
  const cloak = '#2a1030'
  const cloakDark = '#1c0820'
  const bob = step ? 1 : 0

  // Jubah ekor
  px(ctx, ox + 6, 22 - bob, 12, 2, cloakDark)

  // Jubah badan
  px(ctx, ox + 4, 9 - bob, 16, 14, OUTLINE)
  px(ctx, ox + 5, 9 - bob, 14, 14, cloak)
  // Kerah tinggi
  px(ctx, ox + 4, 6 - bob, 4, 8, cloakDark)
  px(ctx, ox + 16, 6 - bob, 4, 8, cloakDark)

  // Dasi merah
  px(ctx, ox + 11, 10 - bob, 2, 6, '#c0392b')

  // Kepala
  px(ctx, ox + 6, 1 - bob, 12, 10, OUTLINE)
  px(ctx, ox + 7, 2 - bob, 10, 8, skin)

  // Rambut rapi ke belakang
  px(ctx, ox + 6, 1 - bob, 12, 3, '#1a1a1a')

  // Mata merah
  px(ctx, ox + 9, 5 - bob, 2, 2, '#e63946')
  px(ctx, ox + 14, 5 - bob, 2, 2, '#e63946')

  // Kumis tipis
  px(ctx, ox + 9, 8 - bob, 7, 1, '#1a1a1a')
}

// Vampir — vampir betina, rambut gelap, taring, gaun merah
function drawGhostVampir(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = '#f0dcd0'
  const dress = '#8e1a2a'
  const dressDark = '#6a1220'
  const hair = '#2a0a0a'
  const bob = step ? 1 : 0

  // Gaun ekor
  px(ctx, ox + 6, 22 - bob, 12, 3, dressDark)

  // Gaun panjang
  px(ctx, ox + 4, 11 - bob, 16, 12, OUTLINE)
  px(ctx, ox + 5, 11 - bob, 14, 12, dress)
  // Belahan gaun
  px(ctx, ox + 11, 14 - bob, 2, 8, dressDark)

  // Tangan
  px(ctx, ox + 4, 10 - bob, 2, 8, skin)
  px(ctx, ox + 18, 10 - bob, 2, 8, skin)

  // Kepala
  px(ctx, ox + 6, 1 - bob, 12, 11, OUTLINE)
  px(ctx, ox + 7, 2 - bob, 10, 9, skin)

  // Rambut gelap panjang
  px(ctx, ox + 5, 0 - bob, 14, 4, hair)
  px(ctx, ox + 4, 2 - bob, 2, 8, hair)
  px(ctx, ox + 18, 2 - bob, 2, 8, hair)

  // Mata
  px(ctx, ox + 9, 5 - bob, 2, 2, '#8b0000')
  px(ctx, ox + 14, 5 - bob, 2, 2, '#8b0000')

  // Mulut + taring
  px(ctx, ox + 9, 9 - bob, 6, 2, '#4a0a0a')
  px(ctx, ox + 10, 9 - bob, 1, 2, '#f8f8f8')
  px(ctx, ox + 13, 9 - bob, 1, 2, '#f8f8f8')
}

// Buto Ijo — 32x32, raksasa hijau, gendut, bertaring
function drawGhostButoIjo(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = '#4f9f4f'
  const skinDark = '#3a7a3a'
  const cloth = '#2f4a2f'
  const legLift = step ? 1 : 0

  px(ctx, ox + 8, 30, 16, 2, 'rgba(0,0,0,0.3)')

  // Kaki gede
  px(ctx, ox + 6, 24, 8, 8, OUTLINE)
  px(ctx, ox + 18, 24, 8, 8, OUTLINE)
  px(ctx, ox + 7, 24, 6, 8 - legLift, skinDark)
  px(ctx, ox + 19, 24, 6, 8 + legLift, skinDark)

  // Badan gendut hijau
  px(ctx, ox + 2, 14, 28, 12, OUTLINE)
  px(ctx, ox + 4, 14, 24, 12, skin)
  // Perut
  px(ctx, ox + 8, 18, 16, 8, skinDark)
  // Cawat
  px(ctx, ox + 6, 24, 20, 3, cloth)

  // Tangan besar
  px(ctx, ox + 2, 12, 4, 10, skin)
  px(ctx, ox + 26, 12, 4, 10, skin)

  // Kepala
  px(ctx, ox + 7, 2, 18, 13, OUTLINE)
  px(ctx, ox + 9, 2, 14, 11, skin)

  // Rambut ikal
  px(ctx, ox + 7, 1, 18, 3, '#1a3a1a')
  px(ctx, ox + 9, 0, 3, 2, '#1a3a1a')
  px(ctx, ox + 20, 0, 3, 2, '#1a3a1a')

  // Mata melotot
  px(ctx, ox + 11, 5, 4, 3, '#f1c40f')
  px(ctx, ox + 19, 5, 4, 3, '#f1c40f')
  px(ctx, ox + 12, 5, 2, 2, '#1a1a1a')
  px(ctx, ox + 20, 5, 2, 2, '#1a1a1a')

  // Mulut lebar + taring
  px(ctx, ox + 10, 11, 13, 4, '#2b0a0a')
  px(ctx, ox + 12, 10, 2, 2, '#f8f8f8')
  px(ctx, ox + 19, 10, 2, 2, '#f8f8f8')
  px(ctx, ox + 12, 15, 2, 2, '#f8f8f8')
  px(ctx, ox + 19, 15, 2, 2, '#f8f8f8')
}
