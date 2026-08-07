import Phaser from 'phaser'
import { MusicManager } from '../audio'
import { loadSave, saveGame, clearSave, HEROES, JOBS, HERO_DEFAULT_JOBS } from '../config'
import type { SaveData } from '../config'
import { version as GAME_VERSION } from '../../package.json'
import { generateHeroPortrait } from '../art/hero_hd'
import { topScores, getPlayerName, setPlayerName } from '../leaderboard'
import { iconKey, iconImg, ICON } from '../art/icons'

// Nama pemain ditampilkan lewat innerHTML — di-escape biar nama aneh
// (atau nama dari papan skor online nanti) ga bisa nyisipin markup
function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string
  )
}

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu')
  }

  create() {
    const { width, height } = this.scale
    // Reset registry biar ga nyangkut chapter dari run sebelumnya
    this.registry.set('chapter', 0)
    // Sembunyiin tombol stat mobile (📊) — dia cuma buat GameScene, di menu nimpa tombol kredit
    const attackBtn = document.getElementById('attack-btn')
    if (attackBtn) attackBtn.style.display = 'none'

    // Font size relatif layar — anti overflow di portrait sempit (HP)
    const fs = (w: number, h: number) => Math.round(Math.min(width * w, height * h))
    // Fit-to-width: ukur teks beneran, shrink sampai muat (bukan asal proporsional)
    const fitFont = (text: string, size: number, fam: string, maxW: number) => {
      const ctx = document.createElement('canvas').getContext('2d')
      if (!ctx) return size
      ctx.font = `${size}px ${fam}`
      let s = size
      while (s > 12 && ctx.measureText(text).width > maxW) {
        s -= 2
        ctx.font = `${s}px ${fam}`
      }
      return s
    }

    // Musik lobby
    MusicManager.play(this, 'lobby')

    // Background lobby.png — cover crop (scale maks, center)
    const bgTex = this.textures.get('lobby_bg')
    const bgW = bgTex.getSourceImage().width
    const bgH = bgTex.getSourceImage().height
    const coverScale = Math.max(width / bgW, height / bgH)
    const bg = this.add.image(width / 2, height / 2, 'lobby_bg')
    bg.setDisplaySize(bgW * coverScale, bgH * coverScale)
    bg.setDepth(0)

    // Overlay gelap halus — biar teks & tombol kebaca, judul ngeblend
    const dark = this.add.graphics()
    dark.fillStyle(0x0a0a18, 0.45)
    dark.fillRect(0, 0, width, height)
    dark.fillStyle(0x0a0a18, 0.55)
    dark.fillRect(0, height * 0.55, width, height * 0.45)
    dark.setDepth(1)

    // Judul — blend dengan bg: stroke gelap tebal + glow emas
    const titleSize = fitFont('MELAWAN ZOMBIE', fs(0.13, 0.065), 'Pixelify Sans', width * 0.94)
    this.add
      .text(width / 2, height * 0.2, 'HAQI & TEMAN\nMELAWAN ZOMBIE', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${titleSize}px`,
        color: '#ffd93d',
        align: 'center',
        stroke: '#1a0e00',
        strokeThickness: 10,
        shadow: { offsetX: 0, offsetY: 3, color: '#000000', blur: 8, fill: true },
      })
      .setOrigin(0.5)
      .setDepth(2)

    this.add
      .text(width / 2, height * 0.28, 'Petualangan di Jakarta Timur', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.058, 0.03)}px`,
        color: '#e8e8f0',
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(2)

    const save = loadSave()
    const startStory = (chapter: number) => {
      this.registry.set('chapter', chapter)
      this.sound.play('pickup')
      MusicManager.stop(this)
      this.scene.start('Story')
    }

    // Tombol — rounded rect semi-transparan (glass), border halus, hover scale
    // desc opsional: teks kecil di bawah tombol (deskripsi mode)
    // `ikon` = key ikon pixel yang ditempel di kiri teks. Dulu di sini emoji
    // dijadikan bagian dari string tombol — ukuran & bentuknya beda-beda per
    // OS/font, dan ga nyambung sama gaya pixel game-nya.
    const makeBtn = (text: string, y: number, maxW: number, color: number, border: number, desc?: string, ikon?: string, geserX = 0) => {
      const btnSize = fitFont(text, fs(0.075, 0.038), 'Pixelify Sans', maxW)
      const padX = 30
      const padY = 12
      const t = this.add
        .text(0, 0, text, {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: `${btnSize}px`,
          color: '#ffffff',
        })
        .setOrigin(0.5)
      t.setPosition(width / 2 + geserX, y)
      // Depth 15 → tombol lobby di bawah overlay picker (20) & kredit (30),
      // biar ga nangkring di atas overlay (bug: tombol start keliatan dobel)
      const box = this.add.graphics().setDepth(15)
      const drawBox = () => {
        const w = t.width + padX * 2
        const h = t.height + padY * 2
        box.clear()
        box.fillStyle(color, 0.82)
        box.fillRoundedRect(t.x - w / 2, t.y - h / 2, w, h, 12)
        box.lineStyle(2, border, 0.9)
        box.strokeRoundedRect(t.x - w / 2, t.y - h / 2, w, h, 12)
      }
      drawBox()
      if (ikon) {
        const sz = btnSize * 0.95
        this.add
          .image(t.x - t.width / 2 - sz * 0.62, t.y, iconKey(ikon))
          .setScale(sz / ICON)
          .setOrigin(0.5)
          .setDepth(16)
      }
      t.setDepth(2).setInteractive({ useHandCursor: true })
      t.on('pointerover', () => t.setScale(1.06))
      t.on('pointerout', () => t.setScale(1))
      t.on('pointerdown', () => {
        t.setScale(0.96)
        this.time.delayedCall(80, () => t.setScale(1))
      })
      // Desc — 1 baris pendek di bawah tombol, stroke biar kebaca
      let descT: Phaser.GameObjects.Text | null = null
      if (desc) {
        descT = this.add
          .text(width / 2 + geserX, y + t.height / 2 + padY + 8, desc, {
            fontFamily: '"Pixelify Sans", sans-serif',
            fontSize: `${Math.max(10, fs(0.032, 0.017))}px`,
            color: '#d8d8e8',
            align: 'center',
            stroke: '#000000',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(2)
      }
      return { t, box, drawBox, descT }
    }

    // creditBtn dibikin paling bawah di create(); helper ini baru kepanggil
    // pas user klik tombol, jadi aman (bukan TDZ)
    const hideCredit = () => {
      creditBtn.t.setVisible(false)
      creditBtn.box.setVisible(false)
      lbBtn.t.setVisible(false)
      lbBtn.box.setVisible(false)
    }
    const showCreditBtn = () => {
      creditBtn.t.setVisible(true)
      creditBtn.box.setVisible(true)
      lbBtn.t.setVisible(true)
      lbBtn.box.setVisible(true)
    }

    const showAdventurePicker = () => {
      // Layar pilih hero + job untuk mode adventure
      const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x0a0a18, 0.94).setDepth(20)
      overlay.setInteractive() // blok klik bawah
      // Tombol KREDIT depth-nya 21/22 (di atas overlay) — kalau ga disembunyiin
      // teksnya nembus dan numpuk sama tombol MULAI ADVENTURE
      hideCredit()

      this.add
        .text(width / 2, height * 0.05, 'PILIH KARAKTER ADVENTURE', {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: `${fs(0.085, 0.045)}px`,
          color: '#ffd93d',
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(21)

      let selectedHero = save?.adventureHero ?? 'haqi'
      // Job per karakter: pake save.jobId cuma kalau hero tersimpan = hero ini,
      // selain itu default job karakter (bug: save.jobId nyangkut 'fighter' ke semua karakter)
      const heroDefaultJob = (id: string) => HERO_DEFAULT_JOBS[id] ?? 'fighter'
      let selectedJob = save?.adventureHero === selectedHero && save?.jobId ? save.jobId : heroDefaultJob(selectedHero)
      const heroCards: Phaser.GameObjects.Container[] = []
      const jobBtns: Phaser.GameObjects.Text[] = []
      const heroBoxes: Phaser.GameObjects.Graphics[] = []
      const infoText = this.add
        .text(width / 2, height * 0.72, '', {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: `${fs(0.04, 0.021)}px`,
          color: '#d8d8e8',
          align: 'center',
          stroke: '#000000',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(21)

      const renderInfo = () => {
        const hero = HEROES.find((h) => h.id === selectedHero) ?? HEROES[0]
        const job = JOBS.find((j) => j.id === selectedJob) ?? JOBS[0]
        infoText.setText(
          `${hero.name} — ${job.name}\nSTR ${job.baseStr} | AGI ${job.baseAgi} | LUCK ${job.baseLuck} | VIT ${job.baseVit}\n${job.desc}`
        )
      }

      // Hero selector — 3 kartu portrait
      const cardW = Math.min(120, width * 0.24)
      const gap = cardW + 16
      const startX = width / 2 - gap
      const cardY = height * 0.37
      const cardH = cardW * 1.55

      // Haqi & Shaka pakai foto asli (di-edit gaya pixel). Nafis belum ada
      // fotonya → pakai portrait procedural, bukan lagi fallback emoji.
      const heroPortraitKey = (id: string) => {
        const photo = `portrait_${id}`
        if (this.textures.exists(photo)) return photo
        return generateHeroPortrait(this, id)
      }

      // Foto Haqi & Shaka (~2 MB) baru diunduh SEKARANG, pas picker dibuka —
      // bukan di BootScene. Sambil nunggu, kartunya pakai portrait procedural
      // dan otomatis di-swap begitu fotonya siap.
      const photoFiles: [string, string][] = [
        ['portrait_haqi', 'assets/img/haqi.png'],
        ['portrait_shaka', 'assets/img/shaka.png'],
      ]
      const perluUnduh = photoFiles.filter(([k]) => !this.textures.exists(k))
      if (perluUnduh.length) {
        perluUnduh.forEach(([k, url]) => this.load.image(k, url))
        this.load.once(Phaser.Loader.Events.COMPLETE, () => {
          // Kartu digambar ulang cuma kalau picker-nya masih kebuka
          if (overlay.active) renderHeroCards()
        })
        this.load.start()
      }

      // Crop portrait ke lingkaran via canvas — texture permanen, ga kena transform container (fix tempelan)
      const makeCirclePortrait = (srcKey: string, dstKey: string) => {
        if (this.textures.exists(dstKey)) return
        const src = this.textures.get(srcKey).getSourceImage() as HTMLImageElement
        const size = 128
        const canvas = this.textures.createCanvas(dstKey, size, size)
        if (!canvas) return
        const ctx = canvas.getContext()
        ctx.imageSmoothingEnabled = true
        // Cover-fit: gambar penuh, kelebihan ke tengah
        const s = Math.max(size / src.width, size / src.height)
        const w = src.width * s
        const h = src.height * s
        ctx.drawImage(src, (size - w) / 2, (size - h) / 2, w, h)
        // Buang semua di luar lingkaran → transparan, ga ada tempelan persegi
        ctx.globalCompositeOperation = 'destination-in'
        ctx.beginPath()
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
        ctx.fill()
        canvas.refresh()
      }

      // Digambar ulang kalau foto hero baru selesai diunduh
      const renderHeroCards = () => {
        heroCards.forEach((c) => c.destroy())
        heroBoxes.forEach((b) => b.destroy())
        heroCards.length = 0
        heroBoxes.length = 0
        HEROES.forEach((h, i) => {
        const x = startX + i * gap
        const isSel = h.id === selectedHero

        // Kartu rounded rect
        const box = this.add.graphics().setDepth(21)
        const drawCard = () => {
          box.clear()
          box.fillStyle(0x16182a, 0.92)
          box.fillRoundedRect(x - cardW / 2, cardY - cardH / 2, cardW, cardH, 12)
          box.lineStyle(isSel ? 3 : 1.5, isSel ? 0xffd93d : 0x3a3d55, 1)
          box.strokeRoundedRect(x - cardW / 2, cardY - cardH / 2, cardW, cardH, 12)
        }
        drawCard()
        heroBoxes.push(box)

        const card = this.add.container(x, cardY).setDepth(22)

        // Portrait — haqi/shaka pakai gambar crop lingkaran, nafis fallback
        const portraitKey = heroPortraitKey(h.id)
        if (portraitKey && this.textures.exists(portraitKey)) {
          const circleKey = `${portraitKey}_circle`
          makeCirclePortrait(portraitKey, circleKey)
          const r = cardW * 0.4
          const img = this.add.image(0, -cardH * 0.16, circleKey)
          img.setDisplaySize(r * 2, r * 2)
          card.add(img)
        } else {
          // Fallback: lingkaran + emoji job default
          const circle = this.add.circle(0, -cardH * 0.16, cardW * 0.32, h.color, 0.9).setStrokeStyle(2, 0xffffff, 0.6)
          const emoji = h.id === 'haqi' ? '👊' : h.id === 'shaka' ? '🗡️' : '🏹'
          const em = this.add
            .text(0, -cardH * 0.16, emoji, { fontSize: `${Math.round(cardW * 0.42)}px` })
            .setOrigin(0.5)
          card.add(circle)
          card.add(em)
        }

        // Nama
        const name = this.add
          .text(0, cardH * 0.22, h.name, {
            fontFamily: '"Pixelify Sans", sans-serif',
            fontSize: `${fs(0.05, 0.026)}px`,
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
        card.add(name)

        // Job default di bawah nama
        const dJob = JOBS.find((j) => j.id === (HERO_DEFAULT_JOBS[h.id] ?? 'fighter'))
        const dj = this.add
          .text(0, cardH * 0.22 + fs(0.045, 0.023), dJob?.name ?? '', {
            fontFamily: '"Pixelify Sans", sans-serif',
            fontSize: `${fs(0.04, 0.021)}px`,
            color: '#ffd93d',
          })
          .setOrigin(0.5)
        card.add(dj)

        card.setSize(cardW, cardH)
        card.setInteractive({ useHandCursor: true })
        card.on('pointerdown', () => {
          selectedHero = h.id
          selectedJob = save?.adventureHero === h.id && save?.jobId ? save.jobId : heroDefaultJob(h.id)
          heroCards.forEach((c, ci) => {
            c.setScale(HEROES[ci].id === selectedHero ? 1.06 : 1)
          })
          heroBoxes.forEach((b, bi) => {
            const sel = HEROES[bi].id === selectedHero
            b.clear()
            b.fillStyle(0x16182a, 0.92)
            b.fillRoundedRect(startX + bi * gap - cardW / 2, cardY - cardH / 2, cardW, cardH, 12)
            b.lineStyle(sel ? 3 : 1.5, sel ? 0xffd93d : 0x3a3d55, 1)
            b.strokeRoundedRect(startX + bi * gap - cardW / 2, cardY - cardH / 2, cardW, cardH, 12)
          })
          jobBtns.forEach((b) => b.setBackgroundColor(b.getData('jobId') === selectedJob ? '#e67e22' : '#2a2c38'))
          renderInfo()
        })
        card.setScale(isSel ? 1.06 : 1)
        heroCards.push(card)
        })
      }
      renderHeroCards()

      // Job selector — 3 tombol
      this.add
        .text(width / 2, height * 0.52, 'PILIH JOB:', {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: `${fs(0.048, 0.025)}px`,
          color: '#a8dadc',
          stroke: '#000000',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(21)
      const jobW = Math.min(110, width * 0.22)
      const jGap = jobW + 10
      const jStart = width / 2 - jGap
      JOBS.forEach((j, i) => {
        const x = jStart + i * jGap
        const y = height * 0.59
        const btn = this.add
          .text(x, y, j.name, {
            fontFamily: '"Pixelify Sans", sans-serif',
            fontSize: `${fs(0.042, 0.022)}px`,
            color: '#ffffff',
            backgroundColor: j.id === selectedJob ? '#e67e22' : '#2a2c38',
            padding: { x: 10, y: 10 },
          })
          .setOrigin(0.5)
          .setDepth(21)
          .setInteractive({ useHandCursor: true })
        btn.on('pointerdown', () => {
          selectedJob = j.id
          jobBtns.forEach((b) => b.setBackgroundColor(b.getData('jobId') === selectedJob ? '#e67e22' : '#2a2c38'))
          renderInfo()
        })
        btn.setData('jobId', j.id)
        jobBtns.push(btn)
      })

      // Tombol start + back
      const startBtn = makeBtn('MULAI ADVENTURE', height * 0.86, width * 0.7, 0x8e44ad, 0xd9a0ff, undefined, 'sword')
      startBtn.t.setDepth(22)
      startBtn.t.on('pointerdown', () => {
        // ===== MULAI DARI AWAL = beneran dari awal =====
        // Dulu di sini seluruh save lama di-merge (`...base`) dan cuma `floor`
        // yang direset. Akibatnya "mulai dari awal" tetap bawa level, XP,
        // gold, stat, senjata, dan armor — pemain mulai lagi di lantai 1
        // dengan hero level 30.
        //
        // Yang DIRESET: progres satu ronde (level/XP/gold/stat/senjata/armor).
        // Yang DIPERTAHANKAN: progres story (`chapter`) — mulai ulang
        // adventure ga boleh ngehapus cerita — plus hero terbuka & kosmetik
        // yang udah dibeli, karena itu milik permanen, bukan progres ronde.
        const base: SaveData = save ?? {
          chapter: 0,
          weaponId: 'stick',
          hp: 5,
          unlockedHeroes: ['haqi'],
        }
        saveGame({
          chapter: base.chapter ?? 0,
          unlockedHeroes: base.unlockedHeroes ?? ['haqi'],
          ownedCosmetics: base.ownedCosmetics ?? [],
          cosmeticId: base.cosmeticId ?? 'none',
          hp: 5,
          level: 1,
          xp: 0,
          gold: 0,
          statPoints: 0,
          stats: { str: 0, agi: 0, luck: 0, vit: 0 },
          weaponId: 'stick',
          armorId: 'none',
          mode: 'adventure',
          floor: 1,
          adventureHero: selectedHero,
          jobId: selectedJob,
        })
        this.registry.set('mode', 'adventure')
        this.registry.set('floor', 1)
        this.sound.play('pickup')
        MusicManager.stop(this)
        this.scene.start('Game')
      })
      const backBtn = makeBtn('TUTUP', height * 0.94, width * 0.5, 0xe74c3c, 0xff9a9a, undefined, 'cross')
      backBtn.t.setDepth(22)
      backBtn.t.on('pointerdown', () => {
        showCreditBtn()
        overlay.destroy()
        heroCards.forEach((c) => c.destroy())
        heroBoxes.forEach((b) => b.destroy())
        jobBtns.forEach((b) => b.destroy())
        infoText.destroy()
        startBtn.t.destroy()
        startBtn.box.destroy()
        backBtn.t.destroy()
        backBtn.box.destroy()
      })

      renderInfo()
    }

    // ===== Tata letak menu =====
    // Dulu tiap varian dapat tombol besar sendiri (STORY-LANJUT, STORY-BARU,
    // ADVENTURE, MABAR, PAPAN SKOR, KREDIT = 6 baris) dan layarnya penuh
    // sampai deskripsi tombol tumpang tindih.
    //
    // Sekarang: 3 tombol besar (satu per mode) + tautan kecil "mulai dari
    // awal" nempel di bawahnya. Mode yang belum punya progres ga nampilin
    // tautan itu sama sekali.
    const linkUlang = (y: number, label: string, cb: () => void) => {
      const t = this.add
        .text(width / 2, y, label, {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: `${Math.max(11, fs(0.03, 0.016))}px`,
          color: '#ffb84d',
          stroke: '#1a0e00',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(16)
        .setInteractive({ useHandCursor: true })
      t.on('pointerover', () => t.setColor('#ffd93d'))
      t.on('pointerout', () => t.setColor('#ffb84d'))
      t.on('pointerdown', cb)
      return t
    }

    const adaStory = !!save && (save.chapter ?? 0) > 0
    // Sengaja TIDAK ngecek save.mode. `mode` cuma nyimpan mode yang TERAKHIR
    // dimainkan, jadi begitu pemain nyoba story sekali, progres adventure-nya
    // langsung kelihatan hilang dari menu padahal floor-nya masih tersimpan.
    // `floor` cuma pernah diisi mode adventure, jadi itu penanda yang benar.
    //
    // Batasnya >= 1, bukan > 1: pemain yang masih di lantai 1 pun harus bisa
    // buka pemilih karakter buat ganti hero/job atau mulai ulang.
    const adaAdventure = !!save && (save.floor ?? 0) >= 1

    // --- STORY ---
    const yStory = height * 0.36
    const story = makeBtn(
      adaStory ? 'MODE STORY — LANJUT' : 'MODE STORY',
      yStory, width * 0.8, 0x2ecc71, 0x9dffc8,
      adaStory ? `Lanjut Bab ${save!.chapter + 1} • cerita 8 bab` : 'Cerita 8 bab — buka party & senjata',
      'book'
    )
    story.t.on('pointerdown', () => startStory(adaStory ? save!.chapter : 0))
    if (adaStory) {
      linkUlang(yStory + height * 0.075, 'mulai dari awal', () => {
        clearSave()
        startStory(0)
      })
    }

    // --- ADVENTURE ---
    const yAdv = height * 0.53
    const adv = makeBtn(
      adaAdventure ? 'ADVENTURE — LANJUT' : 'MODE ADVENTURE',
      yAdv, width * 0.8, 0x8e44ad, 0xd9a0ff,
      adaAdventure ? `Lanjut Lantai ${save!.floor} • level ${save!.level ?? 1}` : 'Endless — makin dalam makin susah',
      'map'
    )
    adv.t.on('pointerdown', () => {
      if (!adaAdventure) {
        showAdventurePicker()
        return
      }
      // Lanjut: langsung masuk pakai hero/job/floor tersimpan, ga usah
      // lewat pemilih karakter lagi
      this.registry.set('mode', 'adventure')
      this.registry.set('floor', save!.floor ?? 1)
      this.registry.remove('netRole')
      this.registry.remove('netFloor')
      this.sound.play('pickup')
      MusicManager.stop(this)
      this.scene.start('Game')
    })
    // Tautan ini SELALU ada selama ada save — bukan cuma waktu progresnya
    // dalam. Selain buat mulai ulang, ini satu-satunya jalan ke pemilih
    // karakter; tanpa itu pemain yang udah jalan ga bisa ganti hero/job lagi.
    // Adventure "mulai dari awal" ga menghapus save story — pemilih karakter
    // cuma nyetel floor balik ke 1.
    if (save) {
      linkUlang(yAdv + height * 0.075, 'ganti karakter / mulai dari awal', () => showAdventurePicker())
    }

    // --- MABAR ---
    const coop = makeBtn('MAIN BERSAMA', height * 0.7, width * 0.8, 0x2ecc71, 0x9dffc8,
      'Co-op 2-4 pemain — level selalu mulai dari nol', 'party')
    coop.t.on('pointerdown', () => {
      this.sound.play('pickup')
      MusicManager.stop(this)
      this.scene.start('Lobby')
    })

    // Versi
    this.add
      .text(width / 2, height * 0.97, `v${GAME_VERSION}-Beta-Haqi`, {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.036, 0.019)}px`,
        color: '#c8c8dc',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(2)

    // ===== Menu KREDIT =====
    const showCredits = () => {
      const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x0a0a18, 0.95).setDepth(30)
      overlay.setInteractive()

      this.add
        .text(width / 2, height * 0.07, 'KREDIT & UCAPAN TERIMA KASIH', {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: `${fs(0.08, 0.042)}px`,
          color: '#ffd93d',
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(31)

      const lines = [
        'MUSIK',
        'Lobby — "Signal To Noise" oleh Scott Buckley',
        'Tema lain — CC0 dari OpenGameArt.org',
        '  (mrpoly, skarn23, pauliuw, yd, XCVG)',
        '',
        'ASSET GRAFIS',
        'Kenney.nl — RPG Urban Pack,',
        '  Roguelike Modern City, RPG Audio (CC0)',
        '',
        'DEVELOPER',
        'Garilla dan team',
        '',
        'TIM GHIBAH',
        'Aldo Kumis, Hidayat Kiw, Muzi, Eko cabul',
      ]

      let y = height * 0.16
      const creditsTexts: Phaser.GameObjects.Text[] = []
      for (const ln of lines) {
        const isHeader = ln.endsWith('MUSIK') || ln.endsWith('GRAFIS') || ln.endsWith('BACKGROUND') || ln.endsWith('DEVELOPER') || ln.endsWith('GHIBAH')
        creditsTexts.push(
          this.add
            .text(width / 2, y, ln, {
              fontFamily: '"Pixelify Sans", sans-serif',
              fontSize: `${fs(isHeader ? 0.048 : 0.034, isHeader ? 0.025 : 0.018)}px`,
              color: isHeader ? '#ffd93d' : '#d8d8e8',
              align: 'center',
              stroke: '#000000',
              strokeThickness: 2,
            })
            .setOrigin(0.5)
            .setDepth(31)
        )
        y += isHeader ? height * 0.062 : height * 0.045
      }

      const closeBtn = makeBtn('TUTUP', height * 0.9, width * 0.5, 0xe74c3c, 0xff9a9a, undefined, 'cross')
      closeBtn.t.setDepth(32)
      closeBtn.box.setDepth(31)
      closeBtn.t.on('pointerdown', () => {
        overlay.destroy()
        creditsTexts.forEach((t) => t.destroy())
        closeBtn.t.destroy()
        closeBtn.box.destroy()
      })
    }

    // ===== Papan skor (panel DOM, sama pola kayak toko) =====
    const showLeaderboard = () => {
      if (document.getElementById('lb-panel')) return
      const panel = document.createElement('div')
      panel.id = 'lb-panel'
      panel.style.cssText =
        'position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.72)'

      const render = () => {
        const top = topScores(10)
        const me = getPlayerName()
        const rows = top.length
          ? top
              .map((e, i) => {
                const medal =
                  i < 3 ? iconImg(this, `medal${i + 1}`, 20) : `${i + 1}.`
                const detail =
                  e.mode === 'adventure' ? `Floor ${e.floor}` : `Bab ${e.chapter + 1}`
                const mine = e.name === me ? ' lb-me' : ''
                return `<div class="lb-row${mine}">
                  <span class="lb-rank">${medal}</span>
                  <span class="lb-name">${escapeHtml(e.name)}<br/><small>${detail} • Lv.${e.level} • ${e.kills} kill</small></span>
                  <span class="lb-score">${e.score.toLocaleString('id-ID')}</span>
                </div>`
              })
              .join('')
          : '<p style="color:#9a9ab0;text-align:center;margin:18px 0">Belum ada skor. Main dulu!</p>'

        panel.innerHTML = `
          <div id="lb-box">
            <h2>${iconImg(this, 'trophy', 22)} Papan Skor</h2>
            <div class="lb-sub">Nama kamu: <b>${escapeHtml(me)}</b> — skor tersimpan di browser ini</div>
            ${rows}
            <div class="lb-actions">
              <button id="lb-rename">✎ Ganti Nama</button>
              <button id="lb-close">TUTUP</button>
            </div>
          </div>`

        panel.querySelector('#lb-close')!.addEventListener('click', () => panel.remove())
        panel.querySelector('#lb-rename')!.addEventListener('click', () => {
          const input = window.prompt('Nama kamu (maks 16 huruf):', me)
          if (input !== null) {
            setPlayerName(input)
            render()
          }
        })
      }
      render()
      document.body.appendChild(panel)
    }

    // Papan skor & kredit disejajarkan dalam satu baris — dulu dua baris
    // terpisah dan bikin bagian bawah menu sesak
    const lbBtn = makeBtn('PAPAN SKOR', height * 0.87, width * 0.34, 0x8a6a1a, 0xffd93d, undefined, 'trophy', -width * 0.2)
    lbBtn.box.setDepth(21)
    lbBtn.t.setDepth(22)
    lbBtn.t.on('pointerdown', () => showLeaderboard())

    const creditBtn = makeBtn('KREDIT', height * 0.87, width * 0.26, 0x2c3e50, 0x8fa3b8, undefined, 'book', width * 0.22)
    creditBtn.box.setDepth(21)
    creditBtn.t.setDepth(22)
    creditBtn.t.on('pointerdown', () => showCredits())
  }
}
