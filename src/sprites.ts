import Phaser from 'phaser'

// Atlas karakter pixel-art custom (tanpa asset eksternal).
// Frame 24x24, 2 frame per arah (walk cycle) + idle (pakai frame 0 tiap arah).
// Haqi: kacamata bulat, rambut ikal, baju biru — sesuai cerita.
export function generateCharacterAtlases(scene: Phaser.Scene) {
  // Guard: kalau texture uda ada (HMR reload), skip biar ga dobel
  if (scene.textures.exists('hero_haqi')) return
  const frameSize = 24
  const dirs = ['down', 'up', 'left', 'right'] as const

  const heroes: Record<string, { skin: string; hair: string; shirt: string; pants: string; glasses: boolean }> = {
    haqi: { skin: '#f0c49b', hair: '#2c2c2c', shirt: '#2f6fb2', pants: '#3a3f4a', glasses: true },
    nafis: { skin: '#e8b78a', hair: '#6b4a2b', shirt: '#2e9e5b', pants: '#3a3f4a', glasses: false },
    shaka: { skin: '#f0c49b', hair: '#1c1c1c', shirt: '#d97a2e', pants: '#3a3f4a', glasses: false },
  }

  for (const [key, c] of Object.entries(heroes)) {
    const canvas = scene.textures.createCanvas(`hero_${key}`, frameSize * 8, frameSize)
    if (!canvas) continue
    const ctx = canvas.getContext()
    ctx.imageSmoothingEnabled = false

    dirs.forEach((dir, di) => {
      for (let f = 0; f < 2; f++) {
        const x = (di * 2 + f) * frameSize
        drawHero(ctx, x, c, dir, f === 1)
      }
    })

    canvas.refresh()
    scene.textures.addSpriteSheet(`hero_${key}`, canvas, {
      frameWidth: frameSize,
      frameHeight: frameSize,
    })
  }

  // Zombie — 24x24, 2 frame walk, lengan ke depan
  const zCanvas = scene.textures.createCanvas('zombie', frameSize * 2, frameSize)
  if (zCanvas) {
    const ctx = zCanvas.getContext()
    ctx.imageSmoothingEnabled = false
    drawZombie(ctx, 0, false)
    drawZombie(ctx, frameSize, true)
    zCanvas.refresh()
    scene.textures.addSpriteSheet('zombie', zCanvas, {
      frameWidth: frameSize,
      frameHeight: frameSize,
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

// Kendaraan decor pixel-art (mobil, motor, sepeda) — diparkir di pinggir jalan
export function generateVehicleTextures(scene: Phaser.Scene) {
  // Guard: kalau texture uda ada (HMR reload), skip biar ga dobel
  if (scene.textures.exists('vehicle_car_red')) return
  const drawWheel = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    px(ctx, x, y, 4, 4, OUTLINE)
    px(ctx, x + 1, y + 1, 2, 2, '#555555')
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

    // Badan bawah
    px(ctx, 1, 8, 26, 6, OUTLINE)
    px(ctx, 2, 8, 24, 5, c.body)
    // Bagasi & kap mesin (lebih gelap)
    px(ctx, 2, 8, 6, 5, c.dark)
    px(ctx, 20, 8, 6, 5, c.dark)
    // Kabin / atap
    px(ctx, 7, 3, 14, 6, OUTLINE)
    px(ctx, 8, 3, 12, 5, c.roof)
    // Kaca depan & belakang
    px(ctx, 8, 4, 3, 3, '#aed6f1')
    px(ctx, 17, 4, 3, 3, '#aed6f1')
    // Lampu depan/belakang
    px(ctx, 1, 10, 1, 2, '#f9e79f')
    px(ctx, 26, 10, 1, 2, '#e74c3c')
    // Roda
    drawWheel(ctx, 4, 12)
    drawWheel(ctx, 20, 12)

    cv.refresh()
    scene.textures.addSpriteSheet(c.id, cv, { frameWidth: 28, frameHeight: 16 })
  }

  // Motor — 14x16 (samping)
  const mv = scene.textures.createCanvas('vehicle_motor', 14, 16)
  if (mv) {
    const ctx = mv.getContext()
    ctx.imageSmoothingEnabled = false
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
    // Lampu depan
    px(ctx, 11, 7, 2, 1, '#f9e79f')
    // Spion
    px(ctx, 3, 2, 1, 2, '#4a4a4a')
    mv.refresh()
    scene.textures.addSpriteSheet('vehicle_motor', mv, { frameWidth: 14, frameHeight: 16 })
  }

  // Sepeda — 16x14 (samping)
  const bv = scene.textures.createCanvas('vehicle_bike', 16, 14)
  if (bv) {
    const ctx = bv.getContext()
    ctx.imageSmoothingEnabled = false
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
    bv.refresh()
    scene.textures.addSpriteSheet('vehicle_bike', bv, { frameWidth: 16, frameHeight: 14 })
  }
}

// ---- Detail pixel-art ----

type HeroPalette = { skin: string; hair: string; shirt: string; pants: string; glasses: boolean }

const OUTLINE = '#1a1a1a'

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

function drawHero(ctx: CanvasRenderingContext2D, ox: number, c: HeroPalette, dir: string, step: boolean) {
  const s = c.skin
  const h = c.hair
  const shirt = c.shirt
  const legLift = step ? 1 : 0

  // Bayangan tipis di bawah kaki
  px(ctx, ox + 6, 22, 12, 2, 'rgba(0,0,0,0.25)')

  // Kaki (belakang)
  px(ctx, ox + 6, 17, 4, 6, OUTLINE)
  px(ctx, ox + 14, 17, 4, 6, OUTLINE)
  px(ctx, ox + 7, 17, 2, 5 - legLift, '#4a4f5c')
  px(ctx, ox + 15, 17, 2, 5 + legLift, '#4a4f5c')

  // Badan (baju)
  px(ctx, ox + 4, 10, 16, 8, OUTLINE)
  px(ctx, ox + 6, 10, 12, 8, shirt)
  // Kancing / detail baju
  px(ctx, ox + 11, 13, 2, 3, 'rgba(255,255,255,0.25)')

  // Tangan
  if (dir === 'left' || dir === 'right') {
    px(ctx, ox + 3, 11, 2, 5, s)
    px(ctx, ox + 19, 11, 2, 5, s)
  } else {
    px(ctx, ox + 4, 11, 2, 5, s)
    px(ctx, ox + 18, 11, 2, 5, s)
  }

  // Leher
  px(ctx, ox + 10, 9, 4, 2, s)

  // Kepala
  px(ctx, ox + 6, 2, 12, 8, OUTLINE)
  px(ctx, ox + 8, 2, 8, 7, s)

  // Rambut (ikal, menutup dahi)
  px(ctx, ox + 6, 1, 12, 3, h)
  px(ctx, ox + 6, 2, 2, 2, h)
  px(ctx, ox + 16, 2, 2, 2, h)
  px(ctx, ox + 8, 1, 2, 1, h)
  px(ctx, ox + 14, 1, 2, 1, h)

  // Mata + kacamata
  const eyeY = 5
  if (c.glasses) {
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
  px(ctx, ox + 10, 8, 4, 1, '#b98a6a')
}

function drawZombie(ctx: CanvasRenderingContext2D, ox: number, step: boolean) {
  const skin = '#8fbf8f'
  const skinDark = '#6da06d'
  const cloth = '#4a5d4a'
  const legLift = step ? 1 : 0

  px(ctx, ox + 6, 22, 12, 2, 'rgba(0,0,0,0.25)')

  // Kaki
  px(ctx, ox + 6, 17, 4, 6, OUTLINE)
  px(ctx, ox + 14, 17, 4, 6, OUTLINE)
  px(ctx, ox + 7, 17, 2, 5 - legLift, skinDark)
  px(ctx, ox + 15, 17, 2, 5 + legLift, skinDark)

  // Badan compang-camping
  px(ctx, ox + 4, 10, 16, 8, OUTLINE)
  px(ctx, ox + 6, 10, 12, 8, cloth)
  px(ctx, ox + 8, 12, 3, 2, skinDark) // sobekan
  px(ctx, ox + 14, 14, 3, 2, skinDark)

  // Tangan terangkat ke depan
  px(ctx, ox + 5, 9, 2, 6, skin)
  px(ctx, ox + 17, 9, 2, 6, skin)

  // Kepala miring
  px(ctx, ox + 6, 2, 12, 8, OUTLINE)
  px(ctx, ox + 8, 2, 8, 7, skin)

  // Rambut kusut
  px(ctx, ox + 6, 1, 12, 3, '#2f4a2f')
  px(ctx, ox + 9, 0, 2, 1, '#2f4a2f')
  px(ctx, ox + 13, 0, 2, 1, '#2f4a2f')

  // Mata merah menyala
  px(ctx, ox + 9, 5, 2, 2, '#e63946')
  px(ctx, ox + 14, 5, 2, 2, '#e63946')
  px(ctx, ox + 10, 5, 1, 1, '#ffb3b3')

  // Luka di kepala
  px(ctx, ox + 7, 6, 1, 2, '#7a2e2e')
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
