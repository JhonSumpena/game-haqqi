import Phaser from 'phaser'
import { TILE_SIZE, DISPLAY_TILE, WEAPONS, HEROES, LOCATIONS, loadSave, saveGame } from '../config'
import { MAP_COLS, MAP_ROWS, ROAD_MASK, BUILDINGS, LABELS, SPAWN_POINT, EXIT_POINT } from '../maps/jagakarsa_layout'
import { MusicManager, CHAPTER_MUSIC } from '../audio'
import type { MusicTheme } from '../audio'
import { spawnItems } from '../items'

interface ZombieObj extends Phaser.Physics.Arcade.Sprite {
  hp: number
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

  constructor() {
    super('Game')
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
        fontSize: '42px',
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

    // Colliders
    this.physics.add.collider(this.heroes, this.wallsLayer!)

    // Zombie spawn per bab
    this.spawnZombies(this.chapter)

    // Item healing jalanan Jakarta (5-8 per bab, random di road)
    this.items = spawnItems(this, 5 + Math.floor(Math.random() * 4), this.spawnPoint, this.exitPoint)

    // UI
    this.updateHpUI()

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12)
    this.cameras.main.setBounds(0, 0, this.mapWidth, this.mapHeight)
    // PENTING: bounds physics world = ukuran map penuh (default cuma 960x540 → player stuck di spawn)
    this.physics.world.setBounds(0, 0, this.mapWidth, this.mapHeight)

    this.sound.play('footstep', { volume: 0.05 })
  }

  private wallsLayer!: Phaser.Physics.Arcade.StaticGroup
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

    // Floor dasar — tile road repeat
    this.add.tileSprite(0, 0, this.mapWidth, this.mapHeight, th.floor).setOrigin(0).setDepth(0)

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

    // Marka jalan putus-putus di tengah road (efek jalanan asli)
    const roadMarks = this.add.graphics().setDepth(0.6)
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (ROAD_MASK[ty * cols + tx] !== '1') continue
        const up = ty > 0 && ROAD_MASK[(ty - 1) * cols + tx] === '1'
        const down = ty < rows - 1 && ROAD_MASK[(ty + 1) * cols + tx] === '1'
        const left = tx > 0 && ROAD_MASK[ty * cols + tx - 1] === '1'
        const right = tx < cols - 1 && ROAD_MASK[ty * cols + tx + 1] === '1'
        if (up && down && !left && !right && Math.random() < 0.55) {
          // jalan vertikal → marka horizontal
          roadMarks.fillStyle(0xfff2c0, 0.3)
          roadMarks.fillRect(tx * DISPLAY_TILE + 6, ty * DISPLAY_TILE + 22, 36, 4)
        } else if (left && right && !up && !down && Math.random() < 0.55) {
          // jalan horizontal → marka vertikal
          roadMarks.fillStyle(0xfff2c0, 0.3)
          roadMarks.fillRect(tx * DISPLAY_TILE + 22, ty * DISPLAY_TILE + 6, 4, 36)
        }
      }
    }

    this.wallsLayer = this.physics.add.staticGroup()

    // Building rects dari OSM — visual detail: shadow + side + roof + outline + collider
    BUILDINGS.forEach((b) => {
      const px = b.x * DISPLAY_TILE
      const py = b.y * DISPLAY_TILE
      const pw = b.w * DISPLAY_TILE
      const ph = b.h * DISPLAY_TILE

      // Bayangan bawah (kesan 3D, nempel jalan)
      this.add.rectangle(px + 6, py + 8, pw, ph, 0x000000, 0.25).setOrigin(0).setDepth(0.8)
      // Dinding samping gelap
      this.add.rectangle(px, py + 4, pw, ph - 4, 0x000000, 0.35).setOrigin(0).setDepth(0.9)
      // Atap genteng (roof tile)
      this.add.tileSprite(px, py, pw, ph * 0.7, th.roof).setOrigin(0).setDepth(1)
      // Outline bangunan
      this.add
        .rectangle(px, py, pw, ph, 0x000000, 0)
        .setOrigin(0)
        .setStrokeStyle(3, th.outline, 0.9)
        .setDepth(2)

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
    const ex = loc.exit ?? EXIT_POINT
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
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (ROAD_MASK[ty * cols + tx] === '1') continue
        const insideBuilding = BUILDINGS.some((b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h)
        if (insideBuilding) continue
        if (!nearRoad(tx, ty)) continue
        if (!farFromSpawnExit(tx, ty)) continue
        // Acak: ~8% tile pinggir jalan ada kendaraan
        if (Math.random() > 0.08) continue
        const key = vehicleKeys[Math.floor(Math.random() * vehicleKeys.length)]
        const size = vehicleSizes[key]
        // Orientasi: rotasi 90 derajat kalau jalan vertikal (biar sejajar)
        const rot = Math.random() < 0.5 ? 0 : Math.PI / 2
        const img = this.add
          .image(tx * DISPLAY_TILE + DISPLAY_TILE / 2, ty * DISPLAY_TILE + DISPLAY_TILE / 2, key)
          .setOrigin(0.5)
          .setRotation(rot)
        img.setScale((DISPLAY_TILE / size.h) * 0.9)
        vehicleLayer.add(img)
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
          fontSize: '12px',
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
        fontSize: '13px',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(11)
    spr.followT = nameText

    // HP bar
    const hpBar = this.add.graphics().setDepth(12)
    this.hpTexts.push(hpBar)
    spr.setData('hpBar', hpBar)
    spr.setData('maxHp', heroDef.hp)

    return spr
  }

  private createJoystick() {
    const s = this.uiScale
    // Posisi home (kiri-bawah) — dipakai pas joystick ga aktif
    this.joystickBase = this.add.circle(110 * s, this.scale.height - 110 * s, 55 * s, 0xffffff, 0.15).setScrollFactor(0).setDepth(100)
    this.joystickBase.setStrokeStyle(2, 0xffffff, 0.4)
    this.joystickKnob = this.add.circle(110 * s, this.scale.height - 110 * s, 24 * s, 0xffffff, 0.4).setScrollFactor(0).setDepth(101)
    this.joystickBase.setAlpha(0.5)
    this.joystickKnob.setAlpha(0.5)

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      // Floating joystick: area kiri 55% layar → joystick pindah ke titik sentuh
      if (pointer.x < this.scale.width * 0.55) {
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
      this.joystickBase.setPosition(110 * s, this.scale.height - 110 * s).setAlpha(0.5)
      this.joystickKnob.setPosition(110 * s, this.scale.height - 110 * s).setAlpha(0.5)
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

    for (let i = 0; i < count; i++) {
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
      const z = this.physics.add.sprite(x, y, 'zombie') as ZombieObj
      z.setScale(DISPLAY_TILE / 24)
      z.setCollideWorldBounds(true)
      // Body kecil → zombie ga ngeblok koridor, player bisa lewat
      ;(z.body as Phaser.Physics.Arcade.Body).setSize(26, 26)
      z.hp = 1 + Math.floor(chapter / 3)
      z.speed = 45 + Math.random() * 30
      z.damage = 1
      z.setDepth(5)
      z.setTint(0x9ad0a5)
      z.setFrame(Math.random() > 0.5 ? 1 : 0) // variasi walk pose
      this.zombies.push(z)
    }

    if (chapter === bossAt) {
      const z = this.physics.add.sprite(this.exitPoint.x, this.exitPoint.y - DISPLAY_TILE, 'zombie_boss') as ZombieObj
      z.setScale(DISPLAY_TILE / 24)
      z.setCollideWorldBounds(true)
      ;(z.body as Phaser.Physics.Arcade.Body).setSize(56, 56)
      z.hp = 15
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
      const bar = this.add.graphics().setDepth(12)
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

    // Efek serangan visual
    const slash = this.add.circle(attackX, attackY, weapon.range * 0.45, weapon.color, 0.6)
    this.tweens.add({
      targets: slash,
      alpha: 0,
      scale: 1.6,
      duration: 180,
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
    // Frame walk: 2 frame per arah (down 0/1, up 2/3, left 4/5, right 6/7), ganti tiap 150ms
    const frameBase: Record<string, number> = { down: 0, up: 2, left: 4, right: 6 }
    this._animTimer = (this._animTimer ?? 0) + this.game.loop.delta
    const base = frameBase[this.player.lastDir] ?? 0
    this.player.setFrame(moving && this._animTimer % 300 < 150 ? base + 1 : base)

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

    // Zombie AI — chase player terdekat
    let anyZombieNear = false
    this.zombies.forEach((z) => {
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
          this.heroes.forEach((hh) => {
            hh.hp = Math.min(hh.maxHp, hh.hp + 1)
          })
          this.sound.play('pickup', { volume: 0.7 })
          // Floating text
          const ft = this.add
            .text(item.x, item.y - 20, `+1 HP! ${name}`, {
              fontFamily: 'sans-serif',
              fontSize: '14px',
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

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.attackKey)) {
      this.attack()
    }
    this.updateHeroes()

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
