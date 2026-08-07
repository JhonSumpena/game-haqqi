import Phaser from 'phaser'
import { DISPLAY_TILE, WEAPONS, HEROES, LOCATIONS, ARMORS, JOBS, loadSave, saveGame, ADVENTURE_BOSS_EVERY, getJob } from '../config'
import type { SaveData } from '../config'
import { MAP_COLS, MAP_ROWS, ROAD_MASK, BUILDINGS, LABELS, SPAWN_POINT, EXIT_POINT } from '../maps/jagakarsa_layout'
import { MusicManager, CHAPTER_MUSIC } from '../audio'
import type { MusicTheme } from '../audio'
import { spawnItems, dropCoins, spawnChests, mulberry32, bagiKoin } from '../items'
import type { Rand } from '../items'
import type { MapInfo } from '../items'
import { generateAdventureMap } from '../maps/adventure_gen'
import { ROAD_KEYS, ROAD_DARK_KEYS } from '../road'
import { VEHICLE_KEYS, VEHICLE_SIZES } from '../art/vehicles'
import { SHOP_ITEMS, buyItem, isOwned, canAfford, getShopItems } from '../shop'
import { levelFromXp, xpForLevel, statBonus, heroMaxHp, heroDamage } from '../progression'
import { submitScore, computeScore, getPlayerName } from '../leaderboard'
import { ensureHeroAtlas, FRAME as HERO_FRAME } from '../art/hero_hd'
import { weaponTextureKey, weaponIconKey, armorIconKey, WEAPON_TRAIL } from '../art/weapons'
import { iconImg, iconKey, ICON } from '../art/icons'
import { PROJ_INFO, projKey, type TipeProyektil } from '../art/projectiles'
import {
  EFEK, EFEK_MUSUH, EFEK_MAKANAN, EFEK_SENJATA, EFEK_ARMOR,
  pasangEfek, efekAktif, gabungEfek, type EfekId, type KantongEfek,
} from '../effects'
import { NetHost } from '../net/NetHost'
import { NetClient } from '../net/NetClient'
import type { HeroNetState, ZombieNetState, NetEvent, PlayerProfile } from '../net/types'
import { CULL_RADIUS } from '../net/types'
import {
  ENEMY_BY_KEY, enemyName, temaFloor, bossUntukTema, miniUntukTema, kandidatSpawn,
  TEMA_NAMA, MINION_KEYS, type EnemySpec, type Tema,
} from '../enemies_data'

// Sprite hero sekarang 48x48 native (dulu 24x24 di-scale 2x) → skala 1:1,
// ukuran di layar sama persis, tapi detail pixel-nya 4x lipat.
const HERO_SCALE = DISPLAY_TILE / HERO_FRAME

// Nama tampil musuh dari texture key — dipakai sisi client, yang cuma nerima
// key lewat snapshot. Dulu semuanya dilabeli "Zombie", jadi Pocong/Tuyul/
// Kunti dll ga kebedain sama sekali di layar pemain non-host.
function namaMusuh(key: string): string {
  return enemyName(key)
}

interface ZombieObj extends Phaser.Physics.Arcade.Sprite {
  id: number // net sync id (client render pakai ini)
  hp: number
  maxHp: number
  speed: number
  damage: number
  isBoss?: boolean
  xp?: number
  gold?: number
}

interface HeroObj extends Phaser.Physics.Arcade.Sprite {
  hp: number
  maxHp: number
  damage: number
  heroId: string
  lastDir: string
  followT?: Phaser.GameObjects.Text
  // Senjata = sprite terpisah yang ngikutin hero, biar ganti senjata instan
  // tanpa regenerate atlas dan tiap senjata punya siluet sendiri
  weaponSpr?: Phaser.GameObjects.Sprite
  // Net: id pemain di room (0 = host, 1..3 = client) — -1 = hero AI solo
  netId: number
}

// Jenis zombie — tiap jenis beda texture, stat, dan ukuran
// Definisi musuh sekarang di src/enemies_data.ts — 35+ jenis, per tier &
// tema map. Dulu ditulis inline di sini (9 jenis, ~180 baris) dan tiap jenis
// perlu satu fungsi gambar sendiri di art/enemies.ts.

export class GameScene extends Phaser.Scene {
  private chapter = 0
  private heroes: HeroObj[] = []
  private zombies: ZombieObj[] = []
  private player!: HeroObj
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private attackKey!: Phaser.Input.Keyboard.Key
  private statsKey!: Phaser.Input.Keyboard.Key
  private joystickBase!: Phaser.GameObjects.Arc
  private joystickKnob!: Phaser.GameObjects.Arc
  private joystickActive = false
  private joystickPointerId: number | null = null
  private moveVec = { x: 0, y: 0 }
  private targetMoveVec = { x: 0, y: 0 }
  private hpTexts: Phaser.GameObjects.Graphics[] = []
  private zombieBars: Phaser.GameObjects.Graphics[] = []
  private exitPoint: { x: number; y: number } = { x: 0, y: 0 }
  private exitZone!: Phaser.GameObjects.Zone
  private weaponKey!: string
  private gameWon = false
  private items: Phaser.GameObjects.Image[] = []
  private chests: Phaser.GameObjects.Image[] = []
  private currentMusic: MusicTheme | null = null
  private _animDist = 0 // jarak tempuh — animasi walk by distance (anti sliding)
  private _hudHpDisplay = 1 // HP display — lerp halus ke actual (smooth drain)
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
  private hudXpBar!: Phaser.GameObjects.Graphics
  private hudGoldText!: Phaser.GameObjects.Text
  private hudBar = { x: 0, y: 0, w: 0, h: 0 }
  // Baris ikon efek di bawah panel HUD. Sprite-nya dipakai ulang (ga
  // dibikin-hancurin tiap frame) — bikin objek tiap frame di Phaser bikin
  // GC bekerja terus dan frame-nya nyendat.
  private slotEfek: { ikon: Phaser.GameObjects.Image; bar: Phaser.GameObjects.Graphics }[] = []
  private hudEfekY = 0
  // Progresi RPG
  private xp = 0
  private level = 1
  private gold = 0
  private armorId = 'none'
  private cosmeticId = 'none'
  private ownedCosmetics: string[] = []
  private coins: Phaser.Physics.Arcade.Image[] = []
  // Penomoran koin (host yang bagi). Dikirim lewat event 'kill' biar client
  // bikin koin dengan id yang sama — dasar buat mencoret koin yang diambil.
  private nextCoinId = 1
  private shopNpc: Phaser.Physics.Arcade.Sprite | null = null
  private shopOpen = false
  private shopNear = false // player dalam radius NPC (anti reopen instan)
  private shopCooldown = 0 // timestamp anti re-open setelah close
  private dodoNpc: Phaser.Physics.Arcade.Sprite | null = null
  private dodoNear = false
  // Mode adventure (endless) + job system
  private mode: 'tutorial' | 'adventure' = 'tutorial'
  private floor = 0
  private jobId = 'fighter'
  private statPoints = 0
  private stats = { str: 0, agi: 0, luck: 0, vit: 0 }
  private adventureHero = 'haqi'
  // Dipakai buat perhitungan poin papan skor
  private kills = 0

  // ===== Net mode — co-op online (host-authoritative) =====
  private netRole: 'host' | 'client' | null = null
  private netHost: NetHost | null = null
  private netClient: NetClient | null = null
  private myNetId = 0 // netId hero lokal (host = 0)
  private remoteHeroes: HeroObj[] = [] // hero pemain remote (host side)
  // Sisa selisih posisi client vs host yang belum dicicil (rekonsiliasi).
  // Lihat penjelasan lengkap di NetClient.ambilKoreksi.
  private clientErrX = 0
  private clientErrY = 0
  private netEvents: NetEvent[] = [] // event kumpulan buat broadcast snapshot
  private netSnapshotTimer: Phaser.Time.TimerEvent | null = null
  private netFloor = 0 // floor aktif (sync ke client lewat event 'floor')
  private netReady = false // client: snapshot pertama uda masuk
  private clientZombies: ZombieObj[] = [] // sprite zombie render client
  private clientMyHero: HeroObj | null = null // hero render milik player (client)
  private clientOtherHeroes: HeroObj[] = [] // hero render pemain lain (client)
  private nextZombieId = 1 // id unik zombie — sync ke client via snapshot
  // Tema map aktif (kampung/kuburan/hutan/goa/kota) — nentuin daftar musuh
  // yang muncul dan siapa bossnya
  private tema: Tema = 'kampung'
  // Kapan tick efek berikutnya (racun/bakar/kenyang) — dihitung tiap 0,5 detik,
  // bukan tiap frame, biar ga tergantung frame rate
  private efekTickBerikut = 0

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
    this.kills = 0
    // Reset input state — scene.restart() pake instance sama, kalo ga di-reset
    // moveVec lama nyangkut → hero jalan sendiri pas map kebuka
    this.moveVec.x = 0
    this.moveVec.y = 0
    this.targetMoveVec.x = 0
    this.targetMoveVec.y = 0
    this.joystickActive = false
    this.joystickPointerId = null
    // Progresi RPG — save lama ga punya field, kasih default
    this.xp = save?.xp ?? 0
    this.level = save?.level ?? 1
    this.gold = save?.gold ?? 0
    this.armorId = save?.armorId ?? 'none'
    this.cosmeticId = save?.cosmeticId ?? 'none'
    this.ownedCosmetics = save?.ownedCosmetics ?? []
    // Mode adventure + job
    this.mode = save?.mode ?? 'tutorial'
    this.floor = save?.floor ?? 0
    this.jobId = save?.jobId ?? 'fighter'
    this.statPoints = save?.statPoints ?? 0
    this.stats = save?.stats ?? { str: 0, agi: 0, luck: 0, vit: 0 }
    this.adventureHero = save?.adventureHero ?? 'haqi'
    // Level dari total XP bisa beda sama save lama — sync
    const computed = levelFromXp(this.xp)
    if (computed > this.level) this.level = computed

    // Net mode — host/client dari registry (LobbyScene yang set)
    this.netRole = (this.registry.get('netRole') as 'host' | 'client' | null) ?? null
    this.netHost = (this.registry.get('netHost') as NetHost | null) ?? null
    this.netClient = (this.registry.get('netClient') as NetClient | null) ?? null
    // Net = co-op adventure. Floor ditentukan HOST dan disimpan di registry,
    // bukan di save — registry bertahan lewat scene.restart(), save tidak
    // ikut ke-update pas pindah floor co-op.
    //
    // Dulu di sini client dipaksa `this.floor = 1` TIAP create(). Efeknya:
    // lewat gate -> host naik ke floor 2 -> client restart -> create() nyetel
    // balik ke 1 -> snapshot bilang host di 2 -> restart lagi. Floor client
    // ga pernah naik, jadi map-nya itu-itu terus berapa kali pun lewat gate.
    // Host juga kena: dia naikin floor lalu restart TANPA nyimpan, jadi
    // create() baca floor lama dari save dan balik ke map yang sama.
    if (this.netRole !== null) {
      this.mode = 'adventure'
      const dariRegistry = this.registry.get('netFloor') as number | undefined
      this.floor = Math.max(1, dariRegistry ?? (this.netRole === 'host' ? this.floor : 1))
      this.netFloor = this.floor
      this.registry.set('netFloor', this.floor)

      // ===== Mabar SELALU mulai dari nol =====
      // Dulu progres co-op ikut ditulis ke save yang sama dengan single
      // player. Dua akibatnya: (1) keluar room lalu join room baru, level &
      // gold kebawa — jadi ronde baru langsung overpower; (2) progres mabar
      // nimpa save adventure solo.
      //
      // Yang TIDAK direset: hero & job pilihan, sama daftar hero terbuka —
      // itu preferensi pemain, bukan progres ronde.
      const lanjut = this.registry.get('netLanjut') as boolean | undefined
      if (!lanjut) {
        this.level = 1
        this.xp = 0
        this.gold = 0
        this.statPoints = 0
        this.stats = { str: 0, agi: 0, luck: 0, vit: 0 }
        this.weaponKey = 'stick'
        this.armorId = 'none'
        this.cosmeticId = 'none'
        // Ditandai supaya restart pindah-floor di dalam ronde yang sama ga
        // ikut nge-reset ulang
        this.registry.set('netLanjut', true)
      }
    }

    // Cleanup heroes dari run sebelumnya
    this.heroes = []
    this.zombies = []
    this.remoteHeroes = []
    this.nextZombieId = 1
    this.hpTexts = []
    this.zombieBars = []
    this.coins = []
    this.chests = []

    const location = LOCATIONS[this.chapter]
    // Fallback-nya WAJIB this.scale.height, bukan 1. Kalau displaySize belum
    // kehitung (bisa kejadian pas scene dimulai sebelum layout kanvas beres),
    // `|| 1` bikin uiScale = tinggi layar penuh — pernah keluar 810, dan
    // seluruh HUD terlempar ke koordinat belasan ribu alias hilang dari layar.
    // Dengan fallback ini rasionya jadi 1: ukuran normal, bukan ngaco.
    const cssH = this.scale.displaySize.height || this.scale.height || 1
    this.uiScale = Phaser.Math.Clamp(this.scale.height / cssH, 0.5, 4)

    // Adventure mode → generate map procedural (Ciracas theme), tutorial → static Jagakarsa
    if (this.mode === 'adventure') {
      const gen = generateAdventureMap(this.floor)
      this.mapCols = gen.cols
      this.mapRows = gen.rows
      this.roadMask = gen.roadMask
      this.buildings = gen.buildings
      this.mapLabels = gen.labels
      this.spawnPoint = { x: gen.spawn.x * DISPLAY_TILE, y: gen.spawn.y * DISPLAY_TILE }
      this.exitPoint = { x: gen.exit.x * DISPLAY_TILE, y: gen.exit.y * DISPLAY_TILE }
    } else {
      this.mapCols = MAP_COLS
      this.mapRows = MAP_ROWS
      this.roadMask = ROAD_MASK
      this.buildings = BUILDINGS
      this.mapLabels = LABELS
    }
    this.buildMap(location.theme)

    // Musik bab sesuai tema
    const musicTheme = CHAPTER_MUSIC[location.theme] ?? 'gang'
    this.currentMusic = musicTheme
    MusicManager.play(this, musicTheme)

    // Spawn player
    // Net state reset — deteksi netRole uda di atas (sebelum map gen)
    this.remoteHeroes = []
    this.netEvents = []
    this.netReady = false
    this.clientZombies = []
    this.clientMyHero = null
    this.clientOtherHeroes = []
    this.myNetId = 0
    this.netFloor = this.floor

    // Client mode — pasang callback snapshot + room closed
    if (this.netClient) {
      // Pesan 'start' UDAH nyampe waktu masih di LobbyScene — itu yang bikin
      // pindah ke sini. Kalau cuma ngandelin callback di bawah, dia ga bakal
      // kepanggil lagi dan myNetId nyangkut di 0 = netId HOST. Efeknya client
      // ngerasa hero host itu dirinya: karakter yang muncul punya host, dan
      // kamera ngikutin host (kelihatan kayak "ga bisa gerak").
      if (this.netClient.myId >= 0) {
        this.myNetId = this.netClient.myId
        this.netReady = true
      }
      this.netClient.onStart = (you: number) => {
        this.myNetId = you
        this.netReady = true
      }
      this.netClient.onRoomClosed = () => {
        this.registry.remove('netRole')
        this.registry.remove('netClient')
        this.scene.start('Lobby')
      }
    }
    // Host mode — spawn hero remote dari profil client yang join
    if (this.netHost) {
      this.netHost.eachProfile((netId, prof) => {
        if (netId === 0) return // host sendiri
        const heroDef = HEROES.find((h) => h.id === prof.heroId) ?? HEROES[0]
        const sp = this.titikSpawnNet(netId)
        // Profil client dipakai apa adanya — job, stat, senjata, level, armor.
        // Yang penting banget moveSpeed: harus sama persis sama yang dipakai
        // client buat prediksi, kalau beda hero-nya kelihatan ketahan.
        const rh = this.createHero(heroDef, sp.x, sp.y, prof)
        rh.netId = netId
        rh.setData('netProfile', prof)
        this.setNamaHero(rh, prof.name)
        this.remoteHeroes.push(rh)
        this.heroes.push(rh)
      })
      // Host uda siap kirim snapshot dari awal (netId 0 = host)
      this.netReady = true
      this.initNetSnapshotTimer()
      // Kirim daftar nama sekali di awal — client butuh buat label hero
      this.netEvents.push({ kind: 'names', list: this.daftarNamaNet() })

      // Client ganti job / beli barang / naik level → pasang ke hero-nya di sini
      this.netHost.onProfile = (netId, prof) => this.terapkanProfilRemote(netId, prof)

      // Client ngambil koin → host yang mencoretnya, lalu kabari semua client
      // (termasuk yang ngambil — dia udah hapus lokal, jadi tinggal diabaikan).
      // Kalau koinnya udah keburu diambil orang lain, permintaannya didiamkan.
      this.netHost.onCoin = (_netId, coinId) => {
        const sebelum = this.coins.length
        this.coins = this.coins.filter((c) => {
          if (((c.getData('coinId') as number) ?? -1) !== coinId) return true
          c.destroy()
          return false
        })
        if (this.coins.length !== sebelum) this.netEvents.push({ kind: 'coin', id: coinId })
      }

      // Client minta pindah floor → host naikkan + broadcast (guard gameWon anti dobel)
      this.netHost.onFloor = (_netId, floor) => {
        if (this.gameWon) return
        this.gameWon = true
        this.floor = Math.max(this.floor + 1, floor)
        this.netFloor = this.floor
        this.registry.set('netFloor', this.floor)
        saveGame(this.buildSave(this.chapter))
        this.netEvents.push({ kind: 'floor', floor: this.floor })
        this.sendNetSnapshot() // kirim sebelum restart — netEvents di-reset create()
        this.scene.restart()
      }
    }

    // Adventure mode: hero terpilih dari MenuScene picker (solo, ga party)
    const mainHero = this.mode === 'adventure' ? (HEROES.find((h) => h.id === this.adventureHero) ?? HEROES[0]) : HEROES[0]
    // Client mulai di titik yang SAMA dengan versi host-nya. Dulu client selalu
    // spawn di spawnPoint sementara host naruh dia geser 60px — selisih segitu
    // langsung jadi tarikan di detik-detik pertama main.
    const spawnKu = this.netRole === 'client' ? this.titikSpawnNet(this.myNetId) : this.spawnPoint
    this.player = this.createHero(mainHero, spawnKu.x, spawnKu.y)
    this.player.netId = this.netRole === 'host' ? 0 : this.myNetId
    // Level bonus: HP & damage tambahan dari level
    if (this.level > 1) {
      const bonus = statBonus(this.level)
      this.player.maxHp += bonus.hp
      this.player.hp = this.player.maxHp
      this.player.damage += bonus.damage
    }
    this.heroes.push(this.player)

    // Co-op: label di atas kepala pakai nama PEMAIN, bukan nama karakter —
    // dua orang bisa milih hero yang sama dan jadi ga kebedain
    if (this.netRole !== null) this.setNamaHero(this.player, getPlayerName())

    // Client: hero lokal = milik player, sisanya remote (dari snapshot)
    if (this.netRole === 'client') {
      this.clientMyHero = this.player
    }

    // Party member: Nafis dari bab 3, Shaka dari bab 7 — TUTORIAL aja, adventure solo
    if (this.mode !== 'adventure' && !this.netRole) {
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
    }

    // Exit zone (exitPoint dari data bab, fallback global)
    this.exitZone = this.add.zone(this.exitPoint.x, this.exitPoint.y, DISPLAY_TILE, DISPLAY_TILE)
    this.physics.add.existing(this.exitZone)
    const goalLabel = location.goal ?? (this.mode === 'adventure' ? 'GERBANG' : 'PINTU KELUAR')

    // ===== Gate circle — pintu portal ke bab/floor berikutnya =====
    // Ganti panah kuning: portal bulat berputar yang jelas "dilewati", bukan
    // panah yang cuma nunjuk arah.
    this.exitGate = this.add.graphics().setDepth(6)
    this.exitGateGlow = this.add.graphics().setDepth(5)
    this.add
      .text(this.exitPoint.x, this.exitPoint.y - DISPLAY_TILE * 0.95, goalLabel, {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: '13px',
        color: '#9fe8ff',
        stroke: '#001018',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(7)

    // Penunjuk arah gate di tepi layar (HUD) — bentuknya lingkaran kecil,
    // senada sama portalnya
    this.exitArrow = this.add.graphics().setScrollFactor(0).setDepth(99)

    // Keyboard
    this.cursors = this.input.keyboard!.createCursorKeys()
    this.attackKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)
    this.statsKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S)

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

    // Tema area — di-set di sini (bukan di spawnZombies) karena client ga
    // manggil spawnZombies tapi tetap perlu tau dia lagi di area apa.
    this.tema = this.mode === 'adventure' ? temaFloor(this.floor) : temaFloor(this.chapter + 1)
    this.tampilkanBannerArea()

    // Musuh: HOST doang (client render dari snapshot).
    if (this.netRole !== 'client') {
      this.spawnZombies(this.chapter)
    }

    // Item / chest / NPC: dibikin DUA-DUANYA (host & client) pakai RNG
    // ber-seed, jadi tata letaknya identik tanpa perlu dikirim lewat jaringan.
    // Dulu client ga bikin sama sekali dan ga dikirimi juga — dunianya kosong:
    // ga ada makanan, peti, apalagi Bang Ape.
    {
      const rItem = this.worldRand(11)
      const nItem = 7 + Math.floor(rItem() * 4)
      this.items = spawnItems(this, nItem, this.spawnPoint, this.exitPoint, this.mapInfo(), rItem)
      const rChest = this.worldRand(29)
      const nChest = 2 + Math.floor(rChest() * 2)
      this.chests = spawnChests(this, nChest, this.spawnPoint, this.exitPoint, this.mapInfo(), rChest)
      this.spawnShopNpc()
      this.spawnDodoNpc()
    }

    // UI
    this.updateHpUI()

    // Minimap ala Pocket Rogues — pojok kanan atas (setelah map jadi)
    this.createMinimap()

    this.cameras.main.startFollow(this.player, true, 0.1, 0.1)
    // Deadzone — kamera ga goyang pas gerak kecil, ikut mulus kalo keluar zona
    this.cameras.main.setDeadzone(90, 70)
    this.cameras.main.setBounds(0, 0, this.mapWidth, this.mapHeight)
    // PENTING: bounds physics world = ukuran map penuh (default cuma 960x540 → player stuck di spawn)
    this.physics.world.setBounds(0, 0, this.mapWidth, this.mapHeight)

    // Autosave tiap 5 detik. Dulu dicek `time.now % 60 === 0` di update(), tapi
    // time.now itu float ms — modulo-nya praktis ga pernah pas 0, jadi ga pernah jalan.
    // Net: client ga autosave (progress host yang dipake); host tetap save (solo fallback)
    if (this.netRole !== 'client') {
      this.time.addEvent({ delay: 5000, loop: true, callback: () => this.persistSave() })
    }

    // Host: broadcast snapshot tiap 100ms
    if (this.netHost) {
      this.netSnapshotTimer = this.time.addEvent({
        delay: 100,
        loop: true,
        callback: () => this.sendNetSnapshot(),
      })
    }

    this.sound.play('footstep', { volume: 0.05 })
  }

  private wallsLayer!: Phaser.Physics.Arcade.StaticGroup
  private vehicleColliders!: Phaser.Physics.Arcade.StaticGroup
  private mapWidth = 0
  private mapHeight = 0
  private spawnPoint = { x: 0, y: 0 }
  private exitArrow!: Phaser.GameObjects.Graphics
  private exitGate!: Phaser.GameObjects.Graphics
  private exitGateGlow!: Phaser.GameObjects.Graphics
  // Map data — instance fields biar bisa diganti procedural (adventure mode)
  private mapCols = MAP_COLS
  private mapRows = MAP_ROWS
  private roadMask = ROAD_MASK
  private buildings = BUILDINGS
  private mapLabels = LABELS

  // Snapshot map aktif buat modul lain (items/chest) — tutorial pakai Jagakarsa,
  // adventure pakai hasil generateAdventureMap()
  // RNG dunia: penempatan item/chest/NPC harus SAMA di host & client.
  // Seed-nya dari floor (adventure) atau bab (story) — jangan Math.random(),
  // karena tiap mesin bakal dapat tata letak beda dan co-op jadi ga sinkron.
  private worldRand(salt: number): Rand {
    const basis = this.mode === 'adventure' ? this.floor * 104729 : this.chapter * 7717
    return mulberry32(basis + salt)
  }

  private mapInfo(): MapInfo {
    return { cols: this.mapCols, rows: this.mapRows, roadMask: this.roadMask, buildings: this.buildings }
  }

  private buildMap(theme: string) {
    const cols = this.mapCols
    const rows = this.mapRows
    this.mapWidth = cols * DISPLAY_TILE
    this.mapHeight = rows * DISPLAY_TILE

    // Tema: tanah dasar, jenis aspal, material atap, warna outline, dekor
    const themes: Record<string, { land: string; road: 'road' | 'road_dark'; roof: string; outline: number; decor: string[] }> = {
      gang: { land: 'ter_dirt_0', road: 'road', roof: 'roof_genteng_red', outline: 0xffd93d, decor: ['ter_tree_0', 'ter_tree_1', 'ter_bush_0'] },
      taman: { land: 'ter_grass_0', road: 'road', roof: 'roof_genteng_blue', outline: 0x74c69d, decor: ['ter_tree_0', 'ter_tree_1', 'ter_bush_0'] },
      rumah: { land: 'ter_dirt_1', road: 'road', roof: 'roof_genteng_red', outline: 0xffd93d, decor: ['ter_tree_0', 'ter_bush_0'] },
      jalan: { land: 'ter_grass_1', road: 'road', roof: 'roof_seng', outline: 0x74c69d, decor: ['ter_tree_0', 'ter_tree_1', 'ter_bush_0'] },
      polisi: { land: 'ter_paving_0', road: 'road', roof: 'roof_beton', outline: 0x74a9ff, decor: ['ter_tree_0', 'ter_bush_0'] },
      sarang: { land: 'ter_grass_dry', road: 'road_dark', roof: 'roof_genteng_brown', outline: 0xff5555, decor: ['ter_tree_dark'] },
    }
    const th = themes[theme] ?? themes.gang

    // Tanah dasar — nutup seluruh map (rumput/tanah/paving sesuai tema)
    this.add.tileSprite(0, 0, this.mapWidth, this.mapHeight, th.land).setOrigin(0).setDepth(0)

    // Aspal HANYA di tile jalan, jadi jalan kebaca sebagai jalan dan sisanya tanah.
    // BUG lama: `th.floor.startsWith('road')` ga pernah true ('tile_road' diawali
    // 'tile'), jadi 7 texture aspal procedural di road.ts ga pernah kepakai dan
    // SELURUH map ketutup satu tile Kenney 16px yang di-stretch 3x.
    const roadKeys = th.road === 'road_dark' ? ROAD_DARK_KEYS : ROAD_KEYS
    // Jalan raya = LEBAR minimal 2 tile. Dulu dicek pakai panjang jalur lurus
    // (`h >= 2 || v >= 2`), padahal gang selebar 1 tile yang memanjang 10 tile
    // juga lolos — hasilnya SEMUA tile dianggap jalan raya (1988 vs 0 gang),
    // jadi seluruh map kebanjiran marka + kanstin.
    const road = (tx: number, ty: number) =>
      tx >= 0 && ty >= 0 && tx < cols && ty < rows && this.roadMask[ty * cols + tx] === '1'
    const isMainRoad = (tx: number, ty: number) => {
      // True kalau ada blok 2x2 penuh aspal yang memuat tile ini
      for (const [ox, oy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]] as const) {
        if (road(tx + ox, ty + oy) && road(tx + ox + 1, ty + oy) && road(tx + ox, ty + oy + 1) && road(tx + ox + 1, ty + oy + 1)) {
          return true
        }
      }
      return false
    }
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (this.roadMask[ty * cols + tx] !== '1') continue
        // Gang sempit (1 tile) pakai paving block, jalan raya pakai aspal —
        // di Jakarta gang emang di-conblock, bukan diaspal bermarka
        const key = isMainRoad(tx, ty)
          ? roadKeys[(tx * 7 + ty * 13) % roadKeys.length]
          : 'ter_paving_0'
        this.add.image(tx * DISPLAY_TILE, ty * DISPLAY_TILE, key).setOrigin(0).setDepth(0.4)
      }
    }

    // Variasi floor: bercak rumput/retakan aspal di jalan (isi ruang kosong)
    const floorVariation = this.add.graphics().setDepth(0.5)
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (this.roadMask[ty * cols + tx] !== '1') continue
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

    // Jalan raya (run ≥2 tile) dapat marka + trotoar + zebra cross.
    // Gang 1-tile udah pakai paving, ga usah dikasih marka.
    const roadMarks = this.add.graphics().setDepth(0.6)
    const sidewalkG = this.add.graphics().setDepth(0.55)
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (this.roadMask[ty * cols + tx] !== '1') continue
        if (!isMainRoad(tx, ty)) continue
        const up = ty > 0 && this.roadMask[(ty - 1) * cols + tx] === '1'
        const down = ty < rows - 1 && this.roadMask[(ty + 1) * cols + tx] === '1'
        const left = tx > 0 && this.roadMask[ty * cols + tx - 1] === '1'
        const right = tx < cols - 1 && this.roadMask[ty * cols + tx + 1] === '1'
        const x = tx * DISPLAY_TILE
        const y = ty * DISPLAY_TILE
        // Zebra cross cuma di perempatan BENERAN — jalan di 4 arah TAPI pojoknya
        // kosong (bentuk plus). Dulu syaratnya cuma "4 arah ada jalan": di area
        // terbuka hampir semua tile lolos, jadi zebra kegambar di TIAP tile dan
        // seluruh map jadi kayak grid kotak-kotak pucat.
        const openCorners = [
          road(tx - 1, ty - 1),
          road(tx + 1, ty - 1),
          road(tx - 1, ty + 1),
          road(tx + 1, ty + 1),
        ].filter(Boolean).length
        if (up && down && left && right && openCorners <= 2) {
          roadMarks.fillStyle(0xffffff, 0.25)
          roadMarks.fillRect(x + 8, y + 8, 12, 5)
          roadMarks.fillRect(x + 8, y + 22, 12, 5)
          roadMarks.fillRect(x + 28, y + 8, 12, 5)
          roadMarks.fillRect(x + 28, y + 22, 12, 5)
          continue
        }
        // Trotoar/kanstin di tepi jalan yang nempel non-road.
        // Dulu cuma balok abu flat 0x999999 — di atas aspal bertekstur jadi
        // kelihatan kayak grid stiker. Sekarang 2 tone: beton + garis gelap.
        const curb = (cx: number, cy: number, cw: number, ch: number, horizontal: boolean) => {
          sidewalkG.fillStyle(0x8f8c82, 0.55)
          sidewalkG.fillRect(cx, cy, cw, ch)
          sidewalkG.fillStyle(0xb4b0a4, 0.4)
          sidewalkG.fillRect(cx, cy, horizontal ? cw : 1, horizontal ? 1 : ch)
          sidewalkG.fillStyle(0x2a2a2e, 0.35)
          sidewalkG.fillRect(
            horizontal ? cx : cx + cw - 1,
            horizontal ? cy + ch - 1 : cy,
            horizontal ? cw : 1,
            horizontal ? 1 : ch
          )
        }
        if (!up && ty > 0) curb(x, y, DISPLAY_TILE, 5, true)
        if (!down && ty < rows - 1) curb(x, y + DISPLAY_TILE - 5, DISPLAY_TILE, 5, true)
        if (!left && tx > 0) curb(x, y, 5, DISPLAY_TILE, false)
        if (!right && tx < cols - 1) curb(x + DISPLAY_TILE - 5, y, 5, DISPLAY_TILE, false)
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
    this.buildings.forEach((b) => {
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
      // Material atap ikut jenis bangunan: sekolah/toko beton, masjid genteng,
      // warung seng — biar sekilas kelihatan bedanya
      const roofTile =
        type === 'sekolah' ? 'roof_beton'
        : type === 'masjid' ? 'roof_genteng_blue'
        : type === 'warung' ? 'roof_seng'
        : type === 'toko' ? 'roof_beton'
        : th.roof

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
          .text(px + pw / 2, py + ph * 0.82, 'WARUNG', { fontFamily: '"Pixelify Sans", sans-serif', fontSize: '8px', color: '#ffffff' })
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
          .text(px + pw / 2, py + ph * 0.85, 'SEKOLAH', { fontFamily: '"Pixelify Sans", sans-serif', fontSize: '9px', color: '#ffffff' })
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
        // Bulan sabit + bintang digambar, bukan emoji ☪ (bentuknya beda-beda
        // per OS dan ga nyambung sama gaya pixel)
        const sabit = this.add.graphics().setDepth(1.5)
        const scx = px + pw / 2 + 4
        const scy = py + ph * 0.3 - 13
        sabit.fillStyle(0xffd93d, 1)
        sabit.fillCircle(scx, scy, 5)
        sabit.fillStyle(0x2f7a4d, 1)
        sabit.fillCircle(scx + 2.5, scy - 1, 4.2)
        sabit.fillStyle(0xffd93d, 1)
        sabit.fillCircle(scx + 6, scy - 3, 1.6)
      } else if (type === 'toko') {
        // Papan neon berkedip + pintu kaca
        this.add.rectangle(px + pw / 2, py + ph * 0.72, Math.min(50, pw - 12), 10, 0x111122, 1).setDepth(1.4)
        const neon = this.add
          .text(px + pw / 2, py + ph * 0.72, 'TOKO', { fontFamily: '"Pixelify Sans", sans-serif', fontSize: '9px', color: '#ff6bd6' })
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
        if (this.roadMask[ty * cols + tx] === '1') continue
        const insideBuilding = this.buildings.some((b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h)
        if (insideBuilding) continue

        const r = Math.random()
        if (r < 0.18) {
          const tile = th.decor[Math.floor(Math.random() * th.decor.length)]
          // Pohon digambar 64px (lebih tinggi dari tile) biar rimbun & nutupin
          // sedikit; semak 48px. Origin bawah supaya "berdiri" di tanah.
          const isTree = tile.includes('tree')
          const img = this.add
            .image(tx * DISPLAY_TILE + DISPLAY_TILE / 2, ty * DISPLAY_TILE + DISPLAY_TILE - 4, tile)
            .setOrigin(0.5, 1)
            .setScale(isTree ? 0.95 : 0.85)
          decorLayer.add(img)
        }
      }
    }

    // Label nama jalan asli (Jalan SMP 258, Gang Cempaka, dll)
    // Jaring pengaman anti-tabrakan label. Akar masalahnya udah dibenerin di
    // generator (dulu satu jalan dapat satu label PER BARIS), tapi map story
    // punya daftar label statis yang ga lewat generator — dan dua jalan yang
    // beneran deket tetap bisa numpuk. Di sini label yang kotak teksnya
    // nabrak label lain langsung dilewat.
    const kotakTerpakai: Phaser.Geom.Rectangle[] = []
    this.mapLabels.forEach((l) => {
      const t = this.add
        .text(l.x * DISPLAY_TILE + DISPLAY_TILE / 2, l.y * DISPLAY_TILE + DISPLAY_TILE / 2, l.text, {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: '11px',
          color: '#ffffff',
          stroke: '#000000',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(4)
        .setAlpha(0.9)
      // Margin 6px biar ga cuma "ga nabrak" tapi juga ga mepet
      const kotak = new Phaser.Geom.Rectangle(t.x - t.width / 2 - 6, t.y - t.height / 2 - 3, t.width + 12, t.height + 6)
      if (kotakTerpakai.some((k) => Phaser.Geom.Intersects.RectangleToRectangle(k, kotak))) {
        t.destroy()
        return
      }
      kotakTerpakai.push(kotak)
    })

    // Spawn & exit dari OSM: rumah Haqi di Gang Garuda, exit ke arah Jalan SMP 258
    // Spawn/exit per bab — override global biar alur map cocok story.
    // Adventure mode: spawn/exit uda di-set dari generator, skip override.
    if (this.mode !== 'adventure') {
      const loc = LOCATIONS[this.chapter]
      const sp = loc.spawn ?? SPAWN_POINT
      // Exit: fixed kalo bab punya (bab 0 → Rumah Haqi), selainnya random per bab
      // biar ga selalu pojok kanan atas — pilih tile road di tepi map yang reachable
      let ex = loc.exit ?? EXIT_POINT
      if (!loc.exit) ex = this.pickRandomExit(sp)
      this.spawnPoint = { x: sp.x * DISPLAY_TILE, y: sp.y * DISPLAY_TILE }
      this.exitPoint = { x: ex.x * DISPLAY_TILE, y: ex.y * DISPLAY_TILE }
    }

    // Kendaraan decor: mobil/angkot/bajaj/motor/sepeda parkir di pinggir jalan
    const vehicleKeys = VEHICLE_KEYS
    const vehicleSizes = VEHICLE_SIZES
    const nearRoad = (tx: number, ty: number) => {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = tx + dx
          const ny = ty + dy
          if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && this.roadMask[ny * cols + nx] === '1') return true
        }
      }
      return false
    }
    const sp = this.mode === 'adventure' ? { x: this.spawnPoint.x / DISPLAY_TILE, y: this.spawnPoint.y / DISPLAY_TILE } : (LOCATIONS[this.chapter].spawn ?? SPAWN_POINT)
    const ex = this.mode === 'adventure' ? { x: this.exitPoint.x / DISPLAY_TILE, y: this.exitPoint.y / DISPLAY_TILE } : (LOCATIONS[this.chapter].exit ?? EXIT_POINT)
    const farFromSpawnExit = (tx: number, ty: number) => {
      const d1 = Math.abs(tx - sp.x) + Math.abs(ty - sp.y)
      const d2 = Math.abs(tx - ex.x) + Math.abs(ty - ex.y)
      return d1 > 5 && d2 > 5
    }
    const vehicleLayer = this.add.container().setDepth(3.5)
    this.vehicleColliders = this.physics.add.staticGroup()
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (this.roadMask[ty * cols + tx] === '1') continue
        const insideBuilding = this.buildings.some((b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h)
        if (insideBuilding) continue
        if (!nearRoad(tx, ty)) continue
        if (!farFromSpawnExit(tx, ty)) continue
        // Acak: ~3% tile pinggir jalan ada kendaraan (dulu 8% — bikin macet)
        if (Math.random() > 0.03) continue
        const key = vehicleKeys[Math.floor(Math.random() * vehicleKeys.length)]
        const size = vehicleSizes[key]
        // Orientasi: sejajar arah jalan — cek neighbor road vertikal/horizontal
        const up = ty > 0 && this.roadMask[(ty - 1) * cols + tx] === '1'
        const down = ty < rows - 1 && this.roadMask[(ty + 1) * cols + tx] === '1'
        const left = tx > 0 && this.roadMask[ty * cols + tx - 1] === '1'
        const right = tx < cols - 1 && this.roadMask[ty * cols + tx + 1] === '1'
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
      { x: 19, y: 34, icon: 'house', label: 'Rumah Haqi', color: '#ffd93d' },
      { x: 31, y: 32, icon: 'school', label: 'SMP 258', color: '#74c69d' },
      { x: 35, y: 42, icon: 'vit', label: 'Polsek Bulak Ringin', color: '#74a9ff' },
    ]
    const exitTileX = Math.floor(this.exitPoint.x / DISPLAY_TILE)
    const exitTileY = Math.floor(this.exitPoint.y / DISPLAY_TILE)
    pois.forEach((p) => {
      // POI yang persis nimpa gate exit di-skip — gate-nya udah punya label
      // sendiri, kalau ga labelnya dobel di titik yang sama
      if (p.x === exitTileX && p.y === exitTileY) return
      const px = p.x * DISPLAY_TILE + DISPLAY_TILE / 2
      const py = p.y * DISPLAY_TILE + DISPLAY_TILE / 2
      this.add.image(px, py - 4, iconKey(p.icon)).setScale(26 / ICON).setOrigin(0.5).setDepth(4.5)
      this.add
        .text(px, py + 20, p.label, {
          fontFamily: '"Pixelify Sans", sans-serif',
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
    if (tx < 0 || ty < 0 || tx >= this.mapCols || ty >= this.mapRows) return false
    return this.roadMask[ty * this.mapCols + tx] === '1'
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
    const cols = this.mapCols
    const rows = this.mapRows
    const road = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows && this.roadMask[y * cols + x] === '1'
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
    // Kandidat: road di tepi map (3 tile terluar), jarak manhattan > 15 dari spawn,
    // dikelompokkan per arah tepi biar exit beneran random (bukan selalu pojok kanan atas)
    const edges: { x: number; y: number }[][] = [[], [], [], []] // 0=atas,1=bawah,2=kiri,3=kanan
    for (const [id, d] of dist) {
      const x = id % cols
      const y = Math.floor(id / cols)
      if (d <= 15) continue
      if (y < 3) edges[0].push({ x, y })
      else if (y > rows - 4) edges[1].push({ x, y })
      else if (x < 3) edges[2].push({ x, y })
      else if (x > cols - 4) edges[3].push({ x, y })
    }
    // Pilih arah tepi yang punya kandidat, lalu kandidat acak di dalamnya
    const valid = edges.filter((e) => e.length > 0)
    if (!valid.length) return { x: this.exitPoint.x, y: this.exitPoint.y }
    const edge = valid[Math.floor(Math.random() * valid.length)]
    const pick = edge[Math.floor(Math.random() * edge.length)]
    return { x: pick.x, y: pick.y }
  }

  // Titik spawn per pemain. Host & client WAJIB pakai rumus yang sama —
  // kalau beda, hero client mulai meleset dari versi host-nya dan langsung
  // kena tarikan rekonsiliasi begitu game mulai.
  private titikSpawnNet(netId: number): { x: number; y: number } {
    if (netId <= 0) return { x: this.spawnPoint.x, y: this.spawnPoint.y }
    return {
      x: this.spawnPoint.x + (netId % 2 === 0 ? -60 : 60),
      y: this.spawnPoint.y + (netId > 2 ? 60 : -60),
    }
  }

  // Profil pemain LOKAL — sumbernya state scene (berubah tiap belanja/level up).
  // Hero remote punya profilnya sendiri (lihat heroProfile).
  private profilLokal(): PlayerProfile {
    return {
      name: '',
      heroId: this.adventureHero,
      jobId: this.jobId,
      weaponId: this.weaponKey,
      armorId: this.armorId,
      cosmeticId: this.cosmeticId,
      level: this.level,
      stats: this.stats,
    }
  }

  // Profil yang berlaku untuk satu hero.
  //
  // Host bikin hero buat tiap client, tapi dulu SEMUA statnya diambil dari
  // state host — job, stat point, senjata, level. Akibatnya paling kerasa di
  // moveSpeed: client memprediksi gerak pakai speed-nya sendiri, host
  // menjalankan hero yang sama pakai speed HOST. Bedanya tetap tiap frame,
  // jadi rekonsiliasi terus-terusan narik balik dan di layar client kelihatan
  // "jalan di tempat / ketahan buat maju".
  private heroProfile(h: HeroObj): PlayerProfile {
    return (h.getData('prof') as PlayerProfile | undefined) ?? this.profilLokal()
  }

  // Client: kabari host tiap profil kita berubah.
  //
  // Tanpa ini, ganti job di client cuma ngefek di layar sendiri: host tetap
  // pegang profil dari lobby, jadi damage/range/tipe serangan ga berubah, dan
  // moveSpeed-nya balik meleset dari prediksi client (hero kerasa ketahan lagi).
  private kirimProfilKeHost(): void {
    if (this.netRole !== 'client' || !this.netClient) return
    this.netClient.sendProfile({
      ...this.profilLokal(),
      heroId: this.player?.heroId ?? this.adventureHero,
    })
  }

  // Host: profil salah satu client berubah → pasang ulang stat & tampilannya
  private terapkanProfilRemote(netId: number, prof: PlayerProfile): void {
    const rh = this.remoteHeroes.find((h) => h.netId === netId)
    if (!rh) return
    const lama = rh.getData('prof') as PlayerProfile | undefined
    rh.setData('prof', prof)
    rh.setData('netProfile', prof)
    // Tampilan ikut ganti (armor/kosmetik/senjata), frame dipertahankan biar
    // animasi jalannya ga ke-reset
    const key = ensureHeroAtlas(this, rh.heroId, prof.cosmeticId, prof.armorId)
    const frameIdx = Number(rh.frame.name) || 0
    rh.setTexture(key)
    rh.setFrame(frameIdx)
    rh.weaponSpr?.setTexture(weaponTextureKey(this.senjataProfil(prof)))
    // Recalc stat semua hero dari profil masing-masing (HP ga di-heal, cuma
    // dibatasi maxHp baru — ganti job jangan jadi tombol sembuh gratis)
    this.applyStatsToHeroes()
    // Kecuali naik level: di sisi pemainnya HP langsung penuh, jadi di sini
    // harus sama. Kalau tidak, HP-nya kelihatan naik lalu ditarik turun lagi
    // begitu snapshot host masuk.
    if (lama && prof.level > lama.level) {
      rh.hp = rh.maxHp
      this.updateHpUI()
    }
  }

  private senjataProfil(p: PlayerProfile): string {
    return WEAPONS[p.weaponId] ? p.weaponId : this.weaponKey
  }

  private createHero(heroDef: (typeof HEROES)[number], x: number, y: number, prof?: PlayerProfile) {
    // Hero remote menyimpan profilnya sendiri; hero lokal ikut state scene
    // (biar belanja & level up tetap langsung kepakai).
    const p = prof ?? this.profilLokal()
    const wKey = this.senjataProfil(p)
    // Atlas HD di-generate lazy per kombinasi hero × kosmetik × armor
    const atlasKey = ensureHeroAtlas(this, heroDef.id, p.cosmeticId, p.armorId)
    const spr = this.physics.add.sprite(x, y, atlasKey) as HeroObj
    spr.setScale(HERO_SCALE)
    spr.setCollideWorldBounds(true)
    spr.setDepth(10)
    // Body lebih kecil dari sprite (48px) → bisa lewat koridor jalan 1-tile (48px)
    ;(spr.body as Phaser.Physics.Arcade.Body).setSize(30, 30)
    spr.heroId = heroDef.id
    spr.maxHp = heroDef.hp
    spr.hp = heroDef.hp
    spr.damage = heroDef.damage
    spr.lastDir = 'down'
    spr.netId = -1
    spr.setFrame(0) // idle frame down

    // Name label
    const nameText = this.add
      .text(x, y - DISPLAY_TILE, heroDef.name, {
        fontFamily: '"Pixelify Sans", sans-serif',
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
    spr.setData('baseMaxHp', heroDef.hp)
    spr.setData('baseDamage', heroDef.damage)

    // ===== Job stat mapping — STR/AGI/LUCK/VIT dari job base + stat points =====
    if (prof) spr.setData('prof', prof)
    const job = getJob(p.jobId)
    const s = p.stats
    // VIT → HP, STR + senjata → damage (rumus terpusat di progression.ts)
    const maxHp = heroMaxHp(heroDef.hp, job, s.vit, p.level)
    spr.maxHp = maxHp
    spr.hp = maxHp
    spr.damage = heroDamage(heroDef.damage, WEAPONS[wKey].damage, job, s.str, p.level)
    // AGI → speed + attack speed (attack cooldown makin kecil)
    const moveSpeed = heroDef.speed + job.baseAgi * 3 + s.agi * 2
    spr.setData('moveSpeed', moveSpeed)
    // Attack speed: base 700ms, AGI ngurangin 25ms per point, dikali job.atkSpeed (archer 1.35x cepet)
    const attackCd = Math.max(250, Math.round((700 - (job.baseAgi + s.agi) * 25) / job.atkSpeed))
    spr.setData('attackCd', attackCd)
    spr.setData('attackTimer', 0)
    // LUCK → crit chance (base job.critBase + LUCK*2%) + gold bonus
    const critChance = Math.min(50, job.critBase + (job.baseLuck + s.luck) * 2)
    spr.setData('critChance', critChance)
    spr.setData('luckGold', job.baseLuck + s.luck)
    spr.setData('attackType', job.attackType)
    // Ranged attack: panah terbang, damage 80% melee tapi range jauh
    spr.setData('attackRange', job.attackType === 'ranged' ? DISPLAY_TILE * 4.5 : WEAPONS[wKey].range)
    spr.setData('attackDamage', spr.damage)
    spr.setData('aoe', job.aoe)

    // Sprite senjata — nempel di tangan, arah & depth diatur di updateWeaponSprite()
    const wpn = this.add.sprite(x, y, weaponTextureKey(wKey))
    wpn.setScale(HERO_SCALE)
    wpn.setOrigin(0.5)
    spr.weaponSpr = wpn

    return spr
  }

  // Gate circle di titik exit — cincin berputar + partikel tersedot ke tengah.
  // Pemain lewat lingkaran ini buat lanjut ke bab / floor berikutnya.
  private drawExitGate() {
    const t = this.time.now / 1000
    const x = this.exitPoint.x
    const y = this.exitPoint.y
    const R = DISPLAY_TILE * 0.62

    // Halo di tanah — napas pelan
    this.exitGateGlow.clear()
    const breath = 0.5 + 0.5 * Math.sin(t * 2)
    this.exitGateGlow.fillStyle(0x2ad4ff, 0.1 + 0.06 * breath)
    this.exitGateGlow.fillCircle(x, y, R * (1.7 + 0.12 * breath))
    this.exitGateGlow.fillStyle(0x2ad4ff, 0.12)
    this.exitGateGlow.fillCircle(x, y, R * 1.15)

    this.exitGate.clear()
    // Pusaran dalam
    this.exitGate.fillStyle(0x07293d, 0.85)
    this.exitGate.fillCircle(x, y, R * 0.86)
    this.exitGate.fillStyle(0x0d4a6b, 0.6)
    this.exitGate.fillCircle(x, y, R * 0.6)
    this.exitGate.fillStyle(0x9fe8ff, 0.35 + 0.2 * breath)
    this.exitGate.fillCircle(x, y, R * 0.26)

    // Dua cincin berputar arah berlawanan — kesan portal hidup
    for (const [rad, speed, seg, w, alpha] of [
      [R, 1.1, 10, 4, 0.95],
      [R * 0.72, -1.7, 7, 3, 0.7],
    ] as const) {
      this.exitGate.lineStyle(w, 0x6fdcff, alpha)
      for (let i = 0; i < seg; i++) {
        const a0 = t * speed + (i / seg) * Math.PI * 2
        this.exitGate.beginPath()
        this.exitGate.arc(x, y, rad, a0, a0 + Math.PI / seg)
        this.exitGate.strokePath()
      }
    }

    // Partikel tersedot masuk
    for (let i = 0; i < 7; i++) {
      const p = ((t * 0.55 + i / 7) % 1)
      const a = i * 2.39 + t * 0.9
      const d = R * 1.5 * (1 - p)
      this.exitGate.fillStyle(0xd8f6ff, (1 - p) * 0.8)
      this.exitGate.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5 + (1 - p) * 2)
    }
  }

  // Client: mainkan ayunan senjata SEKARANG walau damage-nya dihitung host.
  // Tanpa ini, tiap menyerang harus nunggu bolak-balik jaringan dulu baru
  // ada reaksi di layar — itu yang bikin serangan kerasa berat.
  private serangVisualClient() {
    const h = this.player
    const now = this.time.now
    if (now < ((h.getData('vfxTimer') as number) ?? 0)) return
    const range = (h.getData('attackRange') as number) ?? 48
    let dekat: ZombieObj | null = null
    let jarak = Infinity
    for (const z of this.clientZombies) {
      if (!z.active) continue
      const d = Phaser.Math.Distance.Between(h.x, h.y, z.x, z.y)
      if (d < jarak) {
        jarak = d
        dekat = z
      }
    }
    if (!dekat || jarak > range + DISPLAY_TILE * 0.6) return
    h.setData('vfxTimer', now + ((h.getData('attackCd') as number) ?? 700))
    const ang = Phaser.Math.Angle.Between(h.x, h.y, dekat.x, dekat.y)
    h.lastDir = this.dirFromAngle(ang)
    h.setData('atkAnim', {
      t0: now,
      dur: h.getData('attackType') === 'ranged' ? 220 : 200,
      ang,
      kind: h.getData('attackType') === 'ranged' ? 'aim' : 'swing',
    })
    if (h.getData('attackType') !== 'ranged') {
      this.meleeStrike(h, [dekat], 0, false, true) // true = visual doang
    }
  }

  // Arah hadap (4 arah) dari sudut radian
  private dirFromAngle(a: number): string {
    const deg = Phaser.Math.RadToDeg(Phaser.Math.Angle.Wrap(a))
    if (deg >= -45 && deg < 45) return 'right'
    if (deg >= 45 && deg < 135) return 'down'
    if (deg >= -135 && deg < -45) return 'up'
    return 'left'
  }

  // Posisi + frame senjata ngikut arah hadap hero.
  // Frame: 0 = samping, 1 = atas, 2 = bawah. Arah 'left' tinggal di-flip.
  private updateWeaponSprite(h: HeroObj) {
    const w = h.weaponSpr
    if (!w) return

    // ===== Lagi nyerang: senjata yang gerak, bukan cuma efek wedge =====
    const anim = h.getData('atkAnim') as { t0: number; dur: number; ang: number; kind: string } | undefined
    if (anim && this.time.now < anim.t0 + anim.dur) {
      const p = (this.time.now - anim.t0) / anim.dur
      // Pivot di gagang (bukan tengah sprite) — biar ayunannya kayak megang beneran
      w.setOrigin(0.18, 0.5)
      w.setFrame(0) // pose samping: gagang di kiri, ujung ke kanan
      w.setFlipX(false)
      w.setVisible(h.visible && h.active)

      let a: number
      let reach: number
      if (anim.kind === 'swing') {
        // Ayun: tarik ke belakang dulu (windup) → sapu ke depan, ease-out
        const e = 1 - Math.pow(1 - p, 2)
        a = anim.ang - 1.0 + e * 2.1
        reach = 12 + Math.sin(p * Math.PI) * 10
      } else {
        // Bidik: senjata lurus ke target, sentak mundur sesaat pas nembak
        const recoil = p < 0.3 ? (0.3 - p) / 0.3 : 0
        a = anim.ang
        reach = 16 - recoil * 7
      }
      w.setPosition(h.x + Math.cos(a) * reach, h.y + Math.sin(a) * reach)
      w.setRotation(a)
      // Nunjuk ke kiri → sprite kebalik ke atas. FlipY biar tetap tegak.
      w.setFlipY(Math.abs(Phaser.Math.Angle.Wrap(a)) > Math.PI / 2)
      w.setDepth(h.depth + 1)
      return
    }

    // ===== Idle: pose diam per arah =====
    w.setOrigin(0.5, 0.5)
    w.setRotation(0)
    w.setFlipY(false)
    const dir = h.lastDir
    // Offset tangan per arah. Ikut siluet chibi: badan cuma 16px (x 16..32 di
    // frame 48) dan tangannya di x 12..17 / 31..36, jadi tangannya ada di
    // ~11px dari tengah. Angka lama (15) dari badan versi lebar — senjatanya
    // jadi ngambang di samping, ga nempel di tangan.
    let ox = 0
    let oy = 5
    if (dir === 'right') {
      w.setFrame(0)
      w.setFlipX(false)
      ox = 12
    } else if (dir === 'left') {
      w.setFrame(0)
      w.setFlipX(true)
      ox = -12
    } else if (dir === 'up') {
      w.setFrame(1)
      w.setFlipX(false)
      ox = 11
      oy = -3
    } else {
      w.setFrame(2)
      w.setFlipX(false)
      ox = -11
      oy = 6
    }
    w.setPosition(h.x + ox, h.y + oy)
    // Arah 'up' → senjata di belakang badan, selain itu di depan
    w.setDepth(h.depth + (dir === 'up' ? -1 : 1))
    w.setVisible(h.visible && h.active)
  }

  // Shop NPC — kakek pedagang di road tile dekat spawn, jauh dari exit
  private spawnShopNpc() {
    const spawnTx = Math.floor(this.spawnPoint.x / DISPLAY_TILE)
    const spawnTy = Math.floor(this.spawnPoint.y / DISPLAY_TILE)
    const exitTx = Math.floor(this.exitPoint.x / DISPLAY_TILE)
    const exitTy = Math.floor(this.exitPoint.y / DISPLAY_TILE)
    const candidates: { tx: number; ty: number }[] = []
    for (let ty = 2; ty < this.mapRows - 2; ty++) {
      for (let tx = 2; tx < this.mapCols - 2; tx++) {
        if (!this.isRoadTile(tx, ty)) continue
        const dS = Math.abs(tx - spawnTx) + Math.abs(ty - spawnTy)
        const dE = Math.abs(tx - exitTx) + Math.abs(ty - exitTy)
        if (dS >= 3 && dS <= 10 && dE > 10) candidates.push({ tx, ty })
      }
    }
    if (candidates.length === 0) return
    const c = candidates[Math.floor(this.worldRand(47)() * candidates.length)]
    const x = c.tx * DISPLAY_TILE + DISPLAY_TILE / 2
    const y = c.ty * DISPLAY_TILE + DISPLAY_TILE / 2
    const npc = this.physics.add.sprite(x, y, 'npc_kakek')
    npc.setScale(DISPLAY_TILE / 48)
    npc.setDepth(9)
    npc.setImmovable(true)
    npc.setCollideWorldBounds(true)
    ;(npc.body as Phaser.Physics.Arcade.Body).setSize(26, 26)
    npc.setVelocity(0, 0)
    npc.setData('isNpc', true)
    // Bob idle — animasi napas
    this.tweens.add({
      targets: npc,
      scale: (DISPLAY_TILE / 48) * 1.03,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
    // Label TOKO
    this.add
      .image(x - this.fs(0.032, 0.016), y - DISPLAY_TILE, iconKey('cart'))
      .setScale(this.fs(0.034, 0.017) / ICON)
      .setOrigin(0.5)
      .setDepth(60)
    this.add
      .text(x + this.fs(0.014, 0.007), y - DISPLAY_TILE, 'TOKO', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${this.fs(0.034, 0.017)}px`,
        color: '#ffd93d',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(60)
    this.shopNpc = npc
  }

  // NPC Mang DODO — ganti job. Posisi road tile dekat spawn, beda dari shop
  private spawnDodoNpc() {
    const spawnTx = Math.floor(this.spawnPoint.x / DISPLAY_TILE)
    const spawnTy = Math.floor(this.spawnPoint.y / DISPLAY_TILE)
    const exitTx = Math.floor(this.exitPoint.x / DISPLAY_TILE)
    const exitTy = Math.floor(this.exitPoint.y / DISPLAY_TILE)
    const shopTile = this.shopNpc
      ? { tx: Math.floor(this.shopNpc.x / DISPLAY_TILE), ty: Math.floor(this.shopNpc.y / DISPLAY_TILE) }
      : null
    const candidates: { tx: number; ty: number }[] = []
    for (let ty = 2; ty < this.mapRows - 2; ty++) {
      for (let tx = 2; tx < this.mapCols - 2; tx++) {
        if (!this.isRoadTile(tx, ty)) continue
        if (shopTile && Math.abs(tx - shopTile.tx) + Math.abs(ty - shopTile.ty) < 3) continue
        const dS = Math.abs(tx - spawnTx) + Math.abs(ty - spawnTy)
        const dE = Math.abs(tx - exitTx) + Math.abs(ty - exitTy)
        if (dS >= 3 && dS <= 10 && dE > 8) candidates.push({ tx, ty })
      }
    }
    if (candidates.length === 0) return
    const c = candidates[Math.floor(this.worldRand(83)() * candidates.length)]
    const x = c.tx * DISPLAY_TILE + DISPLAY_TILE / 2
    const y = c.ty * DISPLAY_TILE + DISPLAY_TILE / 2
    const npc = this.physics.add.sprite(x, y, 'npc_dodo')
    npc.setScale(DISPLAY_TILE / 48)
    npc.setDepth(9)
    npc.setImmovable(true)
    npc.setCollideWorldBounds(true)
    ;(npc.body as Phaser.Physics.Arcade.Body).setSize(26, 26)
    npc.setVelocity(0, 0)
    npc.setData('isNpc', true)
    this.tweens.add({
      targets: npc,
      scale: (DISPLAY_TILE / 48) * 1.03,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
    // Label GANTI JOB
    this.add
      .image(x - this.fs(0.03, 0.015), y - DISPLAY_TILE, iconKey('refresh'))
      .setScale(this.fs(0.034, 0.017) / ICON)
      .setOrigin(0.5)
      .setDepth(60)
    this.add
      .text(x + this.fs(0.012, 0.006), y - DISPLAY_TILE, 'JOB', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${this.fs(0.034, 0.017)}px`,
        color: '#2ecc71',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(60)
    this.dodoNpc = npc
  }

  // Texture canvas → data URL, buat dipakai di panel DOM (shop pakai HTML, bukan Phaser)
  private textureDataUrl(key: string): string | null {
    if (!this.textures.exists(key)) return null
    const src = this.textures.get(key).getSourceImage()
    return src instanceof HTMLCanvasElement ? src.toDataURL() : null
  }

  // Buka panel shop (DOM overlay)
  private openShop() {
    if (this.shopOpen) return
    this.shopOpen = true
    const panel = document.createElement('div')
    panel.id = 'shop-panel'
    panel.style.cssText = `
      position: fixed; inset: 0; z-index: 200;
      display: flex; align-items: center; justify-content: center;
      background: rgba(0,0,0,0.7);
    `

    // Digambar ulang tiap kali beli, BUKAN ditutup.
    // Dulu sekali beli panelnya langsung nutup — dan karena `shopNear`
    // ngunci reopen selama pemain masih di radius NPC, mau beli 3 makanan
    // berarti jalan menjauh lalu balik lagi tiga kali.
    const render = () => {
      const gold = this.gold
      const save = this.buildSave()
      // Shop AI — item ikut level hero: filter minLevel + harga food scaled
      const items = getShopItems(this.level)
      const rows = items.map((it) => {
        const owned = isOwned(it, save)
        const afford = canAfford(it, gold)
        const disabled = owned || !afford
        const lockTag = !owned && (it.minLevel ?? 0) > this.level ? `<small style="color:#ffd93d">Lv.${it.minLevel}+</small>` : ''
        // Senjata & armor pakai SPRITE aslinya (bedanya paling kebaca di sana);
        // makanan & kosmetik pakai ikon pixel. Ga ada emoji lagi.
        const texKey =
          it.type === 'weapon' ? weaponIconKey(it.value) : it.type === 'armor' ? armorIconKey(it.value) : null
        const texUrl = texKey ? this.textureDataUrl(texKey) : null
        const iconHtml = texUrl
          ? `<img class="shop-icon" src="${texUrl}" alt="" />`
          : iconImg(this, it.type === 'food' ? 'food' : 'shirt', 30)
        return `<div class="shop-row" data-id="${it.id}" ${disabled ? 'style="opacity:0.55"' : ''}>
          ${iconHtml}
          <span class="shop-info"><b>${it.name}</b> ${lockTag}<br/><small>${it.desc}</small></span>
          <span class="shop-price">${owned ? `${iconImg(this, 'check', 15)} DIMILIKI` : `${iconImg(this, 'coin', 15)} ${it.price}`}</span>
        </div>`
      }).join('')
      panel.innerHTML = `
        <div id="shop-box">
          ${this.kepalaPanel('cart', 'Toko Bang Ape', `Level ${this.level} • ${iconImg(this, 'coin', 14)} ${gold}`)}
          ${rows}
          <div class="panel-hint">Klik di luar kotak atau tekan Esc buat nutup</div>
        </div>
      `
      this.pasangTutupPanel(panel, () => this.closeShop())

      panel.querySelectorAll('.shop-row').forEach((row) => {
        row.addEventListener('click', () => {
          const id = row.getAttribute('data-id')!
          const item = items.find((i) => i.id === id)
          if (!item) return
          const res = buyItem(item, this.buildSave())
          if (!res.ok) {
            this.sound.play('error')
            return
          }
          this.applyBuy(item, res.save)
          this.sound.play('pickup')
          // Posisi scroll dipertahankan — kalau reset ke atas, pemain kehilangan
          // tempatnya tiap kali beli
          const kotak = panel.querySelector('#shop-box')
          const scroll = kotak ? kotak.scrollTop : 0
          render()
          const kotakBaru = panel.querySelector('#shop-box')
          if (kotakBaru) kotakBaru.scrollTop = scroll
        })
      })
    }

    render()
    document.body.appendChild(panel)
  }

  // Kepala panel: judul + tombol tutup di POJOK KANAN ATAS (sticky).
  // Dulu tombol TUTUP ada di paling bawah kotak — di toko yang itemnya
  // makin banyak, pemain mesti scroll dulu cuma buat nutup, dan itu bikin
  // repot kalau lagi ada musuh deket.
  private kepalaPanel(ikon: string, judul: string, sub: string): string {
    return `
      <div class="panel-head">
        <div>
          <h2>${iconImg(this, ikon, 20)} ${judul}</h2>
          <div class="panel-sub">${sub}</div>
        </div>
        <button class="panel-close" aria-label="Tutup">${iconImg(this, 'cross', 16)}</button>
      </div>`
  }

  // Tiga cara nutup panel: tombol X, klik di area gelap luar kotak, dan Esc.
  // Dipanggil ulang tiap render (panel job/stat menggambar ulang isinya
  // tiap aksi) — listener luar cuma dipasang sekali lewat penanda dataset.
  private pasangTutupPanel(panel: HTMLElement, tutup: () => void) {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      window.removeEventListener('keydown', onKey)
      if (document.body.contains(panel)) tutup()
    }
    const tutupBersih = () => {
      window.removeEventListener('keydown', onKey)
      tutup()
    }
    panel.querySelector('.panel-close')?.addEventListener('click', tutupBersih)
    if (panel.dataset.tutupTerpasang) return
    panel.dataset.tutupTerpasang = '1'
    // target === panel artinya yang diklik area gelapnya, bukan isi kotak.
    // Jadi klik beli item / alokasi stat ga ikut nutup panel.
    panel.addEventListener('click', (e) => {
      if (e.target === panel) tutupBersih()
    })
    window.addEventListener('keydown', onKey)
  }

  private closeShop() {
    this.shopOpen = false
    this.shopCooldown = this.time.now + 600 // anti reopen instan saat masih deket NPC
    const panel = document.getElementById('shop-panel')
    if (panel) panel.remove()
  }

  // Panel ganti job — Mang DODO: pilih Fighter/Assassin/Archer
  private openJobPanel() {
    if (document.getElementById('job-panel')) return
    const panel = document.createElement('div')
    panel.id = 'job-panel'
    panel.style.cssText = `
      position: fixed; inset: 0; z-index: 200;
      display: flex; align-items: center; justify-content: center;
      background: rgba(0,0,0,0.7);
    `
    const render = () => {
      const job = getJob(this.jobId)
      const rows = JOBS.map(
        (j) => `
        <div class="shop-row" data-job="${j.id}" style="${j.id === job.id ? 'border:2px solid #2ecc71;' : ''}">
          ${iconImg(this, j.id === 'fighter' ? 'str' : j.id === 'assassin' ? 'sword' : 'agi', 26)}
          <span class="shop-info"><b>${j.name}</b><br/><small>${j.desc}</small></span>
          <span class="shop-price">${j.id === job.id ? `${iconImg(this, 'check', 15)} AKTIF` : 'PILIH'}</span>
        </div>`
      ).join('')
      panel.innerHTML = `
        <div id="shop-box">
          ${this.kepalaPanel('refresh', 'Mang DODO', 'Ganti job — stat bonus beda tiap job')}
          ${rows}
          <div class="panel-hint">Klik di luar kotak atau tekan Esc buat nutup</div>
        </div>
      `
      this.pasangTutupPanel(panel, () => panel.remove())
      panel.querySelectorAll('.shop-row').forEach((row) => {
        row.addEventListener('click', () => {
          const id = row.getAttribute('data-job')!
          if (id === this.jobId) return
          this.jobId = id
          this.applyStatsToHeroes()
          this.kirimProfilKeHost()
          this.persistSave()
          render()
        })
      })
    }
    render()
    document.body.appendChild(panel)
  }

  // Panel alokasi stat point — STR/AGI/LUCK/VIT, tiap alokasi langsung apply ke hero
  private openStats() {
    if (document.getElementById('stats-panel')) return
    const panel = document.createElement('div')
    panel.id = 'stats-panel'
    panel.style.cssText = `
      position: fixed; inset: 0; z-index: 200;
      display: flex; align-items: center; justify-content: center;
      background: rgba(0,0,0,0.7);
    `
    const render = () => {
      const job = getJob(this.jobId)
      const s = this.stats
      const rows = [
        { k: 'str', name: 'STR', val: job.baseStr + s.str, desc: 'Damage +1 per poin' },
        { k: 'agi', name: 'AGI', val: job.baseAgi + s.agi, desc: 'Speed + attack speed' },
        { k: 'luck', name: 'LUCK', val: job.baseLuck + s.luck, desc: 'Crit chance + gold' },
        { k: 'vit', name: 'VIT', val: job.baseVit + s.vit, desc: 'Max HP +2 per poin' },
      ]
        .map(
          (r) => `
        <div class="stat-row">
          <span class="stat-name">${iconImg(this, r.k, 18)} ${r.name}</span>
          <span class="stat-val">${r.val} <small style="color:#9a9ab0">(${r.desc})</small></span>
          <button class="stat-plus" data-stat="${r.k}" ${this.statPoints <= 0 ? 'disabled style="opacity:0.4"' : ''}>+</button>
        </div>`
        )
        .join('')
      panel.innerHTML = `
        <div id="stats-box">
          ${this.kepalaPanel('star', `Stat ${job.name}`, `Level ${this.level} • Poin tersisa: <b style="color:#2ecc71">${this.statPoints}</b>`)}
          ${rows}
          <div class="panel-hint">Klik di luar kotak atau tekan Esc buat nutup</div>
        </div>
      `
      this.pasangTutupPanel(panel, () => panel.remove())
      panel.querySelectorAll('.stat-plus').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-stat') as keyof typeof this.stats
          if (this.statPoints <= 0) return
          this.statPoints--
          this.stats[k]++
          this.applyStatsToHeroes()
          this.kirimProfilKeHost()
          this.persistSave()
          render()
        })
      })
    }
    render()
    document.body.appendChild(panel)
  }

  // Apply stat baru ke semua hero — recalc damage/hp/speed/crit.
  // Tiap hero dihitung dari PROFILNYA SENDIRI. Dulu semua pakai job/stat/
  // senjata milik host, jadi tiap kali host belanja atau naik level, speed
  // hero client ikut ketimpa dan prediksi geraknya langsung meleset.
  private applyStatsToHeroes() {
    this.heroes.forEach((h) => {
      const p = this.heroProfile(h)
      const job = getJob(p.jobId)
      const s = p.stats
      const wKey = this.senjataProfil(p)
      const heroDef = HEROES.find((hd) => hd.id === h.heroId) ?? HEROES[0]
      const maxHp = heroMaxHp(heroDef.hp, job, s.vit, p.level)
      h.maxHp = maxHp
      h.hp = Math.min(h.hp, maxHp)
      h.damage = heroDamage(heroDef.damage, WEAPONS[wKey].damage, job, s.str, p.level)
      h.setData('moveSpeed', heroDef.speed + job.baseAgi * 3 + s.agi * 2)
      h.setData('attackCd', Math.max(250, Math.round((700 - (job.baseAgi + s.agi) * 25) / job.atkSpeed)))
      h.setData('critChance', Math.min(50, job.critBase + (job.baseLuck + s.luck) * 2))
      h.setData('luckGold', job.baseLuck + s.luck)
      h.setData('attackType', job.attackType)
      h.setData('attackRange', job.attackType === 'ranged' ? DISPLAY_TILE * 4.5 : WEAPONS[wKey].range)
      h.setData('attackDamage', h.damage)
      h.setData('aoe', job.aoe)
    })
    this.updateHpUI()
  }

  // Apply hasil beli ke state + hero
  private applyBuy(item: (typeof SHOP_ITEMS)[number], save: SaveData) {
    this.gold = save.gold ?? this.gold
    if (item.type === 'weapon') {
      this.weaponKey = item.value
      this.equipWeaponVisual()
    } else if (item.type === 'armor') {
      this.armorId = item.value
      this.refreshHeroAppearance()
    } else if (item.type === 'cosmetic') {
      this.ownedCosmetics = save.ownedCosmetics ?? []
      this.cosmeticId = item.value
      this.refreshHeroAppearance()
    } else if (item.type === 'food') {
      // Heal % maxHp — relevan di semua level (bukan flat +3)
      const healPct = item.healPct ?? 0
      this.heroes.forEach((h) => {
        const heal = Math.max(1, Math.round((h.maxHp * healPct) / 100))
        h.hp = Math.min(h.maxHp, h.hp + heal)
      })
      // Makanan berat ninggalin buff — jadi harganya kebayar bukan cuma dari
      // jumlah heal-nya
      const buff = EFEK_MAKANAN[item.id]
      if (buff) this.heroes.forEach((h) => this.pasangEfekHero(h, buff))
      this.updateHpUI()
    }
    // Senjata/armor/kosmetik baru harus sampai ke host juga — dia yang hitung
    // damage & range hero kita, dan yang gambar kita di layar pemain lain
    if (item.type !== 'food') this.kirimProfilKeHost()
    this.persistSave()
  }

  // Regenerate atlas hero buat kombinasi kosmetik+armor sekarang.
  // Dipanggil tiap beli kosmetik ATAU armor — dulu armor ga pernah keliatan
  // di badan sama sekali karena ga ada yang manggil refresh.
  private refreshHeroAppearance() {
    this.heroes.forEach((h) => {
      const p = this.heroProfile(h)
      const key = ensureHeroAtlas(this, h.heroId, p.cosmeticId, p.armorId)
      // Frame index dipertahankan biar animasi ga ke-reset pas ganti baju
      const frameIdx = Number(h.frame.name) || 0
      h.setTexture(key)
      h.setFrame(frameIdx)
    })
  }

  private equipWeaponVisual() {
    // Tiap hero bawa sprite senjatanya sendiri — tinggal ganti texture
    this.heroes.forEach((h) => h.weaponSpr?.setTexture(weaponTextureKey(this.senjataProfil(this.heroProfile(h)))))
    // Hitung ulang damage & range — senjata sekarang beneran nambah damage
    this.applyStatsToHeroes()
    // HUD weapon icon di-redraw pas updateHudHp
    this.updateHudHp()
  }

  // Build save dari state sekarang — chapter optional override
  private buildSave(chapterOverride?: number): SaveData {
    return {
      chapter: chapterOverride ?? this.chapter,
      weaponId: this.weaponKey,
      hp: this.player.hp,
      unlockedHeroes: HEROES.filter((h) => h.unlockedChapter <= this.chapter).map((h) => h.id),
      xp: this.xp,
      level: this.level,
      gold: this.gold,
      armorId: this.armorId,
      cosmeticId: this.cosmeticId,
      ownedCosmetics: this.ownedCosmetics,
      mode: this.mode,
      floor: this.floor,
      jobId: this.jobId,
      statPoints: this.statPoints,
      stats: this.stats,
      adventureHero: this.adventureHero,
    }
  }

  // Kirim hasil run ke papan skor (lokal). Dipanggil pas mati & pas tamat.
  private submitRun() {
    const rank = submitScore({
      name: getPlayerName(),
      score: computeScore({
        mode: this.mode,
        floor: this.floor,
        chapter: this.chapter,
        level: this.level,
        gold: this.gold,
        kills: this.kills,
      }),
      floor: this.floor,
      chapter: this.chapter,
      level: this.level,
      gold: this.gold,
      kills: this.kills,
      mode: this.mode,
      hero: this.player?.heroId ?? this.adventureHero,
      job: this.jobId,
    } as Parameters<typeof submitScore>[0])
    this.registry.set('lastRank', rank)
  }

  private persistSave() {
    // Mabar JANGAN nyentuh save. Progres co-op sengaja ga permanen (tiap
    // ronde mulai dari nol), dan kalau ditulis ke sini dia bakal nimpa save
    // adventure solo — level & gold single player ikut berubah gara-gara mabar.
    if (this.netRole !== null) return
    saveGame(this.buildSave())
  }

  // XP + levelup
  private addXp(amount: number) {
    this.xp += amount
    const newLevel = levelFromXp(this.xp)
    if (newLevel > this.level) {
      const levelsGained = newLevel - this.level
      this.level = newLevel
      // +2 stat point per level buat alokasi manual (STR/AGI/LUCK/VIT)
      this.statPoints += levelsGained * 2
      // Level up: hitung ulang lewat rumus resmi, baru restore penuh.
      // BUG lama: maxHp/damage di-reset ke `baseMaxHp`/`baseDamage` (= angka mentah
      // dari HEROES, 5 HP & 1 dmg), jadi bonus job/VIT/STR/senjata ilang semua —
      // naik level malah bikin hero LEBIH LEMAH.
      this.applyStatsToHeroes()
      this.heroes.forEach((h) => {
        h.hp = h.maxHp
      })
      // Level baru = HP & damage baru. Host harus tau, dia yang autoritatif
      this.kirimProfilKeHost()
      this.updateHpUI()
      // Efek: burst kuning + teks + suara
      const ft = this.add
        .text(this.player.x, this.player.y - 40, `LEVEL UP! Lv.${newLevel} 💪`, {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: `${this.fs(0.06, 0.03)}px`,
          color: '#ffd93d',
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(70)
      this.tweens.add({ targets: ft, y: ft.y - 40, alpha: 0, duration: 1200, onComplete: () => ft.destroy() })
      for (let i = 0; i < 10; i++) {
        const p = this.add.circle(this.player.x, this.player.y, 3, 0xffd93d, 1).setDepth(70)
        this.tweens.add({
          targets: p,
          x: p.x + Phaser.Math.Between(-40, 40),
          y: p.y + Phaser.Math.Between(-40, 40),
          alpha: 0,
          scale: 0.3,
          duration: 600,
          onComplete: () => p.destroy(),
        })
      }
      this.sound.play('levelup')
      this.persistSave()
    }
  }

  // Teks melayang — buat loot/xp feedback singkat
  // Floating damage text — scale punch elastis (0.6 → 1.15 → 1), crit lebih besar + kuning
  private showFloatingText(x: number, y: number, text: string, color: string, crit = false) {
    const size = Math.max(12, this.fs(0.035, 0.018)) * (crit ? 1.5 : 1)
    const t = this.add
      .text(x, y, text, {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${size}px`,
        color: crit ? '#ffd93d' : color,
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(70)
    // Scale punch — pop elastis
    t.setScale(0.6)
    this.tweens.add({
      targets: t,
      scale: 1.15,
      duration: 90,
      ease: 'Quad.easeOut',
    })
    this.tweens.add({
      targets: t,
      scale: 1,
      delay: 90,
      duration: 120,
      ease: 'Quad.easeInOut',
    })
    this.tweens.add({
      targets: t,
      y: t.y - 34,
      alpha: 0,
      delay: 120,
      duration: 780,
      ease: 'Quad.easeOut',
      onComplete: () => t.destroy(),
    })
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
    const panelW = 190 * s
    const panelH = 82 * s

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

    // ===== Baris ikon efek =====
    // Ditaruh persis di bawah panel HUD. Maksimal 6 slot — lebih dari itu
    // barisnya lebih panjang dari panelnya sendiri dan malah berantakan.
    this.hudEfekY = y + panelH + 8 * s
    this.slotEfek = []
    for (let i = 0; i < 6; i++) {
      const sx = x + 6 * s + i * 26 * s
      const ikon = this.add
        .image(sx + 10 * s, this.hudEfekY + 10 * s, iconKey('efek_jaring'))
        .setScrollFactor(0)
        .setDepth(97)
        .setScale((20 * s) / ICON)
        .setVisible(false)
      const bar = this.add.graphics().setScrollFactor(0).setDepth(97).setVisible(false)
      this.slotEfek.push({ ikon, bar })
    }

    // Slot weapon icon
    const iconX = this.hudBar.x
    const iconY = this.hudBar.y + this.hudBar.h + 8 * s
    const iconS = 24 * s
    panel.fillStyle(0x1a1a2e, 1)
    panel.fillRoundedRect(iconX, iconY, iconS, iconS, 6)
    panel.lineStyle(1.5, 0xffffff, 0.2)
    panel.strokeRoundedRect(iconX, iconY, iconS, iconS, 6)

    // Ikon senjata: pakai SPRITE senjatanya sendiri (udah di-generate di
    // art/weapons), bukan emoji — jadi ikonnya persis benda yang dipegang
    const weapon = WEAPONS[this.weaponKey]
    const wIcon = weaponIconKey(this.weaponKey)
    if (this.textures.exists(wIcon)) {
      const tex = this.textures.get(wIcon).getSourceImage()
      this.add
        .image(iconX + iconS / 2, iconY + iconS / 2, wIcon)
        .setScale((iconS * 0.8) / Math.max(1, tex.width))
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(96)
    }

    this.add
      .text(iconX + iconS + 8 * s, iconY + 1 * s, weapon.name, {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${13 * s}px`,
        color: '#e8e8f0',
        fontStyle: 'bold',
      })
      .setScrollFactor(0)
      .setDepth(96)

    this.add
      .text(iconX + iconS + 8 * s, iconY + 14 * s, `Bab ${this.chapter + 1}`, {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${11 * s}px`,
        color: '#9a9ab0',
      })
      .setScrollFactor(0)
      .setDepth(96)

    // XP bar + gold — di bawah weapon info
    const xpY = iconY + iconS + 8 * s
    panel.fillStyle(0x000000, 0.65)
    panel.fillRoundedRect(iconX, xpY, panelW - 24 * s, 7 * s, 4)
    this.hudXpBar = this.add.graphics().setScrollFactor(0).setDepth(96)
    this.hudGoldText = this.add
      .text(iconX + panelW - 24 * s, xpY - 2 * s, `Lv.${this.level}  💰${this.gold}`, {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${11 * s}px`,
        color: '#ffd93d',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(96)
      .setInteractive({ useHandCursor: true })
    // Tap level → buka panel alokasi stat (mobile friendly)
    this.hudGoldText.on('pointerdown', () => this.openStats())

    this.updateHudHp()
  }

  // Gambar ulang HP bar utama (warna berubah: hijau → kuning → merah)
  // Pakai _hudHpDisplay — nilai lerp, jadi bar drain halus ga lompat
  // Gambar baris efek: ikon + sisa durasi. Debuff dikasih bingkai merah,
  // buff hijau — jadi bahaya kebaca duluan tanpa perlu baca namanya.
  private updateHudEfek() {
    const s = this.uiScale
    const kantong = (this.player?.getData('efek') as KantongEfek) ?? {}
    const aktif = efekAktif(kantong, this.time.now)
    // Debuff dulu — yang bahaya harus kelihatan paling kiri
    aktif.sort((a, b) => Number(EFEK[a].buff) - Number(EFEK[b].buff))

    this.slotEfek.forEach((slot, i) => {
      const id = aktif[i]
      if (!id) {
        slot.ikon.setVisible(false)
        slot.bar.setVisible(false).clear()
        return
      }
      const spec = EFEK[id]
      const sisa = Math.max(0, (kantong[id] ?? 0) - this.time.now)
      const rasio = Phaser.Math.Clamp(sisa / spec.durasiDefault, 0, 1)
      const x = 10 * s + 6 * s + i * 26 * s
      const yTop = this.hudEfekY

      slot.ikon.setTexture(iconKey(`efek_${id}`)).setVisible(true)
      slot.bar.setVisible(true).clear()
      // Kotak latar + bingkai warna sesuai jenis
      slot.bar.fillStyle(0x0f0f1a, 0.82)
      slot.bar.fillRoundedRect(x, yTop, 20 * s, 20 * s, 5)
      slot.bar.lineStyle(1.5, spec.buff ? 0x5ada6a : 0xff6b6b, 0.9)
      slot.bar.strokeRoundedRect(x, yTop, 20 * s, 20 * s, 5)
      // Sisa durasi — batang tipis di bawah ikon
      slot.bar.fillStyle(Number(spec.warna.replace('#', '0x')), 1)
      slot.bar.fillRect(x + 2 * s, yTop + 21 * s, (16 * s) * rasio, 2.5 * s)
    })
  }

  private updateHudHp() {
    const actual = Phaser.Math.Clamp(this.player.hp / this.player.maxHp, 0, 1)
    // Lerp display → actual (cepet kena damage, pelan pas regen — natural)
    this._hudHpDisplay += (actual - this._hudHpDisplay) * 0.15
    if (Math.abs(actual - this._hudHpDisplay) < 0.005) this._hudHpDisplay = actual
    const pct = this._hudHpDisplay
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
    // XP bar
    this.hudXpBar.clear()
    const need = xpForLevel(this.level)
    const xpPct = Phaser.Math.Clamp(this.xp / need, 0, 1)
    const xpY = y + h + 42 * this.uiScale
    this.hudXpBar.fillStyle(0x9b59b6, 1)
    this.hudXpBar.fillRoundedRect(x, xpY, w * xpPct, 7 * this.uiScale, 4)
    // Gold + level text — refresh tiap update
    if (this.hudGoldText) {
      const pts = this.statPoints > 0 ? `  ⭐${this.statPoints}` : ''
      this.hudGoldText.setText(`Lv.${this.level}${pts}  💰${this.gold}`)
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
    const baseScale = this.joystickBase.scale
    const knobScale = this.joystickKnob.scale

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      // Floating joystick: area kiri 50% layar (portrait sempit) → joystick pindah ke titik sentuh
      if (pointer.x < this.scale.width * 0.5) {
        this.joystickActive = true
        this.joystickPointerId = pointer.id
        this.joystickBase.setPosition(pointer.x, pointer.y).setAlpha(1)
        this.joystickKnob.setPosition(pointer.x, pointer.y).setAlpha(1)
        // Glow — aktif kelihatan hidup
        this.tweens.add({ targets: this.joystickBase, scale: baseScale * 1.12, duration: 120, ease: 'Quad.easeOut' })
        this.tweens.add({ targets: this.joystickKnob, scale: knobScale * 1.12, duration: 120, ease: 'Quad.easeOut' })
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
      // Deadzone 10% — tengah = 0, ga drift
      const dead = max * 0.1
      if (len < dead) {
        this.moveVec.x = 0
        this.moveVec.y = 0
      } else {
        this.moveVec.x = nx / max
        this.moveVec.y = ny / max
      }
      this.targetMoveVec.x = this.moveVec.x
      this.targetMoveVec.y = this.moveVec.y
    })

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joystickPointerId) return
      this.joystickActive = false
      this.joystickPointerId = null
      this.moveVec.x = 0
      this.moveVec.y = 0
      this.targetMoveVec.x = 0
      this.targetMoveVec.y = 0
      // Reset ke home (kiri-bawah) — knob tween pulang halus, redup lagi
      this.tweens.add({ targets: this.joystickKnob, x: homeX, y: homeY, alpha: 0.5, scale: knobScale, duration: 120, ease: 'Quad.easeOut' })
      this.tweens.add({ targets: this.joystickBase, x: homeX, y: homeY, alpha: 0.5, scale: baseScale, duration: 120, ease: 'Quad.easeOut' })
    })
  }

  private setupAttackButton() {
    const btn = document.getElementById('attack-btn')
    if (!btn) return
    // Attack uda otomatis — tombol ini buka panel alokasi stat (mobile friendly)
    const onDown = () => {
      btn.classList.add('pressed')
      this.openStats()
    }
    const onUp = () => btn.classList.remove('pressed')
    this.onAttackBtnDown = onDown
    this.onAttackBtnUp = onUp
    btn.addEventListener('pointerdown', onDown)
    btn.addEventListener('pointerup', onUp)
  }

  // Bikin satu musuh dari spec. Dipakai spawn awal, mini boss, boss, dan
  // minion yang dipanggil boss di tengah pertarungan.
  // Seberapa jauh pemain sudah masuk: floor di adventure, bab+1 di story.
  // Satu angka ini yang nyetir semua penskalaan musuh — dulu ada dua
  // (hpLevel & dmgLevel) dengan rumus beda, gampang melenceng sendiri-sendiri.
  private kedalaman(): number {
    return this.mode === 'adventure' ? Math.max(1, this.floor) : this.chapter + 1
  }

  private buatMusuh(spec: EnemySpec, x: number, y: number, kedalaman: number): ZombieObj {
    const boss = spec.tier === 'boss'
    const scale = DISPLAY_TILE / (boss ? 96 : 48)
    const z = this.physics.add.sprite(x, y, spec.key) as ZombieObj
    z.setScale(scale)
    z.id = this.nextZombieId++
    z.setData('baseScale', scale)
    z.setData('animPhase', Math.random())
    z.setData('spec', spec.key)
    z.setCollideWorldBounds(true)
    ;(z.body as Phaser.Physics.Arcade.Body).setSize(spec.bodySize, spec.bodySize)

    // ===== Penskalaan musuh =====
    // Disetel ulang bareng level tanpa batas. Rumus lama numpuk dua tahap
    // (bonus tier + pengali floor 10%) dan hasilnya melenceng di dua ujung:
    // floor awal musuh mati SEKALI pukul, floor dalam butuh 10 pukulan.
    //
    // Sekarang satu rumus linear per kedalaman, dikali bobot tier.
    //
    // Konstanta dasarnya kecil (8) dan pertumbuhan per-lantai yang gede (3.56)
    // — bukan sebaliknya. Versi sebelumnya pakai dasar 34 dan itu bikin lantai
    // awal brutal buat build lemah: simulasinya cuma nguji Fighter (damage 10),
    // padahal Archer level 1 cuma damage 3 alias 14 pukulan per zombie biasa.
    // Yang bikin lantai dalam terasa berat mestinya kedalaman, bukan pajak
    // rata yang paling nyakitin justru pemain baru.
    //
    // Dicek lintas 9 kombinasi hero x job, floor 1-60:
    //   common 2-5 pukulan | elite 3-9 | mini 7-20 | boss 12-31
    //   hero mati setelah kena 19x (floor awal) turun ke 9x (floor dalam)
    // Jadi tekanannya naik pelan, bukan datar (monoton) dan bukan meledak.
    const bobotTier = spec.tier === 'common' ? 1 : spec.tier === 'elite' ? 1.8 : spec.tier === 'mini' ? 4 : 6
    z.hp = Math.round((spec.hp * 2 + 8 + kedalaman * 3.56) * bobotTier)
    z.maxHp = z.hp
    z.speed = Phaser.Math.Between(spec.speed[0], spec.speed[1])
    z.damage = spec.damage + Math.round(kedalaman * 0.9)
    z.xp = spec.xp
    z.gold = Phaser.Math.Between(spec.gold[0], spec.gold[1])
    z.setData('atkType', spec.atkType ?? 'melee')
    z.setData('atkRange', spec.atkRange ?? 0)
    z.setData('atkCd', spec.atkCd ?? 0)
    z.setData('atkTimer', 0)
    z.setData('trait', spec.trait ?? '')
    z.setData('tier', spec.tier)

    if (this.mode === 'adventure' && this.floor > 1) {
      // Kecepatan DIBATASI 1,6x. Dulu +4% per floor tanpa batas — di floor 60
      // musuh biasa lari 250 px/detik sementara hero cuma 178, jadi ga bisa
      // kabur sama sekali dan yang tersisa cuma nunggu mati.
      const lajuMaks = Math.min(1.6, 1 + (this.floor - 1) * 0.02)
      z.speed = Math.round(z.speed * lajuMaks)
      z.xp = Math.round(z.xp * (1 + (this.floor - 1) * 0.06))
      z.gold = Math.round(z.gold * (1 + (this.floor - 1) * 0.09))
    }

    z.isBoss = boss
    z.setDepth(boss ? 6 : spec.tier === 'mini' ? 6 : 5)
    z.setAlpha(spec.alpha ?? 1)
    z.setData('barW', spec.barW)
    z.setFrame(Math.floor(Math.random() * 4))

    // Label nama. Boss & mini dikasih warna beda biar langsung kebaca "ini
    // bukan musuh biasa" tanpa perlu emoji.
    const warna = boss ? '#ff6b6b' : spec.tier === 'mini' ? '#ff9f4d' : spec.tier === 'elite' ? '#c9a7ff' : '#ffd93d'
    const label = boss ? spec.name : spec.tier === 'mini' ? `★ ${spec.name}` : spec.name
    const nameText = this.add
      .text(x, y - DISPLAY_TILE - (boss ? 20 : 14), label, {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: boss ? '14px' : spec.tier === 'mini' ? '12px' : '11px',
        color: warna,
        stroke: '#000000',
        strokeThickness: boss ? 4 : 3,
      })
      .setOrigin(0.5)
      .setDepth(56)
      .setAlpha(spec.alpha ?? 1)
    z.setData('zName', nameText)

    if (boss) {
      const bar = this.add.graphics().setScrollFactor(0).setDepth(99)
      z.setData('bossBar', bar)
    } else {
      const bar = this.add.graphics().setDepth(55)
      z.setData('zBar', bar)
      this.zombieBars.push(bar)
    }
    return z
  }

  // Banner nama area pas masuk floor — pemain jadi tau kenapa musuhnya
  // ganti rupa, dan bisa nebak bossnya siapa.
  private tampilkanBannerArea() {
    const nama = TEMA_NAMA[this.tema]
    const sub = this.mode === 'adventure' ? `Lantai ${this.floor}` : `Bab ${this.chapter}`
    const cx = this.scale.width / 2
    const cy = this.scale.height * 0.22
    const judul = this.add
      .text(cx, cy, nama.toUpperCase(), {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${this.fs(0.07, 0.038)}px`,
        color: '#ffd93d',
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(120)
    const kecil = this.add
      .text(cx, cy + this.fs(0.05, 0.028), sub, {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${this.fs(0.035, 0.02)}px`,
        color: '#e8e8f0',
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(120)
    for (const t of [judul, kecil]) {
      t.setAlpha(0)
      this.tweens.add({ targets: t, alpha: 1, duration: 260, yoyo: true, hold: 1200, onComplete: () => t.destroy() })
    }
  }

  // Boss ber-trait 'summon' manggil minion. Dibatasi 3 detik sekali dan
  // maksimal 6 minion hidup — kalau tidak, floor dalam bisa nambah puluhan
  // musuh per menit dan FPS-nya ambruk.
  private panggilMinion(boss: ZombieObj) {
    const next = (boss.getData('summonNext') as number) ?? 0
    if (this.time.now < next) return
    boss.setData('summonNext', this.time.now + 3000)
    const hidup = this.zombies.filter((z) => z.getData('dariBoss')).length
    if (hidup >= 6) return
    const jumlah = Phaser.Math.Between(2, 3)
    for (let i = 0; i < jumlah; i++) {
      const key = MINION_KEYS[Math.floor(Math.random() * MINION_KEYS.length)]
      const spec = ENEMY_BY_KEY[key]
      if (!spec) continue
      const a = Math.random() * Math.PI * 2
      const r = Phaser.Math.Between(40, 80)
      const m = this.buatMusuh(spec, boss.x + Math.cos(a) * r, boss.y + Math.sin(a) * r, this.kedalaman())
      m.setData('dariBoss', true)
      // Minion lebih tipis dari musuh biasa — mereka gangguan, bukan tembok
      m.hp = Math.max(1, Math.round(m.hp * 0.55))
      m.maxHp = m.hp
      this.zombies.push(m)
      // Kepulan pas muncul
      const puff = this.add.circle(m.x, m.y, 8, 0x9b5fd0, 0.7).setDepth(6)
      this.tweens.add({ targets: puff, scale: 2.2, alpha: 0, duration: 320, onComplete: () => puff.destroy() })
    }
  }

  private spawnZombies(chapter: number) {
    // Adventure: dulu `7 + floor` — floor 1 langsung setara bab 8 (bab terakhir),
    // padahal pemain mulai level 1, solo, tanpa armor. Sekarang dipisah:
    // - varietyChapter = jenis musuh apa aja yang muncul (naik pelan)
    // - powerLevel     = seberapa kuat statnya (mulai dari 0)
    const varietyChapter = this.mode === 'adventure' ? Math.min(12, 2 + Math.floor(this.floor / 1.5)) : chapter
    const kedalaman = this.kedalaman()
    const count = this.mode === 'adventure' ? Math.min(90, 14 + this.floor * 5) : 8 + chapter * 4
    const bossAt = 7

    // Tema map nentuin daftar musuhnya — kuburan ga ada monyet, hutan ga ada
    // zombie polisi, dst. Ini yang bikin tiap floor kerasa beda tempat.
    const tema = this.tema

    const adventureBoss = this.mode === 'adventure' && this.floor > 0 && this.floor % ADVENTURE_BOSS_EVERY === 0
    // Mini boss di tengah-tengah antar boss: boss tiap 5 floor → mini di
    // floor 3, 8, 13, ... Jadi ga pernah barengan sama boss.
    const setengah = Math.floor(ADVENTURE_BOSS_EVERY / 2)
    const adventureMini =
      this.mode === 'adventure' && this.floor >= 3 && this.floor % ADVENTURE_BOSS_EVERY === setengah

    const umum = kandidatSpawn(tema, varietyChapter, 'common')
    const elite = kandidatSpawn(tema, varietyChapter, 'elite')
    // Jatah elite naik pelan: floor 1-3 hampir ga ada, floor 12+ sekitar 1 dari 4.
    const peluangElite = elite.length === 0 ? 0 : Math.min(0.26, Math.max(0, (varietyChapter - 3) * 0.03))

    const pilih = (daftar: EnemySpec[]): EnemySpec => {
      const total = daftar.reduce((s, t) => s + t.weight, 0)
      let roll = Math.random() * total
      for (const t of daftar) {
        roll -= t.weight
        if (roll <= 0) return t
      }
      return daftar[0]
    }

    const titikJalan = (): { x: number; y: number } => {
      let tx = 0
      let ty = 0
      let tries = 0
      do {
        tx = Phaser.Math.Between(1, this.mapCols - 2)
        ty = Phaser.Math.Between(1, this.mapRows - 2)
        tries++
      } while (!this.isRoadTile(tx, ty) && tries < 50)
      return { x: tx * DISPLAY_TILE + DISPLAY_TILE / 2, y: ty * DISPLAY_TILE + DISPLAY_TILE / 2 }
    }

    const spawnOne = (): ZombieObj => {
      const p = titikJalan()
      const pakaiElite = elite.length > 0 && Math.random() < peluangElite
      const spec = pilih(pakaiElite ? elite : umum.length ? umum : elite)
      return this.buatMusuh(spec, p.x, p.y, kedalaman)
    }

    // Swarm ikut floor: dulu 45% flat, jadi floor 1 langsung ~90 musuh buat
    // hero level 1. Sekarang mulai 15% dan penuh di floor 7+.
    const swarmChance = Math.min(0.45, 0.1 + this.floor * 0.05)
    for (let i = 0; i < count; i++) {
      const z = spawnOne()
      this.zombies.push(z)
      // Swarm: rombongan 4-7 musuh kecil di sekitar — efek rombongan lebah
      if (Math.random() < swarmChance && this.mode === 'adventure') {
        const swarmSize = Phaser.Math.Between(4, 7)
        for (let s = 0; s < swarmSize; s++) {
          const zz = spawnOne()
          zz.x = z.x + Phaser.Math.Between(-70, 70)
          zz.y = z.y + Phaser.Math.Between(-70, 70)
          zz.hp = Math.max(1, Math.floor(z.hp / 2))
          zz.maxHp = zz.hp
          this.zombies.push(zz)
        }
      }
    }

    // ---- Mini boss ----
    // Ditaruh agak jauh dari exit (beda sama boss) supaya ketemunya di
    // tengah jalan, bukan pas mau keluar.
    if (adventureMini) {
      const spec = miniUntukTema(tema, Math.random)
      const p = titikJalan()
      const mini = this.buatMusuh(spec, p.x, p.y, kedalaman)
      this.zombies.push(mini)
    }

    // ---- Boss ----
    // Bossnya ikut tema, bukan selalu Raja Zombie: Kampung=Genderuwo,
    // Kuburan=Kunti, Hutan=Buta Ijo, Goa=Leak, Kota=Raja Zombie.
    if (chapter === bossAt || adventureBoss) {
      const spec = bossUntukTema(tema)
      // HP/damage boss ga di-override lagi di sini — bobot tier 'boss' di
      // buatMusuh udah ngurus (≈30-49 pukulan). Yang tetap di-boost cuma
      // hadiahnya, biar ngalahin boss kerasa berbayar.
      const z = this.buatMusuh(spec, this.exitPoint.x, this.exitPoint.y - DISPLAY_TILE, kedalaman)
      z.xp = this.mode === 'adventure' ? spec.xp + this.floor * 20 : spec.xp
      z.gold = this.mode === 'adventure' ? spec.gold[0] + this.floor * 5 : spec.gold[0]
      this.zombies.push(z)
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

  // Auto-attack: cari musuh terdekat dalam range tiap hero, serang sesuai cooldown.
  // Melee → slash di posisi musuh; Ranged (archer) → tembak panah.
  private autoAttack() {
    const now = this.time.now
    for (const h of this.heroes) {
      // Client: semua hero render snapshot — ga hitung damage (host autoritatif).
      // Host: proses SEMUA hero (player + remote co-op) — auto-attack otomatis.
      if (this.netRole === 'client') continue
      // Efek status ikut ngatur tempo & kekuatan serangan:
      //   gesit  -> cooldown 0,78x  | gemetar -> cooldown 1,5x
      //   garang -> damage 1,35x    | lemah   -> damage 0,65x
      const efek = this.efekHero(h)
      const atkCd = ((h.getData('attackCd') as number) ?? 700) * efek.cooldown
      const atkTimer = (h.getData('attackTimer') as number) ?? 0
      if (now < atkTimer) continue

      // Musuh terdekat
      let nearest: ZombieObj | null = null
      let bestD = Infinity
      const range = (h.getData('attackRange') as number) ?? 48
      for (const z of this.zombies) {
        const d = Phaser.Math.Distance.Between(h.x, h.y, z.x, z.y)
        if (d < bestD) {
          bestD = d
          nearest = z
        }
      }
      if (!nearest || bestD > range + DISPLAY_TILE * 0.6) continue

      h.setData('attackTimer', now + atkCd)
      const atkType = h.getData('attackType') as string
      const dmg = Math.max(1, Math.round(((h.getData('attackDamage') as number) ?? h.damage) * efek.damage))
      const aoe = (h.getData('aoe') as number) ?? 1
      const crit = Math.random() * 100 < ((h.getData('critChance') as number) ?? 5)
      const finalDmg = crit ? dmg * 2 : dmg

      // Hadap ke musuh waktu nyerang — dulu arah badan cuma ikut gerak, jadi
      // bisa nebas ke kiri sambil ngadep bawah
      const aimAng = Phaser.Math.Angle.Between(h.x, h.y, nearest.x, nearest.y)
      h.lastDir = this.dirFromAngle(aimAng)
      // State animasi senjata — dibaca updateWeaponSprite() tiap frame.
      // Melee = ayunan busur, ranged = bidik + sentak mundur.
      h.setData('atkAnim', {
        t0: now,
        dur: atkType === 'ranged' ? 220 : 200,
        ang: aimAng,
        kind: atkType === 'ranged' ? 'aim' : 'swing',
      })

      if (atkType === 'ranged') {
        this.fireArrow(h, nearest, finalDmg)
      } else if (aoe > 1) {
        // Assassin cleave — target utama + musuh terdekat lain dalam radius 80px dari target
        const targets: ZombieObj[] = [nearest]
        for (const z of this.zombies) {
          if (z === nearest || !z.active) continue
          const dz = Phaser.Math.Distance.Between(nearest.x, nearest.y, z.x, z.y)
          if (dz <= 80 && targets.length < aoe) targets.push(z)
        }
        this.meleeStrike(h, targets, finalDmg, crit)
      } else {
        this.meleeStrike(h, [nearest], finalDmg, crit)
      }
    }
  }

  // Projectile ranged — keluar dari MONCONG senjata (bukan tengah badan),
  // bentuknya ikut senjata yang dipegang: senpi nembak peluru + kilatan
  // moncong, selainnya melesatkan panah.
  private fireArrow(h: HeroObj, target: ZombieObj, dmg: number) {
    const ang = Phaser.Math.Angle.Between(h.x, h.y, target.x, target.y)
    // Ujung senjata: hero + panjang senjata ke arah bidik
    const muzzleX = h.x + Math.cos(ang) * 30
    const muzzleY = h.y + Math.sin(ang) * 30
    // Senjata hero YANG NEMBAK — bukan senjata host. Tiap pemain bawa
    // senjatanya sendiri di co-op.
    const wKey = this.senjataProfil(this.heroProfile(h))
    const isGun = wKey === 'police' || wKey === 'shotgun'

    if (isGun) {
      // Kilatan moncong — kuning terang, cepat hilang
      const flash = this.add.circle(muzzleX, muzzleY, 7, 0xfff2a8, 0.9).setDepth(9)
      const flash2 = this.add.circle(muzzleX, muzzleY, 3.5, 0xffffff, 1).setDepth(9)
      this.tweens.add({
        targets: [flash, flash2],
        scale: 0.2,
        alpha: 0,
        duration: 90,
        onComplete: () => {
          flash.destroy()
          flash2.destroy()
        },
      })
      // Asap tipis
      const smoke = this.add.circle(muzzleX, muzzleY, 5, 0xb0b0b8, 0.35).setDepth(8)
      this.tweens.add({
        targets: smoke,
        x: muzzleX + Math.cos(ang) * 14,
        y: muzzleY + Math.sin(ang) * 14,
        scale: 1.8,
        alpha: 0,
        duration: 260,
        onComplete: () => smoke.destroy(),
      })
    }

    // Peluru = garis pendek terang; panah = batang kayu + mata panah
    const proj = this.add.container(muzzleX, muzzleY).setDepth(7)
    if (isGun) {
      proj.add(this.add.rectangle(0, 0, 9, 2, 0xfff2a8, 1))
      proj.add(this.add.rectangle(-5, 0, 5, 1, 0xffd93d, 0.7))
    } else {
      proj.add(this.add.rectangle(-2, 0, 12, 2, 0x8b5a2b, 1))
      proj.add(this.add.rectangle(5, 0, 4, 3, 0xc8ccd4, 1))
      proj.add(this.add.rectangle(-7, 0, 3, 4, 0xe8e8e8, 0.9))
    }
    proj.setRotation(ang)

    const dist = Phaser.Math.Distance.Between(muzzleX, muzzleY, target.x, target.y)
    this.tweens.add({
      targets: proj,
      x: target.x,
      y: target.y,
      duration: Math.max(70, (dist / (isGun ? 900 : 520)) * 1000),
      ease: 'Linear',
      onComplete: () => {
        proj.destroy()
        if (!target.active) return
        this.applyDamage(target, dmg)
        // Crit warna beda
        if (dmg > (h.getData('attackDamage') as number)) {
          this.showFloatingText(target.x, target.y - 20, 'CRIT!', '#ff6b6b', true)
        }
      },
    })
  }

  // Slash melee — wedge sweep di arah target. Multi-target untuk cleave (assassin)
  private meleeStrike(h: HeroObj, targets: ZombieObj[], dmg: number, crit: boolean, hanyaVisual = false) {
    const primary = targets[0]
    if (!primary || !primary.active) return
    const ang = Phaser.Math.Angle.Between(h.x, h.y, primary.x, primary.y)
    const attackX = h.x + Math.cos(ang) * 20
    const attackY = h.y + Math.sin(ang) * 20
    const slash = this.add.graphics().setDepth(8)
    const wide = targets.length > 1
    // Warna jejak ikut senjata (katana biru es, bat oranye, dst)
    const wKey = this.senjataProfil(this.heroProfile(h))
    const trail = Phaser.Display.Color.HexStringToColor(WEAPON_TRAIL[wKey] ?? '#ffe66d').color
    // Senjata api dipakai MUKUL (job melee pegang pistol/shotgun): busurnya
    // pendek & tumpul — gebukan, bukan tebasan panjang. Peluru ga keluar
    // karena tipe serangan ditentukan job, bukan senjata.
    const blunt = wKey === 'police' || wKey === 'shotgun'
    const spread = blunt ? 0.42 : wide ? 1.1 : 0.8
    const reach0 = blunt ? 20 : wide ? 40 : 26
    const reach1 = blunt ? 26 : wide ? 48 : 34
    const sweep = { a0: ang - spread, a1: ang + spread, rad: reach0 }
    const draw = () => {
      slash.clear()
      slash.fillStyle(trail, blunt ? 0.35 : wide ? 0.45 : 0.55)
      slash.slice(attackX, attackY, sweep.rad, sweep.a0, sweep.a1, false)
      slash.fillPath()
      slash.lineStyle(2, 0xffffff, blunt ? 0.3 : 0.5)
      slash.slice(attackX, attackY, sweep.rad, sweep.a0, sweep.a1, false)
      slash.strokePath()
    }
    draw()
    // Lunge — hero dorong 5px ke arah target, balik halus (impact kerasa)
    const lungeFromX = h.x
    const lungeFromY = h.y
    this.tweens.add({
      targets: h,
      x: h.x + Math.cos(ang) * 5,
      y: h.y + Math.sin(ang) * 5,
      duration: 80,
      ease: 'Quad.easeOut',
      yoyo: true,
      onComplete: () => h.setPosition(lungeFromX, lungeFromY),
    })
    this.tweens.add({
      targets: sweep,
      a0: ang + spread,
      a1: ang + spread * (blunt ? 2.2 : 3),
      rad: reach1,
      duration: blunt ? 90 : 120,
      ease: 'Quad.easeOut',
      onUpdate: draw,
      onComplete: () => slash.destroy(),
    })
    if (hanyaVisual) return
    this.time.delayedCall(60, () => {
      targets.forEach((t) => {
        if (!t.active) return
        const d = Phaser.Math.Distance.Between(attackX, attackY, t.x, t.y)
        if (d > 64) return
        this.applyDamage(t, dmg)
        if (crit) this.showFloatingText(t.x, t.y - 20, 'CRIT!', '#ff6b6b', true)
      })
    })
  }

  // Damage ke zombie + semua efek (flash, knockback, death, loot)
  private applyDamage(z: ZombieObj, dmg: number) {
    z.hp -= dmg
    z.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)
    this.time.delayedCall(80, () => z.clearTint())
    const kbAngle = Phaser.Math.Angle.Between(this.player.x, this.player.y, z.x, z.y)
    z.setVelocity(Math.cos(kbAngle) * 150, Math.sin(kbAngle) * 150)
    z.setData('kbUntil', this.time.now + 120)
    const baseScale = (z.getData('baseScale') as number) ?? z.scale
    this.tweens.add({
      targets: z,
      scale: baseScale * 1.12,
      duration: 40,
      yoyo: true,
      onComplete: () => z.setScale(baseScale),
    })
    for (let i = 0; i < 3; i++) {
      const spark = this.add.circle(z.x, z.y, 3, 0xffe66d, 0.9).setDepth(7)
      this.tweens.add({
        targets: spark,
        x: z.x + Phaser.Math.Between(-16, 16),
        y: z.y + Phaser.Math.Between(-16, 16),
        alpha: 0,
        scale: 0.4,
        duration: 200,
        onComplete: () => spark.destroy(),
      })
    }
    // Jerangkong & Tengkorak Ksatria bangkit SEKALI: HP-nya balik separuh,
    // sempat ambruk sebentar dulu biar kebaca "loh, bangun lagi".
    if (z.hp <= 0 && z.getData('trait') === 'revive' && !z.getData('sudahBangkit')) {
      z.setData('sudahBangkit', true)
      z.hp = Math.max(1, Math.round(z.maxHp * 0.5))
      z.setVelocity(0, 0)
      z.setData('kbUntil', this.time.now + 700)
      z.setAlpha(0.35)
      this.tweens.add({ targets: z, alpha: 1, duration: 700 })
      this.showFloatingText(z.x, z.y - 20, 'BANGKIT!', '#e8e4d6')
      const cincin = this.add.circle(z.x, z.y + 10, 6, 0xe8e4d6, 0.5).setDepth(4)
      this.tweens.add({ targets: cincin, scale: 3, alpha: 0, duration: 600, onComplete: () => cincin.destroy() })
      return
    }
    if (z.hp <= 0) {
      const zbar = z.getData('zBar') as Phaser.GameObjects.Graphics | undefined
      if (zbar) {
        zbar.destroy()
        this.zombieBars = this.zombieBars.filter((b) => b !== zbar)
      }
      const zn = z.getData('zName') as Phaser.GameObjects.Text | undefined
      if (zn) zn.destroy()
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
      this.kills++
      if (z.xp) this.addXp(z.xp)
      // Jumlah SPRITE koin dibatasi 8 (total gold tetap utuh, lihat bagiKoin).
      // Host & client harus dapat pembagian yang sama biar id-nya sinkron.
      const g = z.gold ?? 0
      const bagi = bagiKoin(g)
      // Id koin dialokasikan berurutan biar host & client nunjuk koin yang sama
      const coin0 = this.nextCoinId
      this.nextCoinId += bagi.count
      if (bagi.count > 0) {
        this.coins.push(...dropCoins(this, px, py, bagi.count, coin0, bagi.per, bagi.lebih))
        this.sound.play('coin')
      }
      // Kabari client: musuh mati di sini, jatuhkan koin yang sama.
      // Event 'kill' udah didefinisikan di types.ts tapi TIDAK PERNAH dikirim
      // — makanya di client ga ada koin, ga ada angka XP, ga ada apa-apa.
      if (this.netRole === 'host') {
        this.netEvents.push({
          kind: 'kill', zombieId: z.id, gold: g, xp: z.xp ?? 0,
          ownerId: 0, x: px, y: py, coin0,
        })
      }
      this.sound.play('hit', { volume: 0.5 })
      this.persistSave()
    }
  }

  // Ambil item, buka peti, pungut koin. Dipisah jadi method sendiri karena
  // client `return` lebih awal di updateHeroes() — akibatnya dulu client ga
  // pernah bisa mungut koin/item sama sekali (kodenya ada di bawah return).
  // Ada musuh dalam radius r? Host pakai this.zombies, client pakai salinan
  // lokalnya. Dipakai buat nge-gate panel NPC.
  private musuhDalamRadius(r: number): boolean {
    const daftar = this.zombies.length ? this.zombies : this.clientZombies
    return daftar.some(
      (z) => z.active && Phaser.Math.Distance.Between(z.x, z.y, this.player.x, this.player.y) < r
    )
  }

  private updatePickups(adaMusuhDekat: boolean) {
    // Item pickup: overlap dengan hero → heal +1 semua party
    this.items = this.items.filter((item) => {
      if (!item.active) return false
      for (const h of this.heroes) {
        const d = Phaser.Math.Distance.Between(item.x, item.y, h.x, h.y)
        if (d < DISPLAY_TILE * 0.7) {
          const name = item.getData('itemType') as string
          const healAmt = (item.getData('heal') as number) ?? 1
          // Co-op: kasih tau client item nomor berapa yang hilang
          if (this.netRole === 'host') {
            this.netEvents.push({ kind: 'item', idx: (item.getData('idx') as number) ?? -1 })
          }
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
              fontFamily: '"Pixelify Sans", sans-serif',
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
    // Chest pickup — deket player → buka → loot random (gold/xp/armor/senjata)
    this.chests = this.chests.filter((c) => {
      if (!c.active) return false
      if (c.getData('opened')) return false
      if (Phaser.Math.Distance.Between(c.x, c.y, this.player.x, this.player.y) < DISPLAY_TILE * 0.9) {
        c.setData('opened', true)
        this.sound.play('pickup')
        // Loot — LUCK nambah peluang loot bagus
        const luckBonus = this.stats.luck * 0.02
        const roll = Math.random() + luckBonus
        const floorScale = this.mode === 'adventure' ? 1 + this.floor * 0.15 : 1
        const goldAmt = Math.round(Phaser.Math.Between(5, 12) * floorScale)
        if (roll < 0.35) {
          // Gold
          this.gold += goldAmt
          this.showFloatingText(c.x, c.y - 20, `+${goldAmt} 💰`, '#ffd93d')
        } else if (roll < 0.6) {
          // XP
          const xpAmt = Math.round(Phaser.Math.Between(10, 25) * floorScale)
          this.addXp(xpAmt)
          this.showFloatingText(c.x, c.y - 20, `+${xpAmt} XP`, '#74c69d')
        } else if (roll < 0.8) {
          // Armor (kalo uda punya semua → gold)
          const owned = ARMORS.filter((a) => a.id !== 'none')
          const unowned = owned.filter((a) => a.id !== this.armorId)
          if (unowned.length > 0) {
            const a = unowned[Math.floor(Math.random() * unowned.length)]
            this.armorId = a.id
            this.showFloatingText(c.x, c.y - 20, `${a.name}! 🛡️`, '#74a9ff')
          } else {
            this.gold += goldAmt
            this.showFloatingText(c.x, c.y - 20, `+${goldAmt} 💰`, '#ffd93d')
          }
        } else {
          // Senjata (kalo uda punya semua → gold)
          const owned = Object.keys(WEAPONS).filter((w) => w !== 'stick')
          const unowned = owned.filter((w) => w !== this.weaponKey)
          if (unowned.length > 0) {
            const w = unowned[Math.floor(Math.random() * unowned.length)]
            this.weaponKey = w
            this.showFloatingText(c.x, c.y - 20, `${WEAPONS[w].name}! ⚔️`, '#ff6b6b')
          } else {
            this.gold += goldAmt
            this.showFloatingText(c.x, c.y - 20, `+${goldAmt} 💰`, '#ffd93d')
          }
        }
        this.updateHudHp()
        // Animasi buka — scale bounce + fade
        this.tweens.add({
          targets: c,
          scale: c.scale * 0.1,
          alpha: 0,
          duration: 350,
          onComplete: () => c.destroy(),
        })
        return false
      }
      return true
    })

    // Koin pickup — overlap player → +gold
    // Koin pickup — overlap player → +gold
    this.coins = this.coins.filter((c) => {
      if (!c.active) return false
      if (Phaser.Math.Distance.Between(c.x, c.y, this.player.x, this.player.y) < DISPLAY_TILE * 0.6) {
        this.gold += c.getData('gold') as number
        // Sparkle kecil
        for (let i = 0; i < 4; i++) {
          const sp = this.add.circle(c.x, c.y, 2, 0xffd93d, 1).setDepth(20)
          this.tweens.add({
            targets: sp,
            x: sp.x + Phaser.Math.Between(-14, 14),
            y: sp.y + Phaser.Math.Between(-20, -4),
            alpha: 0,
            scale: 0.4,
            duration: 350,
            onComplete: () => sp.destroy(),
          })
        }
        this.sound.play('coin')
        // Koin punya id yang sama di host & client. Yang ambil harus ngasih
        // tau sisi lain, kalau tidak salinannya tetap nangkring di sana dan
        // bisa diambil lagi — gold-nya dobel.
        const coinId = (c.getData('coinId') as number) ?? -1
        if (coinId >= 0) {
          if (this.netRole === 'host') this.netEvents.push({ kind: 'coin', id: coinId })
          else if (this.netRole === 'client') this.netClient?.sendCoin(coinId)
        }
        c.destroy()
        this.updateHudHp()
        return false
      }
      return true
    })

    // Panel NPC diblokir cuma kalau musuh BENAR-BENAR nempel (200px).
    // Dulu pakai radius musik 450px — di floor 1 ada ~49 musuh, jadi hampir
    // selalu ada yang masuk radius dan panel toko/job nyaris ga pernah bisa
    // kebuka. Radius musik tetap 450 karena itu memang buat suasana.
    const musuhNempel = this.musuhDalamRadius(200)
    void adaMusuhDekat

    // Shop NPC — deket → buka panel; harus keluar radius dulu biar bisa buka lagi.
    if (this.shopNpc && this.shopNpc.active && !musuhNempel) {
      const d = Phaser.Math.Distance.Between(this.shopNpc.x, this.shopNpc.y, this.player.x, this.player.y)
      const near = d < DISPLAY_TILE * 1.6
      if (near && !this.shopOpen && !this.shopNear && this.time.now > this.shopCooldown) {
        this.openShop()
      }
      this.shopNear = near
    }

    // Mang DODO — deket → buka panel ganti job (juga ga muncul pas ada musuh)
    if (this.dodoNpc && this.dodoNpc.active && !this.shopOpen && !musuhNempel) {
      const d = Phaser.Math.Distance.Between(this.dodoNpc.x, this.dodoNpc.y, this.player.x, this.player.y)
      if (d < DISPLAY_TILE * 1.6 && !this.dodoNear) {
        this.openJobPanel()
      }
      this.dodoNear = d < DISPLAY_TILE * 1.6
    }
  }

  // Damage ke hero — armor reduction (min 1) + invuln flash + shake + zoom punch
  private damageHero(h: HeroObj, raw: number) {
    if (h.getData('invuln')) return
    // Armor punya hero YANG KENA, bukan armor host. Sebelumnya semua hero
    // dihitung pakai this.armorId, jadi client yang beli rompi tetap kena
    // damage penuh — dan sebaliknya, client tanpa armor ikut kebal kalau
    // host-nya pakai rompi.
    const armor = ARMORS.find((a) => a.id === this.heroProfile(h).armorId)
    // Ketahanan armor + efek 'tameng' digabung (dibatasi 75% di gabungEfek)
    const reduction = Math.min(0.85, (armor?.reduction ?? 0) + this.efekHero(h).tahan)
    const dmg = Math.max(1, Math.round(raw * (1 - reduction)))
    h.hp -= dmg
    h.setData('invuln', true)
    h.setAlpha(0.5)
    h.setTint(0xffffff)
    this.time.delayedCall(800, () => {
      h.setData('invuln', false)
      h.setAlpha(1)
      h.clearTint()
    })
    // Net client: ga usah camera shake/zoom — hero lain gerak, bukan kita
    if (this.netRole !== 'client') {
      this.cameras.main.shake(100, 0.006)
      // Zoom punch — impact kerasa, balik halus
      this.cameras.main.setZoom(1.03)
      this.tweens.add({
        targets: this.cameras.main,
        zoom: 1,
        duration: 160,
        ease: 'Quad.easeOut',
      })
      this.sound.play('hit', { volume: 0.6 })
    }
    if (h.hp <= 0) h.hp = 0
  }

  // Projectile musuh ranged (Kunti/Kuyang) — bolt melayang ke arah hero
  private fireEnemyBolt(z: ZombieObj, target: HeroObj, dmg: number) {
    // Rupa peluru ikut jenis musuhnya. Dulu semuanya add.circle putih polos —
    // Kunti, Kuyang, Banaspati, Tengkorak, Ular, dan Laba-laba nembak benda
    // yang persis sama, jadi pemain ga bisa baca ancaman mana yang datang.
    const spec = ENEMY_BY_KEY[(z.getData('spec') as string) ?? '']
    const tipe: TipeProyektil = spec?.proyektil ?? 'roh'
    const info = PROJ_INFO[tipe]

    const tx = target.x
    const ty = target.y
    const sudut = Phaser.Math.Angle.Between(z.x, z.y, tx, ty)

    const bolt = this.add.sprite(z.x, z.y, projKey(tipe)).setDepth(7)
    bolt.setScale(z.isBoss ? 1.5 : 1)
    if (info.putar) bolt.setRotation(sudut)
    // Animasi frame manual — 4 frame diputar selama peluru terbang
    const anim = this.time.addEvent({
      delay: 90,
      loop: true,
      callback: () => bolt.setFrame((Number(bolt.frame.name) + 1) % 4),
    })

    // Jejak: titik kecil yang ditinggal di belakang, warnanya ikut jenis
    const jejak = this.time.addEvent({
      delay: 55,
      loop: true,
      callback: () => {
        const t = this.add.circle(bolt.x, bolt.y, 3, Number(info.jejak.replace('#', '0x')), 0.55).setDepth(6)
        this.tweens.add({ targets: t, scale: 0.2, alpha: 0, duration: 320, onComplete: () => t.destroy() })
      },
    })

    // Lambat + mengarah ke posisi hero SAAT ditembak — gampang dihindari
    // (sidestep), tapi tetap ancaman.
    const speed = 150
    const dist = Phaser.Math.Distance.Between(z.x, z.y, tx, ty)
    const dur = Math.max(200, (dist / speed) * 1000)

    this.tweens.add({
      targets: bolt,
      x: tx,
      y: ty,
      duration: dur,
      ease: 'Linear',
      onComplete: () => {
        anim.remove()
        jejak.remove()
        bolt.destroy()
        // Kena kalau hero masih dekat titik ledak (snapshot posisi nembak).
        // Jangan baca ulang target.x di sini — target itu hero yang bergerak,
        // jaraknya ke dirinya sendiri selalu 0 alias selalu kena.
        const near = this.heroes.find(
          (h) => h.active && Phaser.Math.Distance.Between(tx, ty, h.x, h.y) < DISPLAY_TILE * 0.7
        )
        if (near) {
          this.damageHero(near, dmg)
          // Debuff ikut jenis musuhnya — laba-laba menjerat, ular meracuni,
          // banaspati membakar, kunti bikin lemas, dst.
          const debuff = EFEK_MUSUH[(z.getData('spec') as string) ?? '']
          if (debuff) this.pasangEfekHero(near, debuff)
        }
        this.ledakProyektil(tx, ty, tipe)
      },
    })
  }

  // Efek ledakan per jenis peluru — bentuk & warnanya beda, biar tiap musuh
  // ranged punya tanda benturan sendiri.
  private ledakProyektil(x: number, y: number, tipe: TipeProyektil) {
    const info = PROJ_INFO[tipe]
    const warna = Number(info.jejak.replace('#', '0x'))
    const kilau = Number(info.kilau.replace('#', '0x'))

    // Kilatan inti — semua jenis punya, ukurannya ikut spec
    const inti = this.add.circle(x, y, info.ledak * 0.5, kilau, 0.85).setDepth(7)
    this.tweens.add({ targets: inti, scale: 1.9, alpha: 0, duration: 200, onComplete: () => inti.destroy() })

    if (tipe === 'jaring') {
      // Jaring: benang menyebar radial + sisa jaring nempel sebentar
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        const g = this.add.rectangle(x, y, 2, 2, kilau, 0.9).setDepth(7)
        this.tweens.add({
          targets: g,
          x: x + Math.cos(a) * info.ledak,
          y: y + Math.sin(a) * info.ledak,
          alpha: 0,
          duration: 300,
          onComplete: () => g.destroy(),
        })
      }
      const sisa = this.add.circle(x, y, info.ledak * 0.8, warna, 0.28).setDepth(4)
      this.tweens.add({ targets: sisa, alpha: 0, duration: 900, onComplete: () => sisa.destroy() })
      return
    }

    // Selain jaring: pecahan menyebar acak. Api & bisa nyisain genangan.
    const jumlah = tipe === 'tulang' ? 5 : 7
    for (let i = 0; i < jumlah; i++) {
      const a = Math.random() * Math.PI * 2
      const jauh = info.ledak * (0.6 + Math.random() * 0.7)
      const ukuran = tipe === 'tulang' ? 3 : 4
      const p = this.add.rectangle(x, y, ukuran, ukuran, i % 2 === 0 ? warna : kilau, 0.9).setDepth(7)
      p.setRotation(Math.random() * Math.PI)
      this.tweens.add({
        targets: p,
        x: x + Math.cos(a) * jauh,
        y: y + Math.sin(a) * jauh,
        alpha: 0,
        scale: 0.3,
        duration: 260 + Math.random() * 160,
        onComplete: () => p.destroy(),
      })
    }
    if (tipe === 'api' || tipe === 'bisa' || tipe === 'darah') {
      const genangan = this.add.ellipse(x, y + 3, info.ledak * 1.5, info.ledak * 0.7, warna, 0.35).setDepth(4)
      this.tweens.add({ targets: genangan, alpha: 0, duration: 700, onComplete: () => genangan.destroy() })
    }
  }

  // Kena jaring: gerak melambat sementara + hero dikasih semburat putih biar
  // pemain ngeh kenapa tiba-tiba berat, bukan ngira lag.
  // Pasang efek ke hero + kabari client. Semua efek (buff maupun debuff)
  // lewat sini, jadi cuma ada SATU tempat yang ngurus durasi & sinkronisasi.
  private pasangEfekHero(h: HeroObj, id: EfekId, durasi?: number) {
    const kantong = (h.getData('efek') as KantongEfek) ?? {}
    const sebelum = kantong[id] ?? 0
    pasangEfek(kantong, id, this.time.now, durasi)
    h.setData('efek', kantong)
    const spec = EFEK[id]
    // Teks cuma muncul pas efeknya BARU nempel, bukan tiap kali diperpanjang —
    // kalau tidak, kena racun terus-terusan bikin layar penuh tulisan
    if (sebelum <= this.time.now) {
      this.showFloatingText(h.x, h.y - 26, spec.nama.toUpperCase(), spec.warna)
    }
    // Host wajib ngabarin: client memprediksi geraknya sendiri, kalau dia ga
    // ikut kena efeknya dua sisi langsung beda kecepatan/damage
    if (this.netRole === 'host') {
      this.netEvents.push({ kind: 'efek', id: h.netId, efek: id, ms: durasi ?? spec.durasiDefault })
    }
  }

  private efekHero(h: HeroObj) {
    return gabungEfek((h.getData('efek') as KantongEfek) ?? {}, this.time.now)
  }

  // Kecepatan jalan efektif — sama rumusnya di host & client biar prediksi
  // client ga meleset waktu kena efek.
  private speedHero(h: HeroObj): number {
    const base = (h.getData('moveSpeed') as number) ?? 170
    return base * this.efekHero(h).laju
  }

  // Buff pasif dari senjata & armor yang lagi dipakai. Dipasang ulang tiap
  // detik supaya ga pernah habis selama barangnya masih dipegang, dan
  // otomatis hilang begitu ganti barang.
  private segarkanBuffPerlengkapan() {
    if (this.netRole === 'client') return
    for (const h of this.heroes) {
      const p = this.heroProfile(h)
      const wep = EFEK_SENJATA[this.senjataProfil(p)]
      const arm = EFEK_ARMOR[p.armorId]
      if (wep) this.pasangEfekHero(h, wep, 1400)
      if (arm) this.pasangEfekHero(h, arm, 1400)
    }
  }

  // Efek yang jalan per detik: racun & bakar ngikis HP, kenyang menyembuhkan.
  // Dihitung HOST doang — HP itu otoritas host, client cuma nerima lewat
  // snapshot. Kalau client ikut ngurangi HP sendiri, angkanya bakal
  // turun-naik gara-gara dua sumber kebenaran.
  private tickEfekHero() {
    if (this.netRole === 'client') return
    const now = this.time.now
    if (now < this.efekTickBerikut) return
    this.efekTickBerikut = now + 500 // setengah detik sekali
    for (const h of this.heroes) {
      if (!h.active) continue
      const g = this.efekHero(h)
      if (g.hpPerDetik === 0) continue
      const delta = (h.maxHp * g.hpPerDetik) / 100 / 2 // /2 karena tick 0,5 detik
      if (delta < 0) {
        // Racun/bakar ga bisa MEMBUNUH — disisakan 1 HP. Mati gara-gara efek
        // yang ga kelihatan sumbernya itu bikin frustrasi, apalagi buat anak.
        h.hp = Math.max(1, h.hp + delta)
      } else {
        h.hp = Math.min(h.maxHp, h.hp + delta)
      }
    }
    this.updateHpUI()
  }

  // Warna hero mengikuti efek yang paling menonjol — debuff menang atas buff
  // biar bahaya selalu kebaca duluan.
  private updateWarnaEfek() {
    for (const h of this.heroes.concat(this.clientOtherHeroes)) {
      if (!h.active) continue
      const kantong = (h.getData('efek') as KantongEfek) ?? {}
      const aktif = efekAktif(kantong, this.time.now)
      if (aktif.length === 0) {
        if (h.getData('efekTint')) {
          h.clearTint()
          h.setData('efekTint', '')
        }
        continue
      }
      const utama = aktif.find((id) => !EFEK[id].buff) ?? aktif[0]
      if (h.getData('efekTint') !== utama) {
        h.setTint(Number(EFEK[utama].warna.replace('#', '0x')))
        h.setData('efekTint', utama)
      }
    }
  }

  private updateHeroes() {
    // Jaring pengaman joystick. 'pointerup' bisa kelewat di HP — jari keluar
    // layar, notifikasi masuk, atau pointer-nya di-capture elemen lain. Kalau
    // itu kejadian, joystickActive nyangkut true dan moveVec ga pernah nol:
    // hero JALAN TERUS padahal jari udah lepas. Jadi jangan cuma ngandelin
    // event — dicek langsung ke pointer-nya tiap frame.
    if (this.joystickActive) {
      const ptrs = (this.input.manager?.pointers ?? []) as Phaser.Input.Pointer[]
      const masihDitekan = ptrs.some((p) => p.id === this.joystickPointerId && p.isDown)
      if (!masihDitekan) {
        this.joystickActive = false
        this.joystickPointerId = null
        this.moveVec.x = 0
        this.moveVec.y = 0
        this.targetMoveVec.x = 0
        this.targetMoveVec.y = 0
      }
    }

    // Momentum: lerp moveVec → targetMoveVec. Akselerasi & deselerasi beda —
    // mulai jalan pelan makin cepet, stop ada slide halus dikit (natural, ga kaku)
    //
    // CO-OP: momentum DIMATIKAN. Hero client digerakkan host lewat
    // updateRemoteHeroes yang set velocity langsung (tanpa momentum), dan
    // client memprediksi dirinya juga tanpa momentum. Kalau host sendiri
    // pakai momentum, cuma dia yang ngesot pas berhenti — itu yang kerasa
    // "host jalan nya gak berhenti" sementara client stop mendadak. Lebih
    // penting semua pemain dapet rasa yang sama daripada slide-nya.
    const pakaiMomentum = this.netRole === null
    const accel = 0.22
    const decel = 0.18
    const ease = this.targetMoveVec.x === 0 && this.targetMoveVec.y === 0 ? decel : accel
    const k = pakaiMomentum ? ease : 1
    this.moveVec.x += (this.targetMoveVec.x - this.moveVec.x) * k
    this.moveVec.y += (this.targetMoveVec.y - this.moveVec.y) * k
    // Stop total kalo udah mendekati 0 (anti meluncur keabadian)
    if (Math.abs(this.moveVec.x) < 0.02) this.moveVec.x = 0
    if (Math.abs(this.moveVec.y) < 0.02) this.moveVec.y = 0
    const speed = this.speedHero(this.player)

    // Keyboard input
    let kx = 0
    let ky = 0
    if (this.cursors.left.isDown) kx = -1
    if (this.cursors.right.isDown) kx = 1
    if (this.cursors.up.isDown) ky = -1
    if (this.cursors.down.isDown) ky = 1

    // Net client: ga hitung physics — kirim input ke host, render dari snapshot
    if (this.netRole === 'client' && this.netClient) {
      const uiOpen = this.shopOpen || document.getElementById('job-panel') !== null
      const nx = uiOpen ? 0 : kx !== 0 || ky !== 0 ? kx : this.joystickActive ? this.moveVec.x : 0
      const ny = uiOpen ? 0 : kx !== 0 || ky !== 0 ? ky : this.joystickActive ? this.moveVec.y : 0
      // Posisi dicatat BERSAMA nomor input-nya. Host bakal ngasih tau nomor
      // terakhir yang dia proses, jadi nanti kita bisa bandingin posisi
      // dia vs posisi kita di momen yang sama (lihat NetClient.ambilKoreksi).
      const seq = this.netClient.sendInput(nx, ny)
      if (seq) this.netClient.catatJejak(seq, this.player.x, this.player.y)

      // PREDIKSI LOKAL. Dulu posisi hero sendiri 100% nunggu snapshot balik
      // dari host: tekan tombol -> throttle -> kirim -> tick 100ms -> balik ->
      // dirender 100ms di masa lalu. Total 250-400ms baru gerak (lewat TURN
      // relay lebih parah) — itu yang bikin kerasa berat & ga playable.
      // Sekarang digerakkan langsung di sini; posisi host tetap otoritas dan
      // ditarik pelan-pelan di syncClientHeroes (rekonsiliasi).
      const spd = this.speedHero(this.player)
      this.player.setVelocity(nx * spd, ny * spd)
      const jalan = nx !== 0 || ny !== 0
      if (jalan) {
        this.player.lastDir =
          Math.abs(nx) > Math.abs(ny) ? (nx > 0 ? 'right' : 'left') : ny > 0 ? 'down' : 'up'
      }
      const fb = { down: 0, up: 5, left: 10, right: 15 }[this.player.lastDir] ?? 0
      if (jalan) {
        const d = ((this.player.getData('animDist') as number) ?? 0) + spd * (this.game.loop.delta / 1000)
        this.player.setData('animDist', d)
        this.player.setFrame(fb + 1 + (Math.floor(d / (DISPLAY_TILE / 4)) % 4))
      } else {
        this.player.setFrame(fb)
      }
      this.updateWeaponSprite(this.player)
      // Interaksi lokal tetap jalan walau gerak/tempur diurus host
      // Client ga punya daftar musuh host — hitung sendiri dari salinan
      // lokalnya, biar panel toko/job ga nongol pas lagi diserang
      const musuhDekat = this.clientZombies.some(
        (z) => z.active && Phaser.Math.Distance.Between(z.x, z.y, this.player.x, this.player.y) < 450
      )
      this.updatePickups(musuhDekat)
      // Label & HP bar semua hero yang kelihatan di layar client — hero sendiri
      // plus pemain lain (yang terakhir ini ga masuk this.heroes)
      this.updateHeroLabels([this.player, ...this.clientOtherHeroes])
      return
    }

    // Popup kebuka (shop/job) → hero berhenti total, input ga ngaruh
    const uiOpen = this.shopOpen || document.getElementById('job-panel') !== null
    if (uiOpen) {
      this.targetMoveVec.x = 0
      this.targetMoveVec.y = 0
      this.moveVec.x = 0
      this.moveVec.y = 0
      this.player.setVelocity(0, 0)
    } else if (kx !== 0 || ky !== 0) {
      // Keyboard lagi dipencet
      this.targetMoveVec.x = kx
      this.targetMoveVec.y = ky
      this.player.setVelocity(this.moveVec.x * speed, this.moveVec.y * speed)
    } else if (this.joystickActive) {
      // Joystick lagi dipencet — moveVec uda di-set handler
      this.player.setVelocity(this.moveVec.x * speed, this.moveVec.y * speed)
    } else {
      // Ga ada input → momentum meluruh natural, stop halus
      this.targetMoveVec.x = 0
      this.targetMoveVec.y = 0
      this.player.setVelocity(this.moveVec.x * speed, this.moveVec.y * speed)
    }

    // Arah sprite + walk cycle (4 frame per arah, gait natural)
    const moving = Math.abs(this.player.body!.velocity.x) > 20 || Math.abs(this.player.body!.velocity.y) > 20
    if (moving) {
      if (Math.abs(this.player.body!.velocity.x) > Math.abs(this.player.body!.velocity.y)) {
        this.player.lastDir = this.player.body!.velocity.x > 0 ? 'right' : 'left'
      } else {
        this.player.lastDir = this.player.body!.velocity.y > 0 ? 'down' : 'up'
      }
    }
    // Frame walk: 4 frame per arah + idle. Layout tiap arah 5 frame [idle][w0][w1][w2][w3]
    // down=0, up=5, left=10, right=15.
    // Animasi by JARAK tempuh (bukan timer) — kaki sinkron posisi, ga sliding
    const frameBase: Record<string, number> = { down: 0, up: 5, left: 10, right: 15 }
    const base = frameBase[this.player.lastDir] ?? 0
    const curSpeed = Math.hypot(this.player.body!.velocity.x, this.player.body!.velocity.y)
    // Step length ~1 tile (DISPLAY_TILE) per 4 frame — gait konsisten semua speed
    const stepLen = DISPLAY_TILE
    this._animDist = (this._animDist ?? 0) + curSpeed * (this.game.loop.delta / 1000)
    if (moving) {
      this.player.setFrame(base + 1 + (Math.floor(this._animDist / (stepLen / 4)) % 4))
      this.player.setScale(HERO_SCALE)
    } else {
      // Idle: frame 0 — bob halus (napas hidup), ga kaku
      this.player.setFrame(base)
      const bobPhase = (this.time.now / 600) * Math.PI * 2
      const bobScale = HERO_SCALE
      this.player.setScale(bobScale, bobScale * (1 - 0.035 * (Math.sin(bobPhase) * 0.5 + 0.5)))
    }

    // Party follow — animate juga (gait sama, fase geser biar ga kaku barengan)
    // Net: remote hero TIDAK ikut party AI — mereka dikontrol host dari input client
    this.heroes.slice(1).forEach((h, i) => {
      if (h.netId >= 0) return // remote hero (host side) — skip party follow
      const leader = this.heroes[i]
      const d = Phaser.Math.Distance.Between(h.x, h.y, leader.x, leader.y)
      const moving = d > 8
      let vx = 0
      let vy = 0
      if (moving) {
        const angle = Phaser.Math.Angle.Between(h.x, h.y, leader.x, leader.y)
        vx = Math.cos(angle) * 140
        vy = Math.sin(angle) * 140
        h.setVelocity(vx, vy)
        // Arah sprite follower — dari velocity
        if (Math.abs(vx) > Math.abs(vy)) h.lastDir = vx > 0 ? 'right' : 'left'
        else h.lastDir = vy > 0 ? 'down' : 'up'
      } else {
        h.setVelocity(0, 0)
      }
      // Frame walk follower — by jarak juga, fase digeser per index biar beda
      const fBase = frameBase[h.lastDir] ?? 0
      if (moving) {
        const fDist = (h.getData('animDist') as number) ?? 0
        h.setData('animDist', fDist + Math.hypot(vx, vy) * (this.game.loop.delta / 1000))
        h.setFrame(fBase + 1 + (Math.floor(h.getData('animDist') / (stepLen / 4) + (i + 1) * 0.25)) % 4)
        h.setScale(HERO_SCALE)
      } else {
        // Idle bob follower — fase geser biar ga serempak sama leader
        h.setFrame(fBase)
        const bobPhase = (this.time.now / 600) * Math.PI * 2 + (i + 1) * 0.9
        const bobScale = HERO_SCALE
        h.setScale(bobScale, bobScale * (1 - 0.035 * (Math.sin(bobPhase) * 0.5 + 0.5)))
      }
    })

    // Senjata ngikut tiap hero (posisi, arah, depth)
    this.heroes.forEach((h) => this.updateWeaponSprite(h))

    this.updateHeroLabels(this.heroes)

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
      // Name label ikut zombie
      const zn = z.getData('zName') as Phaser.GameObjects.Text | undefined
      if (zn) zn.setPosition(z.x, z.y - DISPLAY_TILE - 22)
      // Knockback pause — pas kena pukulan, AI ga override velocity (120ms)
      const kbUntil = (z.getData('kbUntil') as number) ?? 0
      if (this.time.now < kbUntil) return
      const trait = (z.getData('trait') as string) ?? ''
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
        // Boss pemanggil (Leak, Raja Zombie): sesekali munculin minion di
        // sekitarnya. Dibatasi biar layar ga penuh & FPS ga jatuh.
        if (trait === 'summon' && d < 420) this.panggilMinion(z)
      } else {
        // zombie gerak acak, kadang chase
        const nearest = this.heroes.reduce((a, b) =>
          Phaser.Math.Distance.Between(z.x, z.y, a.x, a.y) < Phaser.Math.Distance.Between(z.x, z.y, b.x, b.y) ? a : b
        )
        const d = Phaser.Math.Distance.Between(z.x, z.y, nearest.x, nearest.y)
        const zAtkType = z.getData('atkType') as string
        if (zAtkType === 'ranged') {
          // Ranged zombie — jaga jarak: deketin kalo jauh, mundur kalo kegencet, stop & tembak kalo pas
          const range = (z.getData('atkRange') as number) ?? 160
          if (d > range * 0.9) {
            const angle = Phaser.Math.Angle.Between(z.x, z.y, nearest.x, nearest.y)
            z.setVelocity(Math.cos(angle) * z.speed, Math.sin(angle) * z.speed)
          } else if (d < DISPLAY_TILE * 1.2) {
            const angle = Phaser.Math.Angle.Between(nearest.x, nearest.y, z.x, z.y)
            z.setVelocity(Math.cos(angle) * z.speed * 0.7, Math.sin(angle) * z.speed * 0.7)
          } else {
            z.setVelocity(0, 0)
          }
        } else if (trait === 'charge') {
          // Menerjang: diam mengintai, lalu lari kencang sebentar. Jeda
          // antar-terjangan bikin dia kebaca "ngambil ancang-ancang", bukan
          // cuma musuh cepat biasa.
          const sampai = (z.getData('chargeUntil') as number) ?? 0
          const next = (z.getData('chargeNext') as number) ?? 0
          if (this.time.now < sampai) {
            const a = (z.getData('chargeAng') as number) ?? 0
            z.setVelocity(Math.cos(a) * z.speed * 3.1, Math.sin(a) * z.speed * 3.1)
          } else if (d < 320 && this.time.now > next) {
            z.setData('chargeAng', Phaser.Math.Angle.Between(z.x, z.y, nearest.x, nearest.y))
            z.setData('chargeUntil', this.time.now + 620)
            z.setData('chargeNext', this.time.now + 2400)
            z.setVelocity(0, 0)
          } else if (d < 260) {
            const angle = Phaser.Math.Angle.Between(z.x, z.y, nearest.x, nearest.y)
            z.setVelocity(Math.cos(angle) * z.speed * 0.45, Math.sin(angle) * z.speed * 0.45)
          } else {
            z.setVelocity(0, 0)
          }
        } else if (d < 220) {
          const angle = Phaser.Math.Angle.Between(z.x, z.y, nearest.x, nearest.y)
          z.setVelocity(Math.cos(angle) * z.speed, Math.sin(angle) * z.speed)
        } else {
          z.setVelocity(0, 0)
        }
        if (d < 250) anyZombieNear = true
      }
    })

    // Zombie walk cycle — by jarak tempuh (anti sliding), tiap zombie fase acak (ga serempak)
    this.zombies.forEach((z) => {
      if (z.isBoss) return
      const zPhase = (z.getData('animPhase') as number) ?? 0
      const zSpeed = Math.hypot(z.body!.velocity.x, z.body!.velocity.y)
      const zDist = (z.getData('animDist') as number) ?? 0
      z.setData('animDist', zDist + zSpeed * (this.game.loop.delta / 1000))
      const frame = Math.floor(z.getData('animDist') / (DISPLAY_TILE / 4) + zPhase) % 4
      z.setFrame(frame)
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

    // Ambil item / peti / koin (dipakai host & client)
    this.updatePickups(anyZombieNear)

    // Overlap: zombie melee hit hero terdekat (ranged zombie ga nyerang dari deket — dia tembak dari jauh)
    this.zombies.forEach((z) => {
      if (z.getData('atkType') === 'ranged') return
      this.heroes.forEach((h) => {
        const d = Phaser.Math.Distance.Between(z.x, z.y, h.x, h.y)
        if (d < DISPLAY_TILE * 0.8) {
          // Tuyul: nyolong gold terus kabur, bukan mukul. Ada jeda biar ga
          // nguras dompet dalam sedetik pas dia nempel.
          if (z.getData('trait') === 'thief') {
            const next = (z.getData('curiNext') as number) ?? 0
            if (this.time.now > next && this.gold > 0) {
              z.setData('curiNext', this.time.now + 1400)
              const curi = Math.min(this.gold, Phaser.Math.Between(1, 3))
              this.gold -= curi
              this.showFloatingText(h.x, h.y - 24, `-${curi} dicuri!`, '#ff9f4d')
              this.updateHudHp()
              // Kabur sebentar setelah berhasil nyolong
              const a = Phaser.Math.Angle.Between(h.x, h.y, z.x, z.y)
              z.setVelocity(Math.cos(a) * z.speed * 2, Math.sin(a) * z.speed * 2)
              z.setData('kbUntil', this.time.now + 500)
            }
            return
          }
          this.damageHero(h, z.damage)
        }
      })
    })

    // Ranged zombie — tembak projectile ke hero terdekat dalam jarak atkRange
    this.zombies.forEach((z) => {
      if (z.getData('atkType') !== 'ranged') return
      const range = (z.getData('atkRange') as number) ?? 0
      const cd = (z.getData('atkCd') as number) ?? 0
      const nearest = this.heroes.reduce((a, b) =>
        Phaser.Math.Distance.Between(z.x, z.y, a.x, a.y) < Phaser.Math.Distance.Between(z.x, z.y, b.x, b.y) ? a : b
      )
      const d = Phaser.Math.Distance.Between(z.x, z.y, nearest.x, nearest.y)
      if (d <= range && this.time.now >= ((z.getData('atkTimer') as number) ?? 0)) {
        z.setData('atkTimer', this.time.now + cd)
        this.fireEnemyBolt(z, nearest, z.damage)
      }
    })

    // Player mati?
    if (this.player.hp <= 0) {
      if (this.netRole === 'client') {
        // Client mati → respawn floor sama (host tetap jalan)
        this.scene.restart()
        return
      }
      if (this.netHost) {
        // Host mati → room bubar, semua balik lobby
        this.netHost.cleanup()
        this.registry.remove('netRole')
        this.registry.remove('netHost')
      }
      this.submitRun()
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
        if (this.netRole === 'client') {
          // Client: minta host pindah floor — tunggu broadcast event (host autoritatif)
          this.netClient?.sendFloor(this.netFloor + 1)
          return
        } else if (this.netHost) {
          // Host: floor naik + kirim event sekarang (biar sampe sebelum restart)
          this.floor += 1
          this.netFloor = this.floor
          // WAJIB dicatat sebelum restart — create() baca dari sini, bukan save
          this.registry.set('netFloor', this.floor)
          saveGame(this.buildSave(this.chapter))
          this.netEvents.push({ kind: 'floor', floor: this.floor })
          this.sendNetSnapshot()
          this.scene.restart()
        } else if (this.mode === 'adventure') {
          // Adventure endless — floor berikutnya, map baru procedural
          this.floor += 1
          saveGame(this.buildSave(this.chapter))
          this.registry.set('mode', 'adventure')
          this.registry.set('floor', this.floor)
          this.scene.restart()
        } else {
          const nextChapter = this.chapter + 1
          if (nextChapter >= LOCATIONS.length) {
            // Tutorial selesai → masuk mode adventure floor 1
            this.mode = 'adventure'
            this.floor = 1
            saveGame(this.buildSave(0))
            this.registry.set('mode', 'adventure')
            this.registry.set('floor', 1)
            this.scene.start('Menu')
          } else {
            // Upgrade senjata permanen di bab 5 (kantor polisi)
            let newWeapon = this.weaponKey
            if (nextChapter === 5) newWeapon = 'police'
            if (nextChapter === 7) newWeapon = 'bat'
            this.weaponKey = newWeapon
            saveGame(this.buildSave(nextChapter))
            this.registry.set('chapter', nextChapter)
            this.scene.start('Story')
          }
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
    this.minimapW = this.mapCols * pxPerTile
    this.minimapH = this.mapRows * pxPerTile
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
        fontFamily: '"Pixelify Sans", sans-serif',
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
    for (let ty = 0; ty < this.mapRows; ty++) {
      for (let tx = 0; tx < this.mapCols; tx++) {
        if (this.roadMask[ty * this.mapCols + tx] === '1') {
          mm.fillRect(this.minimapX + tx * pxPerTile, this.minimapY + ty * pxPerTile, pxPerTile + 0.5, pxPerTile + 0.5)
        }
      }
    }
    // Bangunan — siluet gelap
    mm.fillStyle(0x262638, 1)
    this.buildings.forEach((b) => {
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
    const pxPerTile = this.minimapW / this.mapCols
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

  // ===== Net methods — co-op host/client =====
  private initNetSnapshotTimer() {
    if (this.netSnapshotTimer) return
    this.netSnapshotTimer = this.time.addEvent({
      // 20x/detik (dulu 10, lalu 15). Snapshot udah di-cull + dipadatkan
      // (~640B), jadi 20Hz cuma ~13 KB/detik per client — murah. Makin rapat
      // snapshot, makin kecil buffer interpolasi yang dibutuhkan client,
      // dan itu langsung ngurangin delay yang kerasa pas mukul musuh.
      delay: 50,
      loop: true,
      callback: () => this.sendNetSnapshot(),
    })
  }

  // Host: kirim snapshot full state + event ke semua client
  private sendNetSnapshot() {
    const host = this.netHost
    if (!host || !this.netReady) return
    const events = this.flushNetEvents()
    const heroes = this.buildHeroNetStates()
    const semuaZombie = this.buildZombieNetStates()
    const seq = host.nextSeq()

    // Tiap client cuma dikirimi musuh di sekitar hero-nya sendiri. Dulu semua
    // musuh (bisa 220 di floor dalam) dikirim ke semua orang tiap 100ms —
    // itu penyumbang terbesar trafik, dan client ga bisa lihat 90%-nya.
    for (const netId of host.clientIds()) {
      const me = heroes.find((h) => h.id === netId)
      const dekat = me
        ? semuaZombie.filter(
            (z) => Math.abs(z.x - me.x) < CULL_RADIUS && Math.abs(z.y - me.y) < CULL_RADIUS
          )
        : semuaZombie
      host.sendSnapshotTo(netId, seq, heroes, dekat, events, this.floor)
    }
  }

  private buildHeroNetStates(): HeroNetState[] {
    return this.heroes.map((h) => ({
      id: h.netId,
      heroId: h.heroId,
      x: h.x,
      y: h.y,
      lastDir: h.lastDir,
      moving: Math.abs((h.body as Phaser.Physics.Arcade.Body).velocity.x) > 20 || Math.abs((h.body as Phaser.Physics.Arcade.Body).velocity.y) > 20,
      hp: Math.round(h.hp),
      maxHp: Math.round(h.maxHp),
      level: this.level,
    }))
  }

  private buildZombieNetStates(): ZombieNetState[] {
    return this.zombies.map((z) => ({
      id: z.id,
      key: z.texture.key,
      x: z.x,
      y: z.y,
      hp: Math.round(z.hp),
      maxHp: Math.round(z.maxHp),
      isBoss: !!z.isBoss,
    }))
  }

  private flushNetEvents(): NetEvent[] {
    const evts = this.netEvents
    this.netEvents = []
    return evts
  }

  // Host: jalankan remote hero dari input client (movement by velocity, tanpa AI)
  private updateRemoteHeroes() {
    const host = this.netHost
    if (!host) return
    this.remoteHeroes.forEach((rh) => {
      const inp = host.getInput(rh.netId)
      const sp = this.speedHero(rh)
      // Panel toko/job HOST tidak boleh membekukan hero orang lain. Dulu di
      // sini dicek `this.shopOpen` — itu UI host, jadi begitu host buka toko,
      // semua client langsung ketahan di tempat padahal mereka lagi jalan
      // (client-nya sendiri tetap memprediksi maju, terus ditarik balik).
      // Client udah ngirim input (0,0) sendiri kalau panelnya yang kebuka.
      if (inp.x === 0 && inp.y === 0) {
        rh.setVelocity(0, 0)
      } else {
        rh.setVelocity(inp.x * sp, inp.y * sp)
        rh.lastDir = this.dirFromAngle(Math.atan2(inp.y, inp.x))
      }
      const body = rh.body as Phaser.Physics.Arcade.Body
      const cur = Math.hypot(body.velocity.x, body.velocity.y)
      const base = { down: 0, up: 5, left: 10, right: 15 }[rh.lastDir] ?? 0
      if (cur > 20) {
        const fDist = (rh.getData('animDist') as number) ?? 0
        rh.setData('animDist', fDist + cur * (this.game.loop.delta / 1000))
        rh.setFrame(base + 1 + (Math.floor((rh.getData('animDist') as number) / (DISPLAY_TILE / 4)) % 4))
      } else {
        rh.setFrame(base)
      }
      this.updateWeaponSprite(rh)
    })
  }

  // Client: bikin/update sprite dari latestHeroes (render buffer)
  private syncClientHeroes() {
    const st = this.netClient?.getRenderState()
    if (!st) return
    // Join tengah: host uda di floor lain — rebuild map biar match
    // HANYA maju. Dulu `!==`, jadi kalau host sempat kirim floor lebih kecil
    // (mis. 0 dari save lama) client restart tiap frame — layar kedip-kedip
    // dan hero ga pernah sempat gerak. Sekarang mundur/janggal diabaikan.
    const hostFloor = this.netClient?.getFloor() ?? 1
    if (hostFloor > this.floor) {
      this.floor = hostFloor
      this.netFloor = hostFloor
      // netFloor yang dibaca create() — 'floor' biasa ga kepakai di mode net
      this.registry.set('netFloor', hostFloor)
      this.registry.set('floor', hostFloor)
      this.scene.restart()
      return
    }
    const states = st.heroes
    states.forEach((s) => {
      if (s.id === this.myNetId) {
        if (!this.clientMyHero) this.spawnClientHero(s)
      } else {
        const existing = this.clientOtherHeroes.find((h) => h.netId === s.id)
        if (!existing) this.spawnClientHero(s)
      }
    })
    this.clientOtherHeroes = this.clientOtherHeroes.filter((o) => {
      if (!states.some((s) => s.id === o.netId)) {
        this.cleanupClientHero(o)
        return false
      }
      return true
    })
    states.forEach((s) => {
      const punyaSendiri = s.id === this.myNetId
      const target = punyaSendiri ? this.clientMyHero : this.clientOtherHeroes.find((o) => o.netId === s.id)
      if (!target) return

      if (punyaSendiri) {
        // Hero sendiri digerakkan prediksi lokal, JANGAN di-set dari snapshot.
        // Yang dikoreksi cuma selisih hasil rekonsiliasi: host ngasih tau
        // input nomor berapa yang dia pakai, dan NetClient bandingin posisi
        // host itu dengan posisi kita di momen yang sama. Kalau prediksinya
        // benar hasilnya nol — berapa pun latensinya. Ini yang bikin ga ada
        // lagi tarikan mundur pas berhenti (dulu selisihnya cuma beda waktu).
        const kor = this.netClient?.ambilKoreksi(this.myNetId)
        if (kor) {
          if (kor.jauh > 140) {
            // Kelewat jauh = beneran desync (nabrak tembok / paket hilang):
            // langsung pindah, ga usah dihalusin
            target.x += kor.x
            target.y += kor.y
            this.netClient?.geserJejak(kor.x, kor.y)
            this.clientErrX = 0
            this.clientErrY = 0
          } else if (kor.jauh > 1.5) {
            this.clientErrX = kor.x
            this.clientErrY = kor.y
          } else {
            this.clientErrX = 0
            this.clientErrY = 0
          }
        }
        // Sisa selisih dicicil tiap frame, jadi geraknya ga kelihatan.
        // Riwayat jejak digeser sebesar cicilan — kalau tidak, snapshot
        // berikutnya bakal nagih selisih yang sama untuk kedua kalinya.
        if (this.clientErrX !== 0 || this.clientErrY !== 0) {
          const ax = this.clientErrX * 0.12
          const ay = this.clientErrY * 0.12
          target.x += ax
          target.y += ay
          this.netClient?.geserJejak(ax, ay)
          this.clientErrX -= ax
          this.clientErrY -= ay
          if (Math.abs(this.clientErrX) < 0.05) this.clientErrX = 0
          if (Math.abs(this.clientErrY) < 0.05) this.clientErrY = 0
        }
        // HP tetap otoritas host
        target.hp = s.hp
        target.maxHp = s.maxHp
      } else {
        target.x = s.x
        target.y = s.y
        target.lastDir = s.lastDir
        target.hp = s.hp
        target.maxHp = s.maxHp
        const base = { down: 0, up: 5, left: 10, right: 15 }[s.lastDir] ?? 0
        target.setFrame(s.moving ? base + 1 + (Math.floor(this.time.now / 120) % 4) : base)
        this.updateWeaponSprite(target)
      }
    })
  }

  // Label nama + HP bar nempel di atas hero.
  //
  // Dulu ini cuma jalan buat `this.heroes`, dan itu isinya beda-beda per sisi:
  // di host hero client ikut masuk situ (jadi namanya kelihatan), tapi di
  // client hero hasil spawnClientHero TIDAK pernah masuk — dan cabang client
  // di updateHeroes() sudah `return` duluan sebelum baris ini. Hasilnya di
  // layar client label siapa pun ga pernah pindah dari titik spawn, jadi
  // kelihatan seperti namanya ga muncul sama sekali begitu jalan menjauh.
  private updateHeroLabels(list: HeroObj[]) {
    list.forEach((h) => {
      if (!h.active) return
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
  }

  // Nama yang ditampilkan di atas hero. Di co-op yang relevan itu nama PEMAIN
  // ("Haqi", "Nafis"), bukan nama karakternya — dua orang bisa milih hero yang
  // sama dan jadi ga kebedain.
  private setNamaHero(h: HeroObj, nama: string) {
    if (!nama || !h?.followT) return
    h.followT.setText(nama)
  }

  // Host: [netId, nama] semua pemain, buat dikirim ke client sebagai event
  private daftarNamaNet(): [number, string][] {
    const list: [number, string][] = [[0, getPlayerName()]]
    this.netHost?.eachProfile((netId, p) => {
      if (netId !== 0 && p.name) list.push([netId, p.name])
    })
    return list
  }

  // Client: pasang nama ke hero yang udah ada, dan simpan buat hero yang
  // baru muncul belakangan (event 'names' bisa datang sebelum sprite-nya ada)
  private namaNet = new Map<number, string>()
  private terapkanNamaNet(list: [number, string][]) {
    for (const [id, nama] of list) this.namaNet.set(id, nama)
    if (this.clientMyHero) this.setNamaHero(this.clientMyHero, this.namaNet.get(this.myNetId) ?? '')
    this.clientOtherHeroes.forEach((o) => this.setNamaHero(o, this.namaNet.get(o.netId) ?? ''))
  }

  private spawnClientHero(s: HeroNetState) {
    const heroDef = HEROES.find((h) => h.id === s.heroId) ?? HEROES[0]
    const rh = this.createHero(heroDef, s.x, s.y)
    rh.netId = s.id
    rh.hp = s.hp
    rh.maxHp = s.maxHp
    // Nama pemain kalau daftarnya udah nyampe (bisa nyusul lewat event 'names')
    this.setNamaHero(rh, this.namaNet.get(s.id) ?? '')
    if (s.id === this.myNetId) {
      this.clientMyHero = rh
      // Kalau hero sendiri sampai dibikin ulang di sini, kamera harus
      // dipindah ke sprite yang baru — kalau tidak dia nempel ke objek mati
      // dan layar berhenti ngikutin pemain.
      this.player = rh
      this.cameras.main.startFollow(rh, true, 0.1, 0.1)
    } else this.clientOtherHeroes.push(rh)
  }

  private cleanupClientHero(o: HeroObj) {
    const bar = o.getData('hpBar') as Phaser.GameObjects.Graphics | undefined
    if (bar) {
      bar.destroy()
      this.hpTexts = this.hpTexts.filter((b) => b !== bar)
    }
    o.followT?.destroy()
    o.weaponSpr?.destroy()
    o.destroy()
  }

  // Client: sinkronkan zombie dari snapshot (spawn/update/hapus)
  private syncClientZombies() {
    const st = this.netClient?.getRenderState()
    if (!st) return
    const states = st.zombies.filter((z) => z.id >= 0)
    states.forEach((s) => {
      if (!this.clientZombies.some((cz) => cz.id === s.id)) this.spawnClientZombie(s)
    })
    this.clientZombies = this.clientZombies.filter((cz) => {
      if (!states.some((s) => s.id === cz.id)) {
        const zbar = cz.getData('zBar') as Phaser.GameObjects.Graphics | undefined
        if (zbar) {
          zbar.destroy()
          this.zombieBars = this.zombieBars.filter((b) => b !== zbar)
        }
        const zn = cz.getData('zName') as Phaser.GameObjects.Text | undefined
        zn?.destroy()
        cz.destroy()
        return false
      }
      return true
    })
    states.forEach((s) => {
      const cz = this.clientZombies.find((z) => z.id === s.id)
      if (!cz) return
      cz.x = s.x
      cz.y = s.y
      cz.hp = s.hp
      cz.maxHp = s.maxHp
      this.updateZombieBar(cz)
    })
  }

  private spawnClientZombie(s: ZombieNetState) {
    const cz = this.physics.add.sprite(s.x, s.y, s.key) as ZombieObj
    // WAJIB: tanpa depth, sprite jatuh ke 0 dan ketimbun layer map (0–4.5).
    // Gejalanya musuh ga kelihatan tapi nama & bar darahnya muncul (depth 55/56),
    // plus kelap-kelip di bangunan karena sprite lewat di sela-sela layer map.
    cz.setDepth(s.isBoss ? 6 : 5)
    cz.setScale(s.isBoss ? DISPLAY_TILE / 48 : 1)
    cz.id = s.id
    cz.hp = s.hp
    cz.maxHp = s.maxHp
    cz.isBoss = s.isBoss
    cz.setData('barW', s.isBoss ? 30 : 16)
    cz.setData('baseScale', s.isBoss ? DISPLAY_TILE / 48 : 1)
    // Nama label
    const zname = this.add
      .text(s.x, s.y - DISPLAY_TILE - 12, namaMusuh(s.key), {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: '11px',
        color: s.isBoss ? '#ff6b6b' : '#ffd93d',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(56)
    cz.setData('zName', zname)
    const bar = this.add.graphics().setDepth(55)
    cz.setData('zBar', bar)
    this.zombieBars.push(bar)
    this.clientZombies.push(cz)
  }

  // HP bar zombie (client & host share draw style)
  private updateZombieBar(z: ZombieObj) {
    const zbar = z.getData('zBar') as Phaser.GameObjects.Graphics | undefined
    if (!zbar) return
    zbar.clear()
    const w = z.isBoss ? 60 : (z.getData('barW') as number) ?? 26
    const hgt = 4
    const pct = Math.max(0, z.hp / Math.max(1, z.maxHp))
    const bx = z.x - w / 2
    const by = z.y - DISPLAY_TILE - 14
    zbar.fillStyle(0x000000, 0.6)
    zbar.fillRect(bx, by, w, hgt)
    zbar.fillStyle(pct > 0.5 ? 0x2ecc71 : pct > 0.25 ? 0xf1c40f : 0xe74c3c, 1)
    zbar.fillRect(bx, by, w * pct, hgt)
    zbar.lineStyle(1, 0xffffff, 0.4)
    zbar.strokeRect(bx, by, w, hgt)
    const zn = z.getData('zName') as Phaser.GameObjects.Text | undefined
    if (zn) zn.setPosition(z.x, z.y - DISPLAY_TILE - 22)
  }

  // Client: replay net events (damage float, kill, loot) untuk feel lokal
  private applyClientEvents() {
    const evts = this.netClient?.drainEvents() ?? []
    for (const e of evts) {
      if (e.kind === 'float') {
        this.showFloatingText(e.x, e.y, e.text, e.color)
      } else if (e.kind === 'kill') {
        this.showFloatingText(e.x, e.y, `+${e.gold} 💰`, '#ffd93d')
        // Koin dijatuhkan lokal di posisi musuh mati. Dulu ga ada sama sekali
        // di client — koin cuma dibikin host dan ga pernah dikirim.
        // id-nya ikut dari host, jadi koin yang sama bisa dicoret dua-duanya.
        if (e.gold > 0) {
          const bagi = bagiKoin(e.gold)
          this.coins.push(...dropCoins(this, e.x, e.y, bagi.count, e.coin0 ?? -1, bagi.per, bagi.lebih))
        }
      } else if (e.kind === 'floor') {
        // Host naikin floor → client ikut + rebuild map
        this.floor = e.floor
        this.netFloor = e.floor
        this.registry.set('netFloor', e.floor)
        this.registry.set('floor', e.floor)
        this.scene.restart()
      } else if (e.kind === 'item') {
        // Item diambil di host — hilangkan yang indeksnya sama di sini.
        // Bisa dicocokkan lewat indeks karena penempatannya ber-seed identik.
        this.items = this.items.filter((it) => {
          if (((it.getData('idx') as number) ?? -1) !== e.idx) return true
          this.sound.play('pickup', { volume: 0.5 })
          it.destroy()
          return false
        })
      } else if (e.kind === 'chest') {
        this.chests = this.chests.filter((ch) => {
          if (((ch.getData('idx') as number) ?? -1) !== e.idx) return true
          ch.destroy()
          return false
        })
      } else if (e.kind === 'efek') {
        // Cuma hero sendiri yang perlu ikut — hero lain posisinya udah
        // diurus snapshot, jadi efeknya ga perlu diprediksi lokal
        if (e.id === this.myNetId) {
          const kantong = (this.player.getData('efek') as KantongEfek) ?? {}
          const baru = (kantong[e.efek] ?? 0) <= this.time.now
          pasangEfek(kantong, e.efek, this.time.now, e.ms)
          this.player.setData('efek', kantong)
          if (baru) {
            this.showFloatingText(this.player.x, this.player.y - 26, EFEK[e.efek].nama.toUpperCase(), EFEK[e.efek].warna)
          }
        }
      } else if (e.kind === 'names') {
        this.terapkanNamaNet(e.list)
      } else if (e.kind === 'coin') {
        // Koin ini udah diambil orang lain — buang salinan lokalnya.
        this.coins = this.coins.filter((c) => {
          if (((c.getData('coinId') as number) ?? -1) !== e.id) return true
          c.destroy()
          return false
        })
      }
    }
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.attackKey)) {
      this.openStats()
    }
    if (Phaser.Input.Keyboard.JustDown(this.statsKey)) {
      this.openStats()
    }
    // Auto-attack: HOST doang. Dulu client ikut nyerang salinan musuh lokalnya
    // sendiri — efeknya: koin muncul dari kill sendiri (bukan dari host), musuh
    // hilang lalu balik lagi pas snapshot masuk, dan yang paling kerasa:
    // meleeStrike punya lunge yang `setPosition(lungeFrom...)` di akhir tween,
    // jadi hero disentak balik ke posisi awal serangan tiap ~500ms — itu
    // "ketarik karet" yang kamu rasain.
    if (this.netRole !== 'client') {
      this.autoAttack()
    }
    // Net: client render snapshot, host jalankan remote hero + kirim snapshot
    if (this.netRole === 'client' && this.netClient) {
      this.syncClientHeroes()
      this.syncClientZombies()
      this.applyClientEvents()
      this.serangVisualClient()
      // Kamera: JANGAN centerOn tiap frame di sini.
      //
      // create() udah masang startFollow(player, lerp 0.1) + deadzone 90x70
      // buat semua peran. centerOn per-frame nimpa dua-duanya: deadzone
      // hilang (tiap 1px gerakan hero nggeser seluruh layar 1px) dan lerp
      // hilang (koreksi rekonsiliasi sekecil apa pun langsung jadi getaran
      // se-layar). Itu sebabnya client kerasa lebih kasar dari host padahal
      // posisi hero-nya sendiri udah halus.
    } else if (this.netRole === 'host' && this.netHost) {
      // Host: aplikasikan input client ke remote hero (snapshot dikirim timer)
      this.updateRemoteHeroes()
    }
    this.tickEfekHero()
    this.segarkanBuffPerlengkapan()
    this.updateWarnaEfek()
    this.updateHudEfek()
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

    // ===== Gate circle: portal berputar di titik exit =====
    this.drawExitGate()

    // Penunjuk gate di tepi layar kalau portalnya di luar pandangan
    const cam = this.cameras.main
    const exRelX = this.exitPoint.x - cam.scrollX
    const exRelY = this.exitPoint.y - cam.scrollY
    const margin = 70
    const onScreen =
      exRelX > 0 && exRelX < this.scale.width && exRelY > 0 && exRelY < this.scale.height
    this.exitArrow.clear()
    if (!onScreen) {
      const ax = Phaser.Math.Clamp(exRelX, margin, this.scale.width - margin)
      const ay = Phaser.Math.Clamp(exRelY, margin, this.scale.height - margin)
      const pulse = 0.6 + 0.4 * Math.sin(this.time.now / 300)
      this.exitArrow.fillStyle(0x9fe8ff, 0.16 * pulse)
      this.exitArrow.fillCircle(ax, ay, 22)
      this.exitArrow.lineStyle(3, 0x9fe8ff, 0.85 * pulse)
      this.exitArrow.strokeCircle(ax, ay, 14)
      this.exitArrow.fillStyle(0xffffff, 0.9 * pulse)
      this.exitArrow.fillCircle(ax, ay, 4)
      // Tanda arah kecil di sisi portal yang menghadap gate
      const a = Phaser.Math.Angle.Between(ax, ay, exRelX, exRelY)
      this.exitArrow.fillStyle(0x9fe8ff, 0.9)
      this.exitArrow.fillCircle(ax + Math.cos(a) * 21, ay + Math.sin(a) * 21, 3.5)
    }

    // Minimap update tiap frame
    this.updateMinimap()
  }

  shutdown() {
    MusicManager.stop(this)
    this.closeShop()
    // Bersihin event listener tombol attack (biar ga dobel pas scene restart)
    const btn = document.getElementById('attack-btn')
    if (btn && this.onAttackBtnDown && this.onAttackBtnUp) {
      btn.removeEventListener('pointerdown', this.onAttackBtnDown)
      btn.removeEventListener('pointerup', this.onAttackBtnUp)
    }
  }
}
