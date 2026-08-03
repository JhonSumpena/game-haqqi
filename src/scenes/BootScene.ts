import Phaser from 'phaser'
import { generateVehicleTexturesHD } from '../art/vehicles'
import { generateTerrainTextures } from '../art/terrain'
import { generateEnemyAtlases } from '../art/enemies'
import { generateNpcTexturesHD } from '../art/npc'
import { generateBaseHeroAtlases, generateHeroPortrait, drawArmorIconTorso, ARMOR_IDS } from '../art/hero_hd'
import { generateWeaponTextures, generateWeaponIcons, generateArmorIcons } from '../art/weapons'
import { generateItemTextures, generateCoinTexture } from '../items'
import { generateRoadTextures } from '../road'
import { MUSIC_FILES } from '../audio'

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot')
  }

  preload() {
    // Audio Kenney RPG (semua CC0)
    this.load.audio('hit', 'assets/kenney_rpg-audio/Audio/metalClick.ogg')
    this.load.audio('pickup', 'assets/kenney_rpg-audio/Audio/bookPlace2.ogg')
    this.load.audio('door', 'assets/kenney_rpg-audio/Audio/doorClose_2.ogg')
    this.load.audio('footstep', 'assets/kenney_rpg-audio/Audio/footstep08.ogg')
    this.load.audio('coin', 'assets/kenney_rpg-audio/Audio/handleCoins.ogg')
    this.load.audio('levelup', 'assets/kenney_rpg-audio/Audio/metalClick.ogg')
    this.load.audio('error', 'assets/kenney_rpg-audio/Audio/doorClose_1.ogg')

    // Musik CC0 dari OpenGameArt
    for (const cfg of Object.values(MUSIC_FILES)) {
      this.load.audio(cfg.key, cfg.file)
    }

    // Tile Kenney 16x16 (aspal/rumput/atap/pohon) udah ga di-load lagi —
    // semuanya digantikan texture procedural 48x48 di art/terrain.ts & road.ts.
    // Yang lama cuma 16px di-stretch 3x, jadi buram di sebelah sprite 48px.

    // Background cutscene per bab (opsional). Kalau file-nya belum ada,
    // load-nya gagal diam-diam dan StoryScene otomatis pakai versi procedural.
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      // Cuma background cerita yang boleh absen — sisanya tetap dilaporkan
      if (!file.key.startsWith('story_bab')) console.warn('Aset gagal dimuat:', file.key)
    })
    for (let i = 1; i <= 8; i++) {
      this.load.image(`story_bab${i}`, `assets/story/bab${i}.png`)
    }

    // Gambar menu + karakter (asset user)
    this.load.image('lobby_bg', 'assets/img/lobby.png')
    this.load.image('portrait_haqi', 'assets/img/haqi.png')
    this.load.image('portrait_shaka', 'assets/img/shaka.png')
  }

  create() {
    // Hero HD 48x48 — atlas dasar (tanpa kosmetik/armor). Kombinasi lain
    // di-generate lazy di GameScene pas dipakai, biar ga makan VRAM.
    generateBaseHeroAtlases(this)
    // Senjata: sprite yang nempel di tangan + ikon buat toko
    generateWeaponTextures(this)
    generateWeaponIcons(this)
    // Ikon armor per tier — biar bedanya kelihatan di panel toko
    generateArmorIcons(this, drawArmorIconTorso, ARMOR_IDS)
    // Portrait Nafis (belum ada fotonya — digambar procedural, gaya sama)
    generateHeroPortrait(this, 'nafis')
    // Musuh, hantu & boss HD 48x48 (boss 96x96)
    generateEnemyAtlases(this)
    // NPC HD: Bang Ape (toko) & Mang DODO (ganti job)
    generateNpcTexturesHD(this)
    // Kendaraan HD (mobil, angkot, bajaj, motor, sepeda)
    generateVehicleTexturesHD(this)
    // Terrain & material bangunan HD (rumput, tanah, paving, genteng, seng, beton, pohon)
    generateTerrainTextures(this)
    // Sprite item healing (procedural — gerobak cimol, es teler, dll)
    generateItemTextures(this)
    // Koin emas
    generateCoinTexture(this)
    // Road texture procedural (aspal noise, retak — anti kotak2)
    generateRoadTextures(this)

    // Loading screen singkat
    const { width, height } = this.scale
    this.add
      .text(width / 2, height / 2, 'Memuat... 🧟', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(Math.min(width * 0.1, height * 0.05))}px`,
        color: '#ffd93d',
      })
      .setOrigin(0.5)

    this.time.delayedCall(500, () => {
      this.scene.start('Menu')
    })
  }
}
