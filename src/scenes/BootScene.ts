import Phaser from 'phaser'
import { generateCharacterAtlases, generateVehicleTextures, generateCosmeticAtlases, generateNpcTextures, generateDodoTexture } from '../sprites'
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

    // Tile Kenney Roguelike Modern City (16x16)
    this.load.image('tile_road', 'assets/kenney_roguelike-modern-city/Tiles/tile_0016.png')
    this.load.image('tile_road_dark', 'assets/kenney_roguelike-modern-city/Tiles/tile_0008.png')
    this.load.image('tile_grass', 'assets/kenney_roguelike-modern-city/Tiles/tile_0853.png')
    this.load.image('tile_wood', 'assets/kenney_roguelike-modern-city/Tiles/tile_0000.png')
    this.load.image('tile_wood2', 'assets/kenney_roguelike-modern-city/Tiles/tile_0001.png')

    // Tile urban pack (Kenney RPG Urban — 16x16, detail Jakarta)
    // Rumah: atap merah (tile_0343) & biru (tile_0170)
    this.load.image('tile_roof_red', 'assets/kenney_rpg-urban-pack/Tiles/tile_0343.png')
    this.load.image('tile_roof_blue', 'assets/kenney_rpg-urban-pack/Tiles/tile_0170.png')
    // Pohon & semak ASLI (roguelike pack) — urban pack tile_0002/0003/0030 ternyata AIR (teal)
    this.load.image('tile_tree', 'assets/kenney_roguelike-modern-city/Tiles/tile_1003.png')
    this.load.image('tile_tree2', 'assets/kenney_roguelike-modern-city/Tiles/tile_1018.png')
    this.load.image('tile_bush', 'assets/kenney_roguelike-modern-city/Tiles/tile_0926.png')
    // Pohon kering (tema sarang zombie)
    this.load.image('tile_tree_dark', 'assets/kenney_roguelike-modern-city/Tiles/tile_1002.png')
    // Tanah/dirt
    this.load.image('tile_dirt', 'assets/kenney_rpg-urban-pack/Tiles/tile_0382.png')
    // Pagar
    this.load.image('tile_fence', 'assets/kenney_rpg-urban-pack/Tiles/tile_0001.png')

    // Gambar menu + karakter (asset user)
    this.load.image('lobby_bg', 'assets/img/lobby.png')
    this.load.image('portrait_haqi', 'assets/img/haqi.png')
    this.load.image('portrait_shaka', 'assets/img/shaka.png')
  }

  create() {
    // Generate sprite karakter procedural (fallback sampai asset custom jadi)
    generateCharacterAtlases(this)
    // Kosmetik superhero (per hero × costume)
    generateCosmeticAtlases(this)
    // NPC pedagang (kakek Jakarta)
    generateNpcTextures(this)
    generateDodoTexture(this)
    // Kendaraan decor (mobil, motor, sepeda)
    generateVehicleTextures(this)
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
