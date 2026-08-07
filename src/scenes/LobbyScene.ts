import Phaser from 'phaser'
import { MusicManager } from '../audio'
import { loadSave, saveGame, HEROES, JOBS, HERO_DEFAULT_JOBS } from '../config'
import { getPlayerName } from '../leaderboard'
import { NetHost } from '../net/NetHost'
import { NetClient } from '../net/NetClient'
import type { PlayerProfile } from '../net/types'

// ===== LobbyScene — hub co-op =====
// Player 1 (host): bikin room → kode 4 digit → share ke temen.
// Player 2-4 (client): join via kode. Semua prepare di sini, terus bareng-bareng
// ke GameScene mode multiplayer (host = GameScene normal + NetHost, client =
// GameScene render-snapshot + NetClient).

export class LobbyScene extends Phaser.Scene {
  private host: NetHost | null = null
  private client: NetClient | null = null

  constructor() {
    super('Lobby')
  }

  create() {
    const { width, height } = this.scale

    // Musik lobby
    MusicManager.play(this, 'lobby')

    // Background — reuse lobby_bg
    const bgTex = this.textures.get('lobby_bg')
    const bgW = bgTex.getSourceImage().width
    const bgH = bgTex.getSourceImage().height
    const coverScale = Math.max(width / bgW, height / bgH)
    const bg = this.add.image(width / 2, height / 2, 'lobby_bg')
    bg.setDisplaySize(bgW * coverScale, bgH * coverScale)

    const dark = this.add.graphics()
    dark.fillStyle(0x0a0a18, 0.6)
    dark.fillRect(0, 0, width, height)

    // Judul
    this.add
      .text(width / 2, height * 0.14, 'MAIN BERSAMA', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.06)}px`,
        color: '#ffd93d',
        align: 'center',
        stroke: '#1a0e00',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(2)

    this.add
      .text(width / 2, height * 0.2, 'Co-op 2-4 pemain online', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.028)}px`,
        color: '#9a9ab0',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(2)

    const mkBtn = (label: string, y: number, color: number, border: number, cb: () => void) => {
      const t = this.add
        .text(0, 0, label, {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: `${Math.round(height * 0.045)}px`,
          color: '#ffffff',
        })
        .setOrigin(0.5)
      t.setPosition(width / 2, y)
      const box = this.add.graphics().setDepth(15)
      const draw = () => {
        const w = t.width + 48
        const h = t.height + 24
        box.clear()
        box.fillStyle(color, 0.85)
        box.fillRoundedRect(t.x - w / 2, t.y - h / 2, w, h, 14)
        box.lineStyle(2, border, 0.9)
        box.strokeRoundedRect(t.x - w / 2, t.y - h / 2, w, h, 14)
      }
      draw()
      t.setDepth(2).setInteractive({ useHandCursor: true })
      t.on('pointerover', () => t.setScale(1.06))
      t.on('pointerout', () => t.setScale(1))
      t.on('pointerdown', () => t.setScale(0.96))
      t.on('pointerup', () => {
        t.setScale(1)
        cb()
      })
    }

    mkBtn('BUAT RUANG (HOST)', height * 0.4, 0x2ecc71, 0x9dffc8, () => this.enterHost())
    mkBtn('MASUK KODE', height * 0.56, 0x3498db, 0x9fe8ff, () => this.enterJoin())

    this.add
      .text(width / 2, height * 0.7, 'Butuh koneksi internet & backend gratis PeerJS.', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.022)}px`,
        color: '#666681',
        align: 'center',
        wordWrap: { width: width * 0.85 },
      })
      .setOrigin(0.5)
      .setDepth(2)

    this.add
      .text(width / 2, height * 0.77, 'KEMBALI', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.032)}px`,
        color: '#e74c3c',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        this.cleanupNet()
        this.scene.start('Menu')
      })

    // PENTING: shutdown juga kejadian waktu kita SENGAJA pindah ke Game.
    // Dulu di situ cleanupNet() ikut jalan -> host.cleanup() nyiarin
    // 'roomClosed' + nutup semua koneksi, dan client.disconnect() mutusin
    // dirinya sendiri. Jadi begitu MULAI ditekan, semua orang keputus.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.serahTerima) return // koneksi dioper ke GameScene, biarkan hidup
      this.cleanupNet()
    })
  }

  // ===== HOST =====
  private enterHost() {
    this.cleanupNet()
    const host = new NetHost()
    this.host = host
    const name = getPlayerName() || 'Pemain1'

    // Panel overlay
    const panel = this.add.graphics().setDepth(30)
    panel.fillStyle(0x0a0a18, 0.92)
    panel.fillRect(0, 0, this.scale.width, this.scale.height)

    const { width, height } = this.scale
    const codeText = this.add
      .text(width / 2, height * 0.30, '…', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.1)}px`,
        color: '#ffd93d',
        stroke: '#1a0e00',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(31)

    const statusText = this.add
      .text(width / 2, height * 0.38, 'Membuat ruang…', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.028)}px`,
        color: '#9a9ab0',
      })
      .setOrigin(0.5)
      .setDepth(31)

    const playersText = this.add
      .text(width / 2, height * 0.45, '', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.026)}px`,
        color: '#e8e8f0',
        align: 'center',
        wordWrap: { width: width * 0.85 },
      })
      .setOrigin(0.5)
      .setDepth(31)

    // Pilih karakter sebelum mulai — berlaku buat host juga, bukan cuma client
    this.buatPemilihKarakter(height * 0.58, height * 0.68)

    const startBtn = this.add
      .text(width / 2, height * 0.84, 'MULAI (butuh ≥1 teman)', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.04)}px`,
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(31)
      .setInteractive({ useHandCursor: true })
      .setAlpha(0.4)

    const refresh = () => {
      const n = host.clientCount()
      const ok = n >= 2
      startBtn.setAlpha(ok ? 1 : 0.4)
      startBtn.setText(ok ? 'MULAI MAIN' : `MULAI — pemain: ${n}/4`)
      return ok
    }

    // Diagnostik jaringan host — ditampilkan di layar, bukan cuma console.
    // Kalau hasilnya 0 kandidat, client dijamin bakal nyangkut, jadi lebih
    // baik ketahuan di sini duluan daripada nunggu timeout 20 detik di sana.
    const netText = this.add
      .text(width / 2, height * 0.90, 'Cek jaringan…', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.026)}px`,
        color: '#9a9ab0',
        align: 'center',
        wordWrap: { width: width * 0.86 },
      })
      .setOrigin(0.5)
      .setDepth(31)

    host.onOpen(() => {
      codeText.setText(host.roomCode())
      statusText.setText('Share kode ini ke temanmu')
      host.setHostProfile(this.buildProfile(name))
      refresh()

      void NetHost.probeNetwork().then((r) => {
        if (r.jumlah === 0) {
          netText.setColor('#ff6b6b')
          netText.setText(
            `⚠ Jaringan host: 0 kandidat ICE (policy ${r.policy}).\n` +
              (r.policy === 'relay'
                ? 'Tab ini masih pakai config lama — reload penuh (Cmd+Shift+R).'
                : 'Browser/jaringan memblokir WebRTC. Coba matikan VPN/adblock.')
          )
        } else {
          netText.setColor('#74c69d')
          netText.setText(`✓ Jaringan host siap — ${r.jumlah} kandidat (${r.tipe.join(', ')})`)
        }
      })
    })
    host.onError((err) => {
      statusText.setText(`Gagal: ${err}`)
    })
    // WAJIB: register listener koneksi client — tanpa ini host ga terima join
    host.onConnection(() => {
      refresh()
    })
    host.onLobby = () => {
      const others = host.lobbyList().filter((p) => p.id !== 0)
      playersText.setText(
        others.length === 0
          ? 'Menunggu pemain lain…'
          : others.map((p) => `${p.name} ${p.ready ? '— siap' : '— menunggu'}`).join('\n')
      )
      refresh()
    }

    startBtn.on('pointerdown', () => {
      if (!refresh()) return
      host.sendStart()
      this.registry.set('netRole', 'host')
      this.registry.set('netHost', host)
      // Ronde baru selalu mulai dari floor 1. registry.netFloor bertahan
      // lewat scene.restart() (itu gunanya), jadi harus di-reset di sini —
      // kalau tidak, mabar berikutnya nyambung ke floor ronde sebelumnya.
      this.registry.set('netFloor', 1)
      // Buang penanda ronde -> GameScene nge-reset level/gold/stat ke nol.
      // Tanpa ini, keluar room lalu join room baru bikin level & gold kebawa.
      this.registry.remove('netLanjut')
      this.simpanPilihan()
      this.serahTerima = true
      this.scene.start('Game')
    })

    this.add
      .text(width / 2, height * 0.95, 'BATAL', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.032)}px`,
        color: '#e74c3c',
      })
      .setOrigin(0.5)
      .setDepth(31)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        this.cleanupNet()
        this.scene.start('Menu')
      })
  }

  // ===== CLIENT =====
  private enterJoin() {
    this.cleanupNet()
    const { width, height } = this.scale
    const name = getPlayerName() || 'Pemain'

    const panel = this.add.graphics().setDepth(30)
    panel.fillStyle(0x0a0a18, 0.92)
    panel.fillRect(0, 0, width, height)

    const codeText = this.add
      .text(width / 2, height * 0.28, '____', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.08)}px`,
        color: '#ffd93d',
        stroke: '#1a0e00',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(31)

    const statusText = this.add
      .text(width / 2, height * 0.36, 'Masukkan kode ruangan', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.028)}px`,
        color: '#9a9ab0',
      })
      .setOrigin(0.5)
      .setDepth(31)

    // Client juga pilih karakter sendiri — profilnya dikirim ke host saat welcome
    this.buatPemilihKarakter(height * 0.52, height * 0.62)

    const joinBtn = this.add
      .text(width / 2, height * 0.84, 'MASUK', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.04)}px`,
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(31)
      .setInteractive({ useHandCursor: true })
      .setAlpha(0.4)

    // Input kode via DOM (mobile friendly)
    const input = document.createElement('input')
    input.type = 'tel'
    input.maxLength = 4
    input.inputMode = 'numeric'
    input.placeholder = '0000'
    input.style.cssText = `
      position: fixed; top: 52%; left: 50%; transform: translateX(-50%);
      width: 170px; padding: 12px; text-align:center; z-index: 200;
      font-family:'Pixelify Sans',sans-serif; font-size:26px;
      color:#ffd93d; background:#16182a; border:2px solid #ffd93d; border-radius:12px; outline:none;
    `
    document.body.appendChild(input)

    let code = ''
    input.addEventListener('input', () => {
      code = input.value.replace(/\D/g, '').slice(0, 4)
      codeText.setText(code.padEnd(4, '_'))
      joinBtn.setAlpha(code.length === 4 ? 1 : 0.4)
    })
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') doJoin()
    })
    setTimeout(() => input.focus(), 100)

    const doJoin = () => {
      if (code.length !== 4) return
      input.remove()
      joinBtn.destroy()

      const client = new NetClient()
      this.client = client
      client.onStatus = (msg) => {
        statusText.setText(msg)
      }
      statusText.setText('Membuat identitas…')

      client.onError = (msg) => {
        statusText.setText(`Gagal: ${msg}`)
      }
      client.onConnected = () => {
        statusText.setText('Terhubung — otomatis siap, tunggu host mulai')
        client.sendReady()
      }
      client.onRoomClosed = () => {
        statusText.setText('Room ditutup host.')
        setTimeout(() => {
          this.cleanupNet()
          this.scene.start('Menu')
        }, 1500)
      }
      client.onStart = () => {
        this.registry.set('netRole', 'client')
        this.registry.set('netClient', client)
        // Mulai dari floor 1; kalau host udah lebih dalam, snapshot pertama
        // yang bakal narik client ke floor host (lihat syncClientHeroes).
        this.registry.set('netFloor', 1)
        this.registry.remove('netLanjut')
        this.simpanPilihan()
        this.serahTerima = true
        this.scene.start('Game')
      }

      client.join(code, name, this.buildProfile(name))
    }

    joinBtn.on('pointerdown', doJoin)

    this.add
      .text(width / 2, height * 0.93, 'BATAL', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.round(height * 0.032)}px`,
        color: '#e74c3c',
      })
      .setOrigin(0.5)
      .setDepth(31)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        input.remove()
        this.cleanupNet()
        this.scene.start('Menu')
      })
  }

  // Pilihan karakter di lobby — dipakai host & client. Default dari save
  // terakhir, tapi bisa diganti sebelum masuk game.
  private pilihHero = ''
  private pilihJob = ''

  // Panel pilih karakter: 3 hero + 3 job, dipakai di layar HOST maupun CLIENT
  private buatPemilihKarakter(yHero: number, yJob: number) {
    const { width, height } = this.scale
    const save = loadSave()
    if (!this.pilihHero) this.pilihHero = save?.adventureHero ?? 'haqi'
    if (!this.pilihJob) this.pilihJob = HERO_DEFAULT_JOBS[this.pilihHero] ?? 'fighter'

    const fs = (w: number, h: number) => Math.round(Math.min(width * w, height * h))
    const mkRow = <T extends { id: string; name: string }>(
      items: T[],
      y: number,
      getPilih: () => string,
      setPilih: (id: string) => void
    ) => {
      const btns: Phaser.GameObjects.Text[] = []
      const lebar = Math.min(108, width * 0.28)
      const jarak = lebar + 8
      const x0 = width / 2 - jarak
      const cat = () =>
        btns.forEach((b) =>
          b.setBackgroundColor(b.getData('id') === getPilih() ? '#e67e22' : '#2a2c38')
        )
      items.forEach((it, i) => {
        const b = this.add
          .text(x0 + i * jarak, y, it.name, {
            fontFamily: '"Pixelify Sans", sans-serif',
            fontSize: `${fs(0.038, 0.02)}px`,
            color: '#ffffff',
            padding: { x: 8, y: 8 },
          })
          .setOrigin(0.5)
          .setDepth(31)
          .setInteractive({ useHandCursor: true })
        b.setData('id', it.id)
        b.on('pointerdown', () => {
          setPilih(it.id)
          cat()
        })
        btns.push(b)
      })
      cat()
      return cat
    }

    this.add
      .text(width / 2, yHero - fs(0.05, 0.026), 'PILIH KARAKTER', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.04, 0.021)}px`,
        color: '#a8dadc',
      })
      .setOrigin(0.5)
      .setDepth(31)

    let catJob = () => {}
    mkRow(HEROES, yHero, () => this.pilihHero, (id) => {
      this.pilihHero = id
      // Ganti hero -> job ikut default hero itu, biar ga nyangkut job lama
      this.pilihJob = HERO_DEFAULT_JOBS[id] ?? 'fighter'
      catJob()
    })
    catJob = mkRow(JOBS, yJob, () => this.pilihJob, (id) => {
      this.pilihJob = id
    })
  }

  // GameScene bikin hero lokal dari save (adventureHero/jobId), BUKAN dari
  // profil yang dikirim ke host. Jadi pilihan lobby harus diturunkan ke save
  // dulu — kalau tidak, pemain milih Shaka tapi yang muncul tetap Haqi.
  // Cuma turunin PILIHAN (hero & job) ke save — progres ronde mabar sengaja
  // ga disimpan. Dulu di sini `mode` & `floor` ikut ditulis, jadi save
  // adventure solo ketimpa tiap kali buka lobby.
  private simpanPilihan() {
    const save = loadSave()
    if (!save) return
    saveGame({
      ...save,
      adventureHero: this.pilihHero || save.adventureHero || 'haqi',
      jobId: this.pilihJob || save.jobId || 'fighter',
    })
  }

  // Profil awal mabar — SELALU dari nol.
  //
  // Yang dibawa dari save cuma PILIHAN (hero, job, kosmetik); level, stat,
  // senjata, dan armor sengaja direset. Kalau ikut save, pemain yang solo-nya
  // udah level 40 langsung masuk mabar dengan hero overpower — dan host bakal
  // bikin hero dia pakai angka itu juga, jadi ga adil buat yang lain.
  private buildProfile(name: string): PlayerProfile {
    const save = loadSave()
    return {
      name,
      heroId: this.pilihHero || save?.adventureHero || 'haqi',
      jobId: this.pilihJob || save?.jobId || 'fighter',
      weaponId: 'stick',
      armorId: 'none',
      cosmeticId: save?.cosmeticId ?? 'none',
      level: 1,
      stats: { str: 0, agi: 0, luck: 0, vit: 0 },
    }
  }

  // true = lagi pindah ke GameScene dan koneksinya sengaja diwariskan,
  // jadi jangan diputus waktu scene ini shutdown
  private serahTerima = false

  private cleanupNet() {
    try {
      this.host?.cleanup()
    } catch {
      // ignore
    }
    try {
      this.client?.disconnect()
    } catch {
      // ignore
    }
    this.host = null
    this.client = null
  }
}
