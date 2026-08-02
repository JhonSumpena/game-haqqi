import Phaser from 'phaser'
import { TILE_SIZE, DISPLAY_TILE, WEAPONS, HEROES, LOCATIONS, loadSave, saveGame } from '../config'
import { MAP_COLS, MAP_ROWS, ROAD_MASK, BUILDINGS, LABELS, SPAWN_POINT, EXIT_POINT } from '../maps/jagakarsa_layout'
import { MusicManager, CHAPTER_MUSIC } from '../audio'
import type { MusicTheme } from '../audio'
import { spawnItems } from '../items'
import { ROAD_KEYS, ROAD_DARK_KEYS } from '../road'

interface ZombieObj extends Phaser.Physics.Arcade.Sprite {
  hp: number
  maxHp: number
  speed: number
  damage: number
  isBoss?: boolean
}

interface HeroObj extends Phaser.Physics.Arcade.Sprite {
  hp: number
  maxHp: number
  damage: number
  heroId: string
  lastDir: string
  followT?: Phaser.GameObjects.Text
}

// Jenis zombie — tiap jenis beda texture, stat, dan ukuran
interface ZombieType {
  key: string
  weight: number // peluang spawn relatif
  minChapter: number // baru muncul dari bab ini
  hp: number
  speed: [number, number]
  damage: number
  scale: number
  bodySize: number
  barW: number // lebar HP bar
  color: number // warna tint dasar
}

const ZOMBIE_TYPES: ZombieType[] = [
  {
    key: 'zombie',
    weight: 5,
    minChapter: 0,
    hp: 2,
    speed: [45, 75],
    damage: 1,
    scale: DISPLAY_TILE / 24,
    bodySize: 26,
    barW: 26,
    color: 0x9ad0a5,
  },
  {
    key: 'zombie_runner',
    weight: 2,
    minChapter: 1,
    hp: 2,
    speed: [110, 150],
    damage: 1,
    scale: DISPLAY_TILE / 24,
    bodySize: 24,
    barW: 22,
    color: 0xb8d8b0,
  },
  {
    key: 'zombie_brute',
    weight: 1,
    minChapter: 3,
    hp: 5,
    speed: [30, 45],
    damage: 2,
    scale: DISPLAY_TILE / 32,
    bodySize: 34,
    barW: 40,
    color: 0x8fb08f,
  },
]

export class GameScene extends Phaser.Scene {
  private chapter = 0
  private heroes: HeroObj[] = []
  private zombies: ZombieObj[] = []
  private player!: HeroObj
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private attackKey!: Phaser.Input.Keyboard.Key
  private joystickBase!: Phaser.GameObjects.Arc
  private joystickKnob!: Phaser.GameObjects.Arc
  private joystickActive = false
  private joystickPointerId: number | null = null
  private moveVec = { x: 0, y: 0 }
  private hpTexts: Phaser.GameObjects.Graphics[] = []
  private zombieBars: Phaser.GameObjects.Graphics[] = []
  private exitPoint: { x: number; y: number } = { x: 0, y: 0 }
  private exitZone!: Phaser.GameObjects.Zone
  private weaponKey!: string
  private gameWon = false
  private items: Phaser.GameObjects.Image[] = []
  private currentMusic: MusicTheme | null = null
  private _animTimer = 0
  private onAttackBtnDown: (() => void) | null = null
  private onAttackBtnUp: (() => void) | null = null
  // Scale factor UI: internal/CSS height → joystick konsisten ~55px CSS di semua device
  private uiScale = 1
  // Minimap ala Pocket Rogues — pojok kanan atas
  private minimapW = 0
  private minimapH = 0
  private minimapX = 0
  private minimapY = 0
  private playerDot!: Phaser.GameObjects.Arc
  private zombieDots: Phaser.GameObjects.Arc[] = []
  // Lighting ala Pocket Rogues — vignette gelap pinggir + terang tengah (follow player)
  private lightGlow!: Phaser.GameObjects.Image
  // HUD panel kiri atas (ala Pocket Rogues)
  private hudHpBar!: Phaser.GameObjects.Graphics
  private hudBar = { x: 0, y: 0, w: 0, h: 0 }

  constructor() {
    super('Game')
  }

  // Font relatif layar — anti overflow di portrait sempit (HP)
  private fs(w: number, h: number) {
    return Math.round(Math.min(this.scale.width * w, this.scale.height * h))
  }

  create() {
    const save = loadSave()
    this.chapter = save?.chapter ?? this.registry.get('chapter') ?? 0
    if (this.chapter >= LOCATIONS.length) this.chapter = 0

    this.weaponKey = save?.weaponId ?? 'stick'
    this.gameWon = false

    // Cleanup heroes dari run sebelumnya
    this.heroes = []
    this.zombies = []
    this.hpTexts = []
    this.zombieBars = []

    const location = LOCATIONS[this.chapter]
    const cssH = this.scale.displaySize.height || 1
    this.uiScale = this.scale.height / cssH
    this.buildMap(location.theme)

    // Musik bab sesuai tema
    const musicTheme = CHAPTER_MUSIC[location.theme] ?? 'gang'
    this.currentMusic = musicTheme
    MusicManager.play(this, musicTheme)

    // Spawn player
    const mainHero = HEROES[0] // Haqi selalu main
    this.player = this.createHero(mainHero, this.spawnPoint.x, this.spawnPoint.y)
    this.heroes.push(this.player)

    // Party member: Nafis dari bab 3, Shaka dari bab 7
    if (this.chapter >= 3) {
      const nafis = HEROES[1]
      const n = this.createHero(nafis, this.spawnPoint.x - 50, this.spawnPoint.y)
      this.heroes.push(n)
    }
    if (this.chapter >= 7) {
      const shaka = HEROES[2]
      const s = this.createHero(shaka, this.spawnPoint.x + 50, this.spawnPoint.y)
      this.heroes.push(s)
    }

    // Exit zone (exitPoint dari data bab, fallback global)
    this.exitZone = this.add.zone(this.exitPoint.x, this.exitPoint.y, DISPLAY_TILE, DISPLAY_TILE)
    this.physics.add.existing(this.exitZone)
    const goalLabel = location.goal ?? 'PINTU KELUAR'
    this.add
      .text(this.exitPoint.x, this.exitPoint.y - 30, `${goalLabel} ➜`, {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#ffd93d',
        backgroundColor: 'rgba(0,0,0,0.6)',
        padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5)

    // Panah penunjuk exit (HUD, selalu kelihatan)
    this.exitArrow = this.add
      .text(0, 0, '➜', {
        fontFamily: 'sans-serif',
        fontSize: `${this.fs(0.12, 0.06)}px`,
        color: '#ffd93d',
        stroke: '#000000',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(99)

    // Keyboard
    this.cursors = this.input.keyboard!.createCursorKeys()
    this.attackKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)

    // Virtual joystick (mobile/tablet)
    this.createJoystick()

    // Tombol attack mobile (DOM button, muncul di touch device)
    this.setupAttackButton()

    // Lighting ala Pocket Rogues: ambient gelap + cahaya player berkedip
    this.createLighting()

    // HUD panel ala Pocket Rogues: HP + weapon info kiri atas
    this.createHudPanel()

    // Colliders
    this.physics.add.collider(this.heroes, this.wallsLayer!)
    this.physics.add.collider(this.heroes, this.vehicleColliders!)

    // Zombie spawn per bab
    this.spawnZombies(this.chapter)

    // Item healing jalanan Jakarta (5-8 per bab, random di road)
    this.items = spawnItems(this, 7 + Math.floor(Math.random() * 4), this.spawnPoint, this.exitPoint)

    // UI
    this.updateHpUI()

    // Minimap ala Pocket Rogues — pojok kanan atas (setelah map jadi)
    this.createMinimap()

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12)
    this.cameras.main.setBounds(0, 0, this.mapWidth, this.mapHeight)
    // PENTING: bounds physics world = ukuran map penuh (default cuma 960x540 → player stuck di spawn)
    this.physics.world.setBounds(0, 0, this.mapWidth, this.mapHeight)

    this.sound.play('footstep', { volume: 0.05 })
  }

  private wallsLayer!: Phaser.Physics.Arcade.StaticGroup
  private vehicleColliders!: Phaser.Physics.Arcade.StaticGroup
  private mapWidth = 0
  private mapHeight = 0
  private spawnPoint = { x: 0, y: 0 }
  private exitArrow!: Phaser.GameObjects.Text

  private buildMap(theme: string) {
    const cols = MAP_COLS
    const rows = MAP_ROWS
    this.mapWidth = cols * DISPLAY_TILE
    this.mapHeight = rows * DISPLAY_TILE

    // Tema: floor tile, building tile, roof tile, outline color, decor tiles
    const themes: Record<string, { floor: string; building: string; roof: string; outline: number; decor: string[] }> = {
      gang: { floor: 'tile_road', building: 'tile_wood', roof: 'tile_roof_red', outline: 0xffd93d, decor: ['tile_tree', 'tile_tree2', 'tile_bush'] },
      taman: { floor: 'tile_grass', building: 'tile_wood2', roof: 'tile_roof_blue', outline: 0x74c69d, decor: ['tile_tree', 'tile_tree2', 'tile_bush'] },
      rumah: { floor: 'tile_road', building: 'tile_wood', roof: 'tile_roof_red', outline: 0xffd93d, decor: ['tile_tree', 'tile_bush'] },
      jalan: { floor: 'tile_road', building: 'tile_wood2', roof: 'tile_roof_blue', outline: 0x74c69d, decor: ['tile_tree', 'tile_tree2', 'tile_bush'] },
      polisi: { floor: 'tile_road', building: 'tile_wood2', roof: 'tile_roof_blue', outline: 0x74a9ff, decor: ['tile_tree', 'tile_bush'] },
      sarang: { floor: 'tile_road_dark', building: 'tile_wood', roof: 'tile_roof_red', outline: 0xff5555, decor: ['tile_tree_dark', 'tile_tree_dark'] },
    }
    const th = themes[theme] ?? themes.gang

    // Floor dasar — tile road repeat (texture procedural aspal noise, anti kotak2)
    const roadKeys = theme === 'sarang' ? ROAD_DARK_KEYS : ROAD_KEYS
    const baseFloor = th.floor.startsWith('road') ? roadKeys[Math.floor(Math.random() * roadKeys.length)] : th.floor
    this.add.tileSprite(0, 0, this.mapWidth, this.mapHeight, baseFloor).setOrigin(0).setDepth(0)

    // Variasi floor: bercak rumput/retakan aspal di jalan (isi ruang kosong)
    const floorVariation = this.add.graphics().setDepth(0.5)
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (ROAD_MASK[ty * cols + tx] !== '1') continue
        const r = Math.random()
        if (r < 0.06) {
          floorVariation.fillStyle(0x4a7c59, 0.5)
          floorVariation.fillCircle(tx * DISPLAY_TILE + DISPLAY_TILE / 2, ty * DISPLAY_TILE + DISPLAY_TILE / 2, 5)
        } else if (r < 0.09) {
          floorVariation.fillStyle(0x3a3a3a, 0.4)
          floorVariation.fillRect(tx * DISPLAY_TILE + 6, ty * DISPLAY_TILE + 10, 12, 2)
        }
      }
    }

    // Jalan raya vs gang: jalan raya (run ≥2 tile) dapat marka + trotoar + zebra cross,
    // gang (1 tile) polos gelap biar kelihatan beda
    const roadRun = (tx: number, ty: number) => {
      // panjang run horizontal & vertikal lewat tile ini
      let h = 1
      for (let x = tx - 1; x >= 0 && ROAD_MASK[ty * cols + x] === '1'; x--) h++
      for (let x = tx + 1; x < cols && ROAD_MASK[ty * cols + x] === '1'; x++) h++
      let v = 1
      for (let y = ty - 1; y >= 0 && ROAD_MASK[y * cols + tx] === '1'; y--) v++
      for (let y = ty + 1; y < rows && ROAD_MASK[y * cols + tx] === '1'; y++) v++
      return { h, v }
    }
    const roadMarks = this.add.graphics().setDepth(0.6)
    const sidewalkG = this.add.graphics().setDepth(0.55)
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (ROAD_MASK[ty * cols + tx] !== '1') continue
        const { h, v } = roadRun(tx, ty)
        const mainRoad = h >= 2 || v >= 2
        if (!mainRoad) continue // gang 1-tile: polos
        const up = ty > 0 && ROAD_MASK[(ty - 1) * cols + tx] === '1'
        const down = ty < rows - 1 && ROAD_MASK[(ty + 1) * cols + tx] === '1'
        const left = tx > 0 && ROAD_MASK[ty * cols + tx - 1] === '1'
        const right = tx < cols - 1 && ROAD_MASK[ty * cols + tx + 1] === '1'
        const x = tx * DISPLAY_TILE
        const y = ty * DISPLAY_TILE
        // Zebra cross di persimpangan (4 arah)
        if (up && down && left && right) {
          roadMarks.fillStyle(0xffffff, 0.25)
          roadMarks.fillRect(x + 8, y + 8, 12, 5)
          roadMarks.fillRect(x + 8, y + 22, 12, 5)
          roadMarks.fillRect(x + 28, y + 8, 12, 5)
          roadMarks.fillRect(x + 28, y + 22, 12, 5)
          continue
        }
        // Trotoar: garis tepi road yang next ke non-road
        if (!up && ty > 0) {
          sidewalkG.fillStyle(0x999999, 0.4)
          sidewalkG.fillRect(x, y, DISPLAY_TILE, 4)
        }
        if (!down && ty < rows - 1) {
          sidewalkG.fillStyle(0x999999, 0.4)
          sidewalkG.fillRect(x, y + DISPLAY_TILE - 4, DISPLAY_TILE, 4)
        }
        if (!left && tx > 0) {
          sidewalkG.fillStyle(0x999999, 0.4)
          sidewalkG.fillRect(x, y, 4, DISPLAY_TILE)
        }
        if (!right && tx < cols - 1) {
          sidewalkG.fillStyle(0x999999, 0.4)
          sidewalkG.fillRect(x + DISPLAY_TILE - 4, y, 4, DISPLAY_TILE)
        }
        // Marka putus-putus — cuma jalan raya
        if (up && down && !left && !right && Math.random() < 0.55) {
          // jalan vertikal → marka horizontal
          roadMarks.fillStyle(0xfff2c0, 0.3)
          roadMarks.fillRect(x + 6, y + 22, 36, 4)
        } else if (left && right && !up && !down && Math.random() < 0.55) {
          // jalan horizontal → marka vertikal
          roadMarks.fillStyle(0xfff2c0, 0.3)
          roadMarks.fillRect(x + 22, y + 6, 4, 36)
        }
      }
    }

    this.wallsLayer = this.physics.add.staticGroup()

    // Building rects dari OSM — render via helper (tipe bangunan deterministic)
    BUILDINGS.forEach((b) => {
      const px = b.x * DISPLAY_TILE
      const py = b.y * DISPLAY_TILE
      const pw = b.w * DISPLAY_TILE
      const ph = b.h * DISPLAY_TILE
      // Tipe bangunan deterministic dari posisi (hash) — warung/sekolah/masjid/toko/rumah
      const bh = ((b.x * 73856093) ^ (b.y * 19349663)) >>> 0
      const hR = (bh % 100) / 100
      const hR2 = ((bh >> 8) % 100) / 100
      let type: 'rumah' | 'warung' | 'sekolah' | 'masjid' | 'toko' = 'rumah'
      if (b.w >= 6 && b.h >= 4) type = 'sekolah'
      else if (b.w <= 2 && b.h <= 2) type = 'warung'
      else if (hR < 0.08 && this.nearRoadTile(b.x, b.y)) type = 'masjid'
      else if (hR2 < 0.1 && b.w >= 3) type = 'toko'
      const roofPalettes: Record<string, number[]> = {
        rumah: [0x8c2f2f, 0x2f5d8c, 0x8c6d2f, 0x5d3a8c],
        warung: [0x7a7a7a, 0x6d6d6d],
        sekolah: [0x4a4a52, 0x3d3d45],
        masjid: [0x2f7a4d, 0x276b42],
        toko: [0x2f5d8c, 0x3a6d9c],
      }
      const roofCol = roofPalettes[type][Math.floor(hR * roofPalettes[type].length)]
      const roofTile = type === 'sekolah' ? 'tile_roof_blue' : type === 'masjid' ? 'tile_roof_red' : th.roof

      // Bayangan bawah (kesan 3D, nempel jalan)
      this.add.rectangle(px + 6, py + 8, pw, ph, 0x000000, 0.25).setOrigin(0).setDepth(0.8)
      // Dinding samping gelap (side-wall depth — bukan flat rectangle)
      this.add.rectangle(px, py + 4, pw, ph - 4, 0x000000, 0.35).setOrigin(0).setDepth(0.9)
      // Atap genteng (roof tile)
      this.add.tileSprite(px, py, pw, ph * 0.7, roofTile).setOrigin(0).setDepth(1)
      // Warna atap kustom — tiap bangunan beda warna (bukan flat semua)
      this.add.rectangle(px + 4, py + 4, pw - 8, ph * 0.7 - 8, roofCol, 0.35).setOrigin(0).setDepth(1.05)
      // Trim atap terang (pinggiran roof, kesan 3D lebih kuat)
      this.add.rectangle(px, py + ph * 0.7 - 3, pw, 3, 0xffffff, 0.08).setOrigin(0).setDepth(1.1)
      // Outline bangunan
      this.add
        .rectangle(px, py, pw, ph, 0x000000, 0)
        .setOrigin(0)
        .setStrokeStyle(3, th.outline, 0.9)
        .setDepth(2)

      // Detail per tipe bangunan
      const roofY = py + ph * 0.3
      if (type === 'warung') {
        // Tenda kanopi strip warna-warni di depan warung
        const stripeCols = [0xff6b6b, 0xffd93d, 0x74c69d, 0x74a9ff]
        const nStripe = Math.max(2, Math.floor(pw / 24))
        for (let s = 0; s < nStripe; s++) {
          this.add
            .rectangle(px + 8 + (s * (pw - 16)) / nStripe, py + ph * 0.7 + 6, (pw - 16) / nStripe - 2, 8, stripeCols[s % stripeCols.length], 0.9)
            .setOrigin(0)
            .setDepth(1.4)
        }
        // Papan nama warung
        this.add.rectangle(px + pw / 2, py + ph * 0.82, Math.min(46, pw - 10), 10, 0x2a2c30, 1).setDepth(1.4)
        this.add
          .text(px + pw / 2, py + ph * 0.82, 'WARUNG', { fontFamily: 'sans-serif', fontSize: '8px', color: '#ffffff' })
          .setOrigin(0.5)
          .setDepth(1.5)
      } else if (type === 'sekolah') {
        // Bendera di halaman
        this.add.rectangle(px + 10, py + ph * 0.72, 2, 16, 0xcccccc, 1).setDepth(1.4)
        this.add.rectangle(px + 11, py + ph * 0.72, 10, 6, 0xffffff, 1).setDepth(1.4)
        this.add.rectangle(px + 11, py + ph * 0.72 + 3, 10, 3, 0xff5555, 1).setDepth(1.4)
        // Plang sekolah
        this.add.rectangle(px + pw / 2, py + ph * 0.85, Math.min(80, pw - 14), 12, 0x1a5d8c, 1).setDepth(1.4)
        this.add
          .text(px + pw / 2, py + ph * 0.85, 'SEKOLAH', { fontFamily: 'sans-serif', fontSize: '9px', color: '#ffffff' })
          .setOrigin(0.5)
          .setDepth(1.5)
      } else if (type === 'masjid') {
        // Kubah — lingkaran di atap + menara
        const domeW = Math.min(40, pw * 0.6)
        const dome = this.add.graphics().setDepth(1.4)
        dome.fillStyle(0x2f7a4d, 1)
        dome.fillCircle(px + pw / 2, py + ph * 0.3, domeW / 2)
        dome.fillStyle(0x276b42, 1)
        dome.fillRect(px + pw / 2 - domeW / 2, py + ph * 0.3, domeW, domeW / 3)
        this.add.rectangle(px + 4, py + ph * 0.5, 5, 22, 0x4a7a5d, 1).setDepth(1.4)
        this.add.text(px + pw / 2 + 4, py + ph * 0.3 - 12, '☪', { fontSize: '14px', color: '#ffd93d' }).setOrigin(0.5).setDepth(1.5)
      } else if (type === 'toko') {
        // Papan neon berkedip + pintu kaca
        this.add.rectangle(px + pw / 2, py + ph * 0.72, Math.min(50, pw - 12), 10, 0x111122, 1).setDepth(1.4)
        const neon = this.add
          .text(px + pw / 2, py + ph * 0.72, 'TOKO', { fontFamily: 'sans-serif', fontSize: '9px', color: '#ff6bd6' })
          .setOrigin(0.5)
          .setDepth(1.5)
        this.tweens.add({ targets: neon, alpha: 0.4, duration: 800, yoyo: true, repeat: -1 })
        this.add.rectangle(px + pw / 2, py + ph * 0.85, 16, ph * 0.12, 0x9adcff, 0.5).setDepth(1.4)
      } else {
        // Rumah — detail rooftop: cerobong / AC / antena (kesan hidup, ga kaku)
        const detailR = hR2
        if (detailR < 0.5 && pw > 80) {
          // AC unit di atap
          this.add.rectangle(px + pw * 0.25, roofY + 6, 14, 10, 0x9aa0a8, 1).setDepth(1.2)
          this.add.rectangle(px + pw * 0.25 + 3, roofY + 8, 5, 3, 0x2a2c30, 1).setDepth(1.3)
        } else if (detailR < 0.75 && pw > 60) {
          // Cerobong kecil
          this.add.rectangle(px + pw * 0.6, roofY + 2, 8, 12, 0x6b4a2a, 1).setDepth(1.2)
          this.add.rectangle(px + pw * 0.6 - 2, roofY + 2, 3, 5, 0x4a3020, 1).setDepth(1.3)
        }
      }

      // Jendela berpendar (tema malam — lampu rumah nyala) di dinding samping
      const winColor = type === 'toko' ? 0x74a9ff : type === 'sekolah' ? 0xfff2c0 : Math.random() < 0.7 ? 0xffd93d : 0x74c69d
      const winGlow = this.add.graphics().setDepth(1.5)
      const cols = Math.max(1, Math.floor(pw / 55))
      const rowsWin = Math.max(1, Math.floor((ph * 0.3) / 40))
      for (let wx = 0; wx < cols; wx++) {
        for (let wy = 0; wy < rowsWin; wy++) {
          if (Math.random() < 0.35) continue // sebagian gelap
          const wxPos = px + 12 + wx * (pw - 24) / Math.max(1, cols)
          const wyPos = py + ph * 0.75 + wy * 22
          // Glow lembut
          winGlow.fillStyle(winColor, 0.25)
          winGlow.fillRect(wxPos - 3, wyPos - 3, 18, 14)
          // Frame jendela
          winGlow.fillStyle(winColor, 0.9)
          winGlow.fillRect(wxPos, wyPos, 12, 8)
          // Cross frame
          winGlow.fillStyle(0x1a1a2e, 0.7)
          winGlow.fillRect(wxPos + 5, wyPos, 2, 8)
          winGlow.fillRect(wxPos, wyPos + 3, 12, 2)
        }
      }

      const coll = this.add.rectangle(px, py, pw, ph, 0x000000, 0).setOrigin(0)
      this.wallsLayer.add(coll)
    })

    // Decor: pohon & semak di tile non-road & non-building — isi ruang kosong
    const decorLayer = this.add.container().setDepth(3)
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (ROAD_MASK[ty * cols + tx] === '1') continue
        const insideBuilding = BUILDINGS.some((b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h)
        if (insideBuilding) continue

        const r = Math.random()
        if (r < 0.18) {
          const tile = th.decor[Math.floor(Math.random() * th.decor.length)]
          const img = this.add
            .image(tx * DISPLAY_TILE + DISPLAY_TILE / 2, ty * DISPLAY_TILE + DISPLAY_TILE / 2, tile)
            .setScale(DISPLAY_TILE / TILE_SIZE)
          decorLayer.add(img)
        }
      }
    }

    // Label nama jalan asli (Jalan SMP 258, Gang Cempaka, dll)
    LABELS.forEach((l) => {
      this.add
        .text(l.x * DISPLAY_TILE + DISPLAY_TILE / 2, l.y * DISPLAY_TILE + DISPLAY_TILE / 2, l.text, {
          fontFamily: 'sans-serif',
          fontSize: '11px',
          color: '#ffffff',
          stroke: '#000000',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(4)
        .setAlpha(0.9)
    })

    // Spawn & exit dari OSM: rumah Haqi di Gang Garuda, exit ke arah Jalan SMP 258
    // Spawn/exit per bab — override global biar alur map cocok story
    const loc = LOCATIONS[this.chapter]
    const sp = loc.spawn ?? SPAWN_POINT
    // Exit: fixed kalo bab punya (bab 0 → Rumah Haqi), selainnya random per bab
    // biar ga selalu pojok kanan atas — pilih tile road di tepi map yang reachable
    let ex = loc.exit ?? EXIT_POINT
    if (!loc.exit) ex = this.pickRandomExit(sp)
    this.spawnPoint = { x: sp.x * DISPLAY_TILE, y: sp.y * DISPLAY_TILE }
    this.exitPoint = { x: ex.x * DISPLAY_TILE, y: ex.y * DISPLAY_TILE }

    // Kendaraan decor: mobil/motor/sepeda parkir di tile non-road dekat jalan
    const vehicleKeys = ['vehicle_car_red', 'vehicle_car_blue', 'vehicle_car_yellow', 'vehicle_motor', 'vehicle_bike']
    const vehicleSizes: Record<string, { w: number; h: number }> = {
      vehicle_car_red: { w: 28, h: 16 },
      vehicle_car_blue: { w: 28, h: 16 },
      vehicle_car_yellow: { w: 28, h: 16 },
      vehicle_motor: { w: 14, h: 16 },
      vehicle_bike: { w: 16, h: 14 },
    }
    const nearRoad = (tx: number, ty: number) => {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = tx + dx
          const ny = ty + dy
          if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && ROAD_MASK[ny * cols + nx] === '1') return true
        }
      }
      return false
    }
    const farFromSpawnExit = (tx: number, ty: number) => {
      const d1 = Math.abs(tx - sp.x) + Math.abs(ty - sp.y)
      const d2 = Math.abs(tx - ex.x) + Math.abs(ty - ex.y)
      return d1 > 5 && d2 > 5
    }
    const vehicleLayer = this.add.container().setDepth(3.5)
    this.vehicleColliders = this.physics.add.staticGroup()
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (ROAD_MASK[ty * cols + tx] === '1') continue
        const insideBuilding = BUILDINGS.some((b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h)
        if (insideBuilding) continue
        if (!nearRoad(tx, ty)) continue
        if (!farFromSpawnExit(tx, ty)) continue
        // Acak: ~3% tile pinggir jalan ada kendaraan (dulu 8% — bikin macet)
        if (Math.random() > 0.03) continue
        const key = vehicleKeys[Math.floor(Math.random() * vehicleKeys.length)]
        const size = vehicleSizes[key]
        // Orientasi: sejajar arah jalan — cek neighbor road vertikal/horizontal
        const up = ty > 0 && ROAD_MASK[(ty - 1) * cols + tx] === '1'
        const down = ty < rows - 1 && ROAD_MASK[(ty + 1) * cols + tx] === '1'
        const left = tx > 0 && ROAD_MASK[ty * cols + tx - 1] === '1'
        const right = tx < cols - 1 && ROAD_MASK[ty * cols + tx + 1] === '1'
        const verticalRoad = up || down
        const horizontalRoad = left || right
        // Jangan spawn di tile yang semua arahnya road (persimpangan/gorong-gorong) — bikin stuck
        if (up && down && left && right) continue
        // Jalan vertikal → kendaraan rotasi 90° (sejajar), horizontal → 0°
        const rot = verticalRoad && !horizontalRoad ? Math.PI / 2 : 0
        // Mobil parkir agak offset dari tengah tile biar ga nutupin jalan penuh
        const offX = verticalRoad ? 0 : horizontalRoad ? (Math.random() < 0.5 ? -8 : 8) : 0
        const offY = verticalRoad ? (Math.random() < 0.5 ? -8 : 8) : 0
        const img = this.add
          .image(tx * DISPLAY_TILE + DISPLAY_TILE / 2 + offX, ty * DISPLAY_TILE + DISPLAY_TILE / 2 + offY, key)
          .setOrigin(0.5)
          .setRotation(rot)
        img.setScale((DISPLAY_TILE / size.h) * 0.9)
        vehicleLayer.add(img)

        // Collider kendaraan — body lebih kecil dari sprite (1.3x, dulu 2.2x) biar ga blokir gang
        const bodyW = rot === 0 ? size.w : size.h
        const bodyH = rot === 0 ? size.h : size.w
        const coll = this.add
          .rectangle(img.x, img.y, bodyW * 1.3, bodyH * 1.3, 0x000000, 0)
          .setOrigin(0.5)
        this.vehicleColliders.add(coll)
      }
    }

    // POI marker lokasi cerita asli (rumah Gg Garuda, sekolah SMP 258, polsek Bulak Ringin)
    const pois = [
      { x: 19, y: 34, icon: '🏠', label: 'Rumah Haqi', color: '#ffd93d' },
      { x: 31, y: 32, icon: '🏫', label: 'SMP 258', color: '#74c69d' },
      { x: 35, y: 42, icon: '🚔', label: 'Polsek Bulak Ringin', color: '#74a9ff' },
    ]
    pois.forEach((p) => {
      const px = p.x * DISPLAY_TILE + DISPLAY_TILE / 2
      const py = p.y * DISPLAY_TILE + DISPLAY_TILE / 2
      this.add.text(px, py - 4, p.icon, { fontSize: '26px' }).setOrigin(0.5).setDepth(4.5)
      this.add
        .text(px, py + 20, p.label, {
          fontFamily: 'sans-serif',
          fontSize: `${this.fs(0.032, 0.017)}px`,
          color: p.color,
          stroke: '#000000',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(4.5)
    })
  }

  // Cek tile jalan (road mask dari OSM)
  private isRoadTile(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return false
    return ROAD_MASK[ty * MAP_COLS + tx] === '1'
  }

  // Cek tile punya tetangga road (dipakai buat kategorisasi bangunan)
  private nearRoadTile(tx: number, ty: number): boolean {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (this.isRoadTile(tx + dx, ty + dy)) return true
      }
    }
    return false
  }

  // Exit random per bab: pilih tile road di tepi map yang reachable dari spawn (BFS),
  // jauh dari spawn biar ga langsung ketemu pintu keluar
  private pickRandomExit(spawnTile: { x: number; y: number }) {
    const cols = MAP_COLS
    const rows = MAP_ROWS
    const road = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows && ROAD_MASK[y * cols + x] === '1'
    // BFS dari spawn — cari semua tile road reachable
    const dist = new Map<number, number>()
    const q: number[] = [spawnTile.y * cols + spawnTile.x]
    dist.set(q[0], 0)
    while (q.length) {
      const cur = q.shift()!
      const cx = cur % cols
      const cy = Math.floor(cur / cols)
      const nb = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ]
      for (const [nx, ny] of nb) {
        if (!road(nx, ny)) continue
        const nid = ny * cols + nx
        if (dist.has(nid)) continue
        dist.set(nid, (dist.get(cur) ?? 0) + 1)
        q.push(nid)
      }
    }
    // Kandidat: road di tepi map (3 tile terluar), jarak manhattan > 15 dari spawn
    const candidates: { x: number; y: number; d: number }[] = []
    for (const [id, d] of dist) {
      const x = id % cols
      const y = Math.floor(id / cols)
      if (x < 3 || y < 3 || x > cols - 4 || y > rows - 4) {
        if (d > 15) candidates.push({ x, y, d })
      }
    }
    if (!candidates.length) return { x: EXIT_POINT.x, y: EXIT_POINT.y }
    candidates.sort((a, b) => b.d - a.d)
    // Acak dari 4 kandidat terjauh — tiap bab beda, tapi selalu jauh & reachable
    const top = candidates.slice(0, Math.min(candidates.length, 4))
    const pick = top[Math.floor(Math.random() * top.length)]
    return { x: pick.x, y: pick.y }
  }

  private createHero(heroDef: (typeof HEROES)[number], x: number, y: number) {
    const spr = this.physics.add.sprite(x, y, `hero_${heroDef.id}`) as HeroObj
    spr.setScale(DISPLAY_TILE / 24)
    spr.setCollideWorldBounds(true)
    spr.setDepth(10)
    // Body lebih kecil dari sprite (48px) → bisa lewat koridor jalan 1-tile (48px)
    ;(spr.body as Phaser.Physics.Arcade.Body).setSize(30, 30)
    spr.heroId = heroDef.id
    spr.maxHp = heroDef.hp
    spr.hp = heroDef.hp
    spr.damage = heroDef.damage
    spr.lastDir = 'down'
    spr.setFrame(0) // idle frame down

    // Name label
    const nameText = this.add
      .text(x, y - DISPLAY_TILE, heroDef.name, {
        fontFamily: 'sans-serif',
        fontSize: `${this.fs(0.036, 0.018)}px`,
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(60) // di atas dark layer (50)
    spr.followT = nameText

    // HP bar
    const hpBar = this.add.graphics().setDepth(12)
    this.hpTexts.push(hpBar)
    spr.setData('hpBar', hpBar)
    spr.setData('maxHp', heroDef.hp)

    return spr
  }

  // Lighting ala Pocket Rogues: vignette gelap pinggir layar, terang di player (radial gradient)
  private createLighting() {
    // Texture radial gradient sekali (guard HMR / restart scene)
    if (!this.textures.exists('light_vignette')) {
      const size = 1024
      const canvas = this.textures.createCanvas('light_vignette', size, size)
      if (canvas) {
        const ctx = canvas.getContext()
        const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
        g.addColorStop(0, 'rgba(10,10,26,0)')
        g.addColorStop(0.5, 'rgba(10,10,26,0)')
        g.addColorStop(1, 'rgba(10,10,26,0.8)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, size, size)
        canvas.refresh()
      }
    }
    // Image ikut player (scrollFactor 0) → area player selalu terang, pinggir layar gelap
    this.lightGlow = this.add.image(0, 0, 'light_vignette').setScrollFactor(0).setDepth(50)
  }

  // HUD panel kiri atas ala Pocket Rogues: HP bar + weapon icon + nama + bab
  private createHudPanel() {
    const s = this.uiScale
    const x = 10 * s
    const y = 10 * s
    const panelW = 178 * s
    const panelH = 62 * s

    // Panel gelap rounded + border tipis
    const panel = this.add.graphics().setScrollFactor(0).setDepth(95)
    panel.fillStyle(0x0f0f1a, 0.82)
    panel.fillRoundedRect(x, y, panelW, panelH, 10)
    panel.lineStyle(1.5, 0xffffff, 0.28)
    panel.strokeRoundedRect(x, y, panelW, panelH, 10)

    // HP bar track
    this.hudBar = { x: x + 12 * s, y: y + 12 * s, w: panelW - 24 * s, h: 10 * s }
    panel.fillStyle(0x000000, 0.65)
    panel.fillRoundedRect(this.hudBar.x, this.hudBar.y, this.hudBar.w, this.hudBar.h, 5)

    // Fill HP (digambar ulang tiap frame)
    this.hudHpBar = this.add.graphics().setScrollFactor(0).setDepth(96)

    // Slot weapon icon
    const iconX = this.hudBar.x
    const iconY = this.hudBar.y + this.hudBar.h + 8 * s
    const iconS = 24 * s
    panel.fillStyle(0x1a1a2e, 1)
    panel.fillRoundedRect(iconX, iconY, iconS, iconS, 6)
    panel.lineStyle(1.5, 0xffffff, 0.2)
    panel.strokeRoundedRect(iconX, iconY, iconS, iconS, 6)

    // Emoji senjata + nama + bab
    const emojis: Record<string, string> = { stick: '🪵', police: '🔫', bat: '🏏' }
    const weapon = WEAPONS[this.weaponKey]
    this.add
      .text(iconX + iconS / 2, iconY + iconS / 2, emojis[this.weaponKey] ?? '🗡️', {
        fontSize: `${16 * s}px`,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(96)

    this.add
      .text(iconX + iconS + 8 * s, iconY + 1 * s, weapon.name, {
        fontFamily: 'sans-serif',
        fontSize: `${13 * s}px`,
        color: '#e8e8f0',
        fontStyle: 'bold',
      })
      .setScrollFactor(0)
      .setDepth(96)

    this.add
      .text(iconX + iconS + 8 * s, iconY + 14 * s, `Bab ${this.chapter + 1}`, {
        fontFamily: 'sans-serif',
        fontSize: `${11 * s}px`,
        color: '#9a9ab0',
      })
      .setScrollFactor(0)
      .setDepth(96)

    this.updateHudHp()
  }

  // Gambar ulang HP bar utama (warna berubah: hijau → kuning → merah)
  private updateHudHp() {
    const pct = Phaser.Math.Clamp(this.player.hp / this.player.maxHp, 0, 1)
    this.hudHpBar.clear()
    const { x, y, w, h } = this.hudBar
    const color = pct > 0.5 ? 0x2ecc71 : pct > 0.25 ? 0xf1c40f : 0xe74c3c
    if (pct > 0) {
      this.hudHpBar.fillStyle(color, 1)
      this.hudHpBar.fillRoundedRect(x, y, w * pct, h, 5)
      // Highlight atas — kesan glossy
      this.hudHpBar.fillStyle(0xffffff, 0.25)
      this.hudHpBar.fillRoundedRect(x, y, w * pct, h * 0.35, 5)
    }
  }

  private createJoystick() {
    const s = this.uiScale
    // Posisi home (kiri-bawah) — dipakai pas joystick ga aktif
    const homeX = this.scale.width * 0.18
    const homeY = this.scale.height - 110 * s
    this.joystickBase = this.add.circle(homeX, homeY, 55 * s, 0x0f0f1a, 0.55).setScrollFactor(0).setDepth(100)
    this.joystickBase.setStrokeStyle(2.5, 0xffffff, 0.5)
    this.joystickKnob = this.add.circle(homeX, homeY, 24 * s, 0xffd93d, 0.85).setScrollFactor(0).setDepth(101)
    this.joystickKnob.setStrokeStyle(2, 0x0f0f1a, 0.6)
    this.joystickBase.setAlpha(0.7)
    this.joystickKnob.setAlpha(0.7)

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      // Floating joystick: area kiri 50% layar (portrait sempit) → joystick pindah ke titik sentuh
      if (pointer.x < this.scale.width * 0.5) {
        this.joystickActive = true
        this.joystickPointerId = pointer.id
        this.joystickBase.setPosition(pointer.x, pointer.y).setAlpha(1)
        this.joystickKnob.setPosition(pointer.x, pointer.y).setAlpha(1)
      }
    })

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.joystickActive || pointer.id !== this.joystickPointerId) return
      const dx = pointer.x - this.joystickBase.x
      const dy = pointer.y - this.joystickBase.y
      const len = Math.sqrt(dx * dx + dy * dy)
      const max = 50 * s
      const clamped = Math.min(len, max)
      const nx = len > 0 ? (dx / len) * clamped : 0
      const ny = len > 0 ? (dy / len) * clamped : 0
      this.joystickKnob.setPosition(this.joystickBase.x + nx, this.joystickBase.y + ny)
      this.moveVec.x = nx / max
      this.moveVec.y = ny / max
    })

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joystickPointerId) return
      this.joystickActive = false
      this.joystickPointerId = null
      this.moveVec.x = 0
      this.moveVec.y = 0
      // Reset ke home (kiri-bawah), redup lagi
      this.joystickBase.setPosition(homeX, homeY).setAlpha(0.5)
      this.joystickKnob.setPosition(homeX, homeY).setAlpha(0.5)
    })
  }

  private setupAttackButton() {
    const btn = document.getElementById('attack-btn')
    if (!btn) return
    const onDown = () => {
      btn.classList.add('pressed')
      this.attack()
    }
    const onUp = () => btn.classList.remove('pressed')
    this.onAttackBtnDown = onDown
    this.onAttackBtnUp = onUp
    btn.addEventListener('pointerdown', onDown)
    btn.addEventListener('pointerup', onUp)
  }

  private spawnZombies(chapter: number) {
    const count = 4 + chapter * 2 // bab 0: 4, bab 7: 18
    const bossAt = 7

    // Filter jenis yang uda kebuka di bab ini
    const available = ZOMBIE_TYPES.filter((t) => chapter >= t.minChapter)
    const totalW = available.reduce((sum, t) => sum + t.weight, 0)

    const spawnOne = (): ZombieObj => {
      // Spawn di koridor jalan aja (biar nggak di dalam bangunan)
      let tx = 0
      let ty = 0
      let tries = 0
      do {
        tx = Phaser.Math.Between(1, MAP_COLS - 2)
        ty = Phaser.Math.Between(1, MAP_ROWS - 2)
        tries++
      } while (!this.isRoadTile(tx, ty) && tries < 50)
      const x = tx * DISPLAY_TILE + DISPLAY_TILE / 2
      const y = ty * DISPLAY_TILE + DISPLAY_TILE / 2

      // Pilih jenis pakai weight
      let roll = Math.random() * totalW
      let type = available[0]
      for (const t of available) {
        roll -= t.weight
        if (roll <= 0) {
          type = t
          break
        }
      }

      const z = this.physics.add.sprite(x, y, type.key) as ZombieObj
      z.setScale(type.scale)
      z.setCollideWorldBounds(true)
      // Body kecil → zombie ga ngeblok koridor, player bisa lewat
      ;(z.body as Phaser.Physics.Arcade.Body).setSize(type.bodySize, type.bodySize)
      // HP naik per bab — ga sekali pukul mati
      const hpBonus = type.key === 'zombie_brute' ? chapter : Math.floor(chapter / 2)
      z.hp = type.hp + hpBonus
      z.maxHp = z.hp
      z.speed = Phaser.Math.Between(type.speed[0], type.speed[1])
      z.damage = type.damage
      z.setDepth(5)
      z.setTint(type.color)
      z.setFrame(Math.floor(Math.random() * 4)) // variasi walk pose

      // HP bar darah di atas kepala — kecil, warna sesuai sisa HP
      const bar = this.add.graphics().setDepth(55)
      z.setData('zBar', bar)
      this.zombieBars.push(bar)
      return z
    }

    for (let i = 0; i < count; i++) {
      this.zombies.push(spawnOne())
    }

    if (chapter === bossAt) {
      const z = this.physics.add.sprite(this.exitPoint.x, this.exitPoint.y - DISPLAY_TILE, 'zombie_boss') as ZombieObj
      z.setScale(DISPLAY_TILE / 24)
      z.setCollideWorldBounds(true)
      ;(z.body as Phaser.Physics.Arcade.Body).setSize(56, 56)
      z.hp = 15
      z.maxHp = 15
      z.speed = 60
      z.damage = 2
      z.isBoss = true
      z.setDepth(6)
      this.zombies.push(z)

      // Boss HP bar
      const bar = this.add.graphics().setScrollFactor(0).setDepth(99)
      z.setData('bossBar', bar)
    }

    this.physics.add.collider(this.zombies, this.wallsLayer!)
  }

  private updateHpUI() {
    // Hapus HP bar lama
    this.hpTexts.forEach((g) => g.destroy())
    this.hpTexts = []

    this.heroes.forEach((h) => {
      const bar = this.add.graphics().setDepth(60) // di atas dark layer (50)
      this.hpTexts.push(bar)
      h.setData('hpBar', bar)
    })
  }

  private attack() {
    const weapon = WEAPONS[this.weaponKey]
    // Arah serangan: lastDir
    const dirVec = { x: 0, y: 0 }
    switch (this.player.lastDir) {
      case 'up': dirVec.y = -1; break
      case 'down': dirVec.y = 1; break
      case 'left': dirVec.x = -1; break
      case 'right': dirVec.x = 1; break
    }

    const attackX = this.player.x + dirVec.x * weapon.range * 0.6
    const attackY = this.player.y + dirVec.y * weapon.range * 0.6

    // Efek serangan visual — arc slash berarah (ala ARPG)
    const slashAngles: Record<string, [number, number]> = {
      right: [-0.9, 0.9],
      left: [Math.PI - 0.9, Math.PI + 0.9],
      down: [0.6, 2.5],
      up: [-2.5, -0.6],
    }
    const [a0, a1] = slashAngles[this.player.lastDir] ?? [0, 1.8]
    const slash = this.add
      .graphics()
      .setDepth(8)
    const draw = (alpha: number) => {
      slash.clear()
      slash.fillStyle(weapon.color, alpha)
      slash.slice(attackX, attackY, weapon.range * 0.55, a0, a1, false)
      slash.fillPath()
      slash.lineStyle(2, 0xffffff, alpha * 0.8)
      slash.slice(attackX, attackY, weapon.range * 0.55, a0, a1, false)
      slash.strokePath()
    }
    draw(0.7)
    this.tweens.add({
      targets: slash,
      alpha: 0,
      scale: 0.7,
      duration: 200,
      onUpdate: () => draw(slash.alpha),
      onComplete: () => slash.destroy(),
    })

    // Damage ke zombie di area
    this.zombies.forEach((z) => {
      const d = Phaser.Math.Distance.Between(attackX, attackY, z.x, z.y)
      if (d < weapon.range) {
        z.hp -= weapon.damage
        // Phaser 4: setTintFill() deprecated → setTint + TintModes.FILL
        z.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)
        this.time.delayedCall(80, () => z.clearTint())
        this.cameras.main.shake(60, 0.003)
        if (z.hp <= 0) {
          // Hapus HP bar zombie
          const zbar = z.getData('zBar') as Phaser.GameObjects.Graphics | undefined
          if (zbar) {
            zbar.destroy()
            this.zombieBars = this.zombieBars.filter((b) => b !== zbar)
          }
          // Death puff — lingkaran kecil pecah
          const px = z.x
          const py = z.y
          for (let i = 0; i < 6; i++) {
            const puff = this.add.circle(px, py, 4, 0x9ad0a5, 0.8).setDepth(6)
            this.tweens.add({
              targets: puff,
              x: px + Phaser.Math.Between(-22, 22),
              y: py + Phaser.Math.Between(-22, 22),
              alpha: 0,
              scale: 2.2,
              duration: 350,
              onComplete: () => puff.destroy(),
            })
          }
          z.destroy()
          this.zombies = this.zombies.filter((zz) => zz !== z)
          this.sound.play('hit', { volume: 0.5 })
          // drop? kadang-kadang
        }
      }
    })

    this.sound.play('hit', { volume: 0.4 })
  }

  private updateHeroes() {
    const speed = 170
    const dx = this.moveVec.x * speed
    const dy = this.moveVec.y * speed

    // Keyboard override
    let kx = 0
    let ky = 0
    if (this.cursors.left.isDown) kx = -1
    if (this.cursors.right.isDown) kx = 1
    if (this.cursors.up.isDown) ky = -1
    if (this.cursors.down.isDown) ky = 1
    if (kx !== 0 || ky !== 0) {
      this.player.setVelocity(kx * speed, ky * speed)
    } else {
      this.player.setVelocity(dx, dy)
    }

    // Arah sprite + walk cycle (2 frame per arah)
    const moving = Math.abs(this.player.body!.velocity.x) > 20 || Math.abs(this.player.body!.velocity.y) > 20
    if (moving) {
      if (Math.abs(this.player.body!.velocity.x) > Math.abs(this.player.body!.velocity.y)) {
        this.player.lastDir = this.player.body!.velocity.x > 0 ? 'right' : 'left'
      } else {
        this.player.lastDir = this.player.body!.velocity.y > 0 ? 'down' : 'up'
      }
    }
    // Frame walk: 4 frame per arah + idle. Layout tiap arah 5 frame [idle][w0][w1][w2][w3]
    // down=0, up=5, left=10, right=15. Ganti frame tiap 120ms (smooth cycle)
    const frameBase: Record<string, number> = { down: 0, up: 5, left: 10, right: 15 }
    this._animTimer = (this._animTimer ?? 0) + this.game.loop.delta
    const base = frameBase[this.player.lastDir] ?? 0
    if (moving) {
      const cycle = Math.floor(this._animTimer / 120) % 4
      this.player.setFrame(base + 1 + cycle)
    } else {
      // Idle bob: frame 0 idle, kadang ganti ke walk frame 0 (nafas dikit)
      const bob = this._animTimer % 1400 < 120 ? 1 : 0
      this.player.setFrame(base + bob)
    }

    // Party follow
    this.heroes.slice(1).forEach((h, i) => {
      const leader = this.heroes[i]
      const d = Phaser.Math.Distance.Between(h.x, h.y, leader.x, leader.y)
      if (d > 60) {
        const angle = Phaser.Math.Angle.Between(h.x, h.y, leader.x, leader.y)
        const vx = Math.cos(angle) * 140
        const vy = Math.sin(angle) * 140
        h.setVelocity(vx, vy)
      } else {
        h.setVelocity(0, 0)
      }
    })

    // Update label & HP bar posisi
    this.heroes.forEach((h) => {
      h.followT?.setPosition(h.x, h.y - DISPLAY_TILE)
      const bar = h.getData('hpBar') as Phaser.GameObjects.Graphics
      if (bar) {
        bar.clear()
        const w = 30
        const hgt = 4
        const pct = Math.max(0, h.hp / h.maxHp)
        bar.fillStyle(0x000000, 0.6)
        bar.fillRect(h.x - w / 2, h.y - DISPLAY_TILE - 12, w, hgt)
        bar.fillStyle(pct > 0.5 ? 0x2ecc71 : pct > 0.25 ? 0xf1c40f : 0xe74c3c, 1)
        bar.fillRect(h.x - w / 2, h.y - DISPLAY_TILE - 12, w * pct, hgt)
      }
    })

    // Boss bar
    this.zombies.forEach((z) => {
      const bossBar = z.getData('bossBar') as Phaser.GameObjects.Graphics
      if (bossBar) {
        bossBar.clear()
        const w = 200
        const hgt = 14
        const pct = Math.max(0, z.hp / 15)
        bossBar.fillStyle(0x000000, 0.7)
        bossBar.fillRect(this.scale.width / 2 - w / 2, 20, w, hgt)
        bossBar.fillStyle(0xe74c3c, 1)
        bossBar.fillRect(this.scale.width / 2 - w / 2, 20, w * pct, hgt)
        bossBar.lineStyle(2, 0xffffff, 0.8)
        bossBar.strokeRect(this.scale.width / 2 - w / 2, 20, w, hgt)
      }
    })

    // Zombie AI — chase player terdekat + HP bar tiap zombie
    let anyZombieNear = false
    this.zombies.forEach((z) => {
      // HP bar darah di atas kepala
      const zbar = z.getData('zBar') as Phaser.GameObjects.Graphics | undefined
      if (zbar) {
        zbar.clear()
        const w = z.isBoss ? 60 : (z.getData('barW') as number) ?? 26
        const hgt = 4
        const pct = Math.max(0, z.hp / z.maxHp)
        const bx = z.x - w / 2
        const by = z.y - DISPLAY_TILE - 14
        zbar.fillStyle(0x000000, 0.6)
        zbar.fillRect(bx, by, w, hgt)
        zbar.fillStyle(pct > 0.5 ? 0x2ecc71 : pct > 0.25 ? 0xf1c40f : 0xe74c3c, 1)
        zbar.fillRect(bx, by, w * pct, hgt)
        zbar.lineStyle(1, 0xffffff, 0.4)
        zbar.strokeRect(bx, by, w, hgt)
      }
      if (z.isBoss) {
        // boss chase player
        const d = Phaser.Math.Distance.Between(z.x, z.y, this.player.x, this.player.y)
        if (d < 400) {
          const angle = Phaser.Math.Angle.Between(z.x, z.y, this.player.x, this.player.y)
          z.setVelocity(Math.cos(angle) * z.speed, Math.sin(angle) * z.speed)
        } else {
          z.setVelocity(0, 0)
        }
        if (d < 450) anyZombieNear = true
      } else {
        // zombie gerak acak, kadang chase
        const nearest = this.heroes.reduce((a, b) =>
          Phaser.Math.Distance.Between(z.x, z.y, a.x, a.y) < Phaser.Math.Distance.Between(z.x, z.y, b.x, b.y) ? a : b
        )
        const d = Phaser.Math.Distance.Between(z.x, z.y, nearest.x, nearest.y)
        if (d < 220) {
          const angle = Phaser.Math.Angle.Between(z.x, z.y, nearest.x, nearest.y)
          z.setVelocity(Math.cos(angle) * z.speed, Math.sin(angle) * z.speed)
        } else {
          z.setVelocity(0, 0)
        }
        if (d < 250) anyZombieNear = true
      }
    })

    // Zombie walk cycle — 4 frame smooth (ganti tiap 160ms, lambat kayak zombie)
    const zCycle = Math.floor(this._animTimer / 160) % 4
    this.zombies.forEach((z) => {
      if (z.isBoss) return
      z.setFrame(zCycle)
    })

    // Musik: zombie dekat → track zombie/boss, aman → track bab
    const chapterTheme = CHAPTER_MUSIC[LOCATIONS[this.chapter].theme] ?? 'gang'
    if (anyZombieNear) {
      const combatTheme: MusicTheme = this.zombies.some((z) => z.isBoss) ? 'boss' : 'zombie'
      if (this.currentMusic !== combatTheme) {
        this.currentMusic = combatTheme
        MusicManager.play(this, combatTheme)
      }
    } else if (this.currentMusic !== chapterTheme) {
      this.currentMusic = chapterTheme
      MusicManager.play(this, chapterTheme)
    }

    // Item pickup: overlap dengan hero → heal +1 semua party
    this.items = this.items.filter((item) => {
      if (!item.active) return false
      for (const h of this.heroes) {
        const d = Phaser.Math.Distance.Between(item.x, item.y, h.x, h.y)
        if (d < DISPLAY_TILE * 0.7) {
          const name = item.getData('itemType') as string
          const healAmt = (item.getData('heal') as number) ?? 1
          this.heroes.forEach((hh) => {
            hh.hp = Math.min(hh.maxHp, hh.hp + healAmt)
          })
          this.sound.play('pickup', { volume: 0.7 })
          // Sparkle pickup — bintang kecil kuning
          for (let i = 0; i < 5; i++) {
            const sp = this.add.circle(item.x, item.y, 2.5, 0xffd93d, 1).setDepth(20)
            this.tweens.add({
              targets: sp,
              x: item.x + Phaser.Math.Between(-18, 18),
              y: item.y + Phaser.Math.Between(-30, -6),
              alpha: 0,
              scale: 0.4,
              duration: 400,
              onComplete: () => sp.destroy(),
            })
          }
          // Floating text
          const ft = this.add
            .text(item.x, item.y - 20, `+${healAmt} HP! ${name}`, {
              fontFamily: 'sans-serif',
              fontSize: `${this.fs(0.04, 0.02)}px`,
              color: '#7CFC00',
              stroke: '#000000',
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(20)
          this.tweens.add({
            targets: ft,
            y: ft.y - 30,
            alpha: 0,
            duration: 900,
            onComplete: () => ft.destroy(),
          })
          item.destroy()
          this.updateHpUI()
          return false
        }
      }
      return true
    })

    // Overlap: zombie hit hero
    this.zombies.forEach((z) => {
      this.heroes.forEach((h) => {
        const d = Phaser.Math.Distance.Between(z.x, z.y, h.x, h.y)
        if (d < DISPLAY_TILE * 0.8) {
          if (!h.getData('invuln')) {
            h.hp -= z.damage
            h.setData('invuln', true)
            h.setAlpha(0.5)
            this.time.delayedCall(800, () => {
              h.setData('invuln', false)
              h.setAlpha(1)
            })
            this.cameras.main.shake(100, 0.006)
            this.sound.play('hit', { volume: 0.6 })
            if (h.hp <= 0) {
              h.hp = 0
            }
          }
        }
      })
    })

    // Player mati?
    if (this.player.hp <= 0) {
      this.scene.start('GameOver')
      return
    }

    // Check exit
    const ex = this.exitZone
    const exitBody = ex.body as Phaser.Physics.Arcade.Body | undefined
    if (exitBody && Phaser.Geom.Intersects.RectangleToRectangle(this.player.getBounds(), ex.getBounds())) {
      if (!this.gameWon) {
        this.gameWon = true
        this.sound.play('door', { volume: 0.6 })
        const nextChapter = this.chapter + 1
        if (nextChapter >= LOCATIONS.length) {
          // Semua bab selesai!
          saveGame({ chapter: 0, weaponId: this.weaponKey, hp: this.player.hp, unlockedHeroes: ['haqi', 'nafis', 'shaka'] })
          this.scene.start('Win')
        } else {
          // Upgrade senjata permanen di bab 5 (kantor polisi)
          let newWeapon = this.weaponKey
          if (nextChapter === 5) newWeapon = 'police'
          if (nextChapter === 7) newWeapon = 'bat'
          saveGame({
            chapter: nextChapter,
            weaponId: newWeapon,
            hp: this.player.hp,
            unlockedHeroes: HEROES.filter((h) => h.unlockedChapter <= nextChapter).map((h) => h.id),
          })
          this.registry.set('chapter', nextChapter)
          this.scene.start('Story')
        }
      }
    }
  }

  // Minimap ala Pocket Rogues — panel pojok kanan atas: jalan terang, bangunan gelap, player kuning, zombie merah, exit hijau
  private createMinimap() {
    const { width } = this.scale
    // Reset dots dari run sebelumnya — scene restart bikin dot lama destroyed
    this.zombieDots.forEach((d) => d.destroy())
    this.zombieDots = []
    const pxPerTile = 2.1 // 1 tile map = 2.1px minimap
    this.minimapW = MAP_COLS * pxPerTile
    this.minimapH = MAP_ROWS * pxPerTile
    this.minimapX = width - this.minimapW - 10
    this.minimapY = 10

    // Panel gelap rounded (ala Pocket Rogues) + label MAP — transparan biar ga nutup jalan
    const panel = this.add.graphics().setScrollFactor(0).setDepth(98)
    panel.fillStyle(0x0f0f1a, 0.45)
    panel.fillRoundedRect(this.minimapX - 6, this.minimapY - 6, this.minimapW + 12, this.minimapH + 20, 6)
    panel.lineStyle(1.5, 0xffffff, 0.25)
    panel.strokeRoundedRect(this.minimapX - 6, this.minimapY - 6, this.minimapW + 12, this.minimapH + 20, 6)
    this.add
      .text(this.minimapX - 2, this.minimapY - 14, 'PETA', {
        fontFamily: 'sans-serif',
        fontSize: `${9 * this.uiScale}px`,
        color: '#9a9ab0',
        fontStyle: 'bold',
      })
      .setScrollFactor(0)
      .setDepth(99)

    // Jalan (ROAD_MASK='1') terang, sisanya gelap
    const mm = this.add.graphics().setScrollFactor(0).setDepth(98.5)
    mm.fillStyle(0x1a1a2e, 0.85)
    mm.fillRect(this.minimapX, this.minimapY, this.minimapW, this.minimapH)
    mm.fillStyle(0x3a3d45, 1)
    for (let ty = 0; ty < MAP_ROWS; ty++) {
      for (let tx = 0; tx < MAP_COLS; tx++) {
        if (ROAD_MASK[ty * MAP_COLS + tx] === '1') {
          mm.fillRect(this.minimapX + tx * pxPerTile, this.minimapY + ty * pxPerTile, pxPerTile + 0.5, pxPerTile + 0.5)
        }
      }
    }
    // Bangunan — siluet gelap
    mm.fillStyle(0x262638, 1)
    BUILDINGS.forEach((b) => {
      mm.fillRect(this.minimapX + b.x * pxPerTile, this.minimapY + b.y * pxPerTile, b.w * pxPerTile, b.h * pxPerTile)
    })

    // Exit — titik hijau berkedip
    const ex = this.add.circle(0, 0, 3, 0x2ecc71).setScrollFactor(0).setDepth(99)
    this.tweens.add({ targets: ex, alpha: 0.35, duration: 600, yoyo: true, repeat: -1 })
    ex.setPosition(this.minimapX + this.exitPoint.x * pxPerTile, this.minimapY + this.exitPoint.y * pxPerTile)

    // Player — titik kuning tegas
    this.playerDot = this.add.circle(0, 0, 3.5, 0xffd93d, 1).setScrollFactor(0).setDepth(99)
    this.playerDot.setStrokeStyle(1, 0x000000, 0.6)
  }

  private updateMinimap() {
    if (!this.playerDot) return
    const pxPerTile = this.minimapW / MAP_COLS
    // Player dot
    this.playerDot.setPosition(
      this.minimapX + (this.player.x / DISPLAY_TILE) * pxPerTile,
      this.minimapY + (this.player.y / DISPLAY_TILE) * pxPerTile
    )
    // Zombie dots — sinkron jumlah (zombie mati/spawn)
    while (this.zombieDots.length < this.zombies.length) {
      const dot = this.add.circle(0, 0, 2, 0xe74c3c).setScrollFactor(0).setDepth(98.8)
      this.zombieDots.push(dot)
    }
    while (this.zombieDots.length > this.zombies.length) {
      this.zombieDots.pop()!.destroy()
    }
    this.zombies.forEach((z, i) => {
      const dot = this.zombieDots[i]
      dot.setPosition(
        this.minimapX + (z.x / DISPLAY_TILE) * pxPerTile,
        this.minimapY + (z.y / DISPLAY_TILE) * pxPerTile
      )
      dot.setRadius(z.isBoss ? 4 : 2)
      dot.setFillStyle(z.isBoss ? 0xff4444 : 0xe74c3c)
    })
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.attackKey)) {
      this.attack()
    }
    this.updateHeroes()

    // HUD HP bar sinkron tiap frame
    this.updateHudHp()

    // Lighting: vignette ikut player + flicker halus (feel lampu jalan / api unggun)
    this.lightGlow.setPosition(
      this.player.x - this.cameras.main.scrollX,
      this.player.y - this.cameras.main.scrollY
    )
    const flicker = 0.92 + Math.sin(this.time.now / 90) * 0.03 + Math.random() * 0.03
    this.lightGlow.setAlpha(Phaser.Math.Clamp(flicker, 0.78, 1))

    // Item bob naik-turun (biar keliatan hidup)
    this.items.forEach((item, i) => {
      if (!item.active) return
      item.y = item.getData('baseY') + Math.sin(this.time.now / 300 + i) * 4
    })

    // Panah penunjuk exit: di tepi layar kalau exit di luar, di atas exit kalau kelihatan
    const cam = this.cameras.main
    const exRelX = this.exitPoint.x - cam.scrollX
    const exRelY = this.exitPoint.y - cam.scrollY
    const margin = 70
    const ax = Phaser.Math.Clamp(exRelX, margin, this.scale.width - margin)
    const ay = Phaser.Math.Clamp(exRelY, margin, this.scale.height - margin)
    this.exitArrow.setPosition(ax, ay)
    this.exitArrow.setRotation(Phaser.Math.Angle.Between(ax, ay, exRelX, exRelY))
    this.exitArrow.setAlpha(0.65 + 0.35 * Math.sin(this.time.now / 300))

    // Minimap update tiap frame
    this.updateMinimap()
  }

  shutdown() {
    MusicManager.stop(this)
    // Bersihin event listener tombol attack (biar ga dobel pas scene restart)
    const btn = document.getElementById('attack-btn')
    if (btn && this.onAttackBtnDown && this.onAttackBtnUp) {
      btn.removeEventListener('pointerdown', this.onAttackBtnDown)
      btn.removeEventListener('pointerup', this.onAttackBtnUp)
    }
  }
}
