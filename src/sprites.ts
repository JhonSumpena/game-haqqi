import Phaser from 'phaser'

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

const OUTLINE = '#1a1a1a'

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}
