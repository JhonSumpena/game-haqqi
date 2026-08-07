import Phaser from 'phaser'
import { generateVehicleTexturesHD } from '../art/vehicles'
import { generateTerrainTextures } from '../art/terrain'
import { generateEnemyAtlases } from '../art/enemies'
import { generateNpcTexturesHD } from '../art/npc'
import { generateBaseHeroAtlases, generateHeroPortrait, drawArmorIconTorso, ARMOR_IDS } from '../art/hero_hd'
import { generateWeaponTextures, generateWeaponIcons, generateArmorIcons } from '../art/weapons'
import { generateItemTextures, generateCoinTexture } from '../items'
import { generateIcons, iconKey, ICON } from '../art/icons'
import { generateProjectileTextures } from '../art/projectiles'
import { generateRoadTextures } from '../road'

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

    // Musik TIDAK di-preload di sini. MusicManager.play() ngunduh track-nya
    // pas theme-nya dipakai. Dulu 7 track (~10 MB) diunduh semua sebelum menu
    // muncul — itu penyebab utama loading lama di HP.

    // Tile Kenney 16x16 (aspal/rumput/atap/pohon) udah ga di-load lagi —
    // semuanya digantikan texture procedural 48x48 di art/terrain.ts & road.ts.
    // Yang lama cuma 16px di-stretch 3x, jadi buram di sebelah sprite 48px.

    // Background cerita di-load di StoryScene — cuma bab yang lagi dibuka,
    // bukan kedelapan-delapannya sekaligus.

    // Gambar menu + karakter (asset user)
    // lobby_bg dipakai langsung di menu → tetap di sini.
    // Portrait Haqi/Shaka (~2 MB) cuma muncul di picker adventure → di-load
    // MenuScene pas picker-nya dibuka.
    this.load.image('lobby_bg', 'assets/img/lobby.png')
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
    // Ikon UI pixel — pengganti emoji di seluruh menu & panel
    generateIcons(this)
    // Peluru musuh ranged — beda rupa per jenis musuh
    generateProjectileTextures(this)

    // Loading screen singkat
    const { width, height } = this.scale
    const fs = Math.round(Math.min(width * 0.1, height * 0.05))
    const t = this.add
      .text(width / 2, height / 2, 'Memuat...', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs}px`,
        color: '#ffd93d',
      })
      .setOrigin(0.5)
    this.add
      .image(t.x + t.width / 2 + fs * 0.7, height / 2, iconKey('ghost'))
      .setScale(fs / ICON)
      .setOrigin(0.5)

    this.time.delayedCall(500, () => {
      this.scene.start('Menu')
    })
  }
}
