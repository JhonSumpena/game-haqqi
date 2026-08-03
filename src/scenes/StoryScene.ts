import Phaser from 'phaser'
import { ensureStoryBg } from '../art/story_bg'

interface ChapterDef {
  title: string
  story: string[]
  next?: string // nama scene tujuan
}

// Cerita dari Haqi (anak user) + Bab 8 buatan gw
export const CHAPTERS: ChapterDef[] = [
  {
    title: 'Bab 1: Malam Mengaji',
    story: [
      'Hari Selasa malam, Haqi, Shaka dan Nafis pergi mengaji bersama.',
      'Haqi di posisi depan — dan betapa kagetnya dia melihat sekerumunan zombie yang sangat seram!',
      'Mereka berlari berbalik arah. Haqi mengambil kayu besar dan tajam, lalu membagikannya ke teman-temannya.',
      'Haqi memukul zombie itu... dan zombie itu malah melarikan diri!',
      'Mereka pun segera pulang ke rumah masing-masing.',
    ],
    next: 'Game',
  },
  {
    title: 'Bab 2: Sepeda ke Taman',
    story: [
      'Keesokan harinya, sepulang sekolah, Nafis mengajak Haqi sepedaan ke taman.',
      '"Haqi, ayok kita sepedaan ke taman!" — "IYAK!"',
      'Mereka bermain sepeda sampai sore hari, lalu pulang.',
    ],
    next: 'Game',
  },
  {
    title: 'Bab 3: Rumah Berantakan',
    story: [
      'Saat Haqi membuka pintu rumah, rumahnya sepi dan sangat berantakan.',
      'Dia melihat coretan di dinding... seperti tulisan pesan!',
      'Ada potongan peta yang robek. Kelihatannya seperti petunjuk!',
    ],
    next: 'Puzzle',
  },
  {
    title: 'Bab 4: Membangunkan Nafis',
    story: [
      'Malam harinya, Haqi berlari ke rumah Nafis dan membangunkannya.',
      'Nafis ikut membantu. Bersama-sama mereka menyusun potongan peta.',
      'Peta menunjukkan jalan ke markas zombie... dan Shaka ada di sana!',
    ],
    next: 'Game',
  },
  {
    title: 'Bab 5: Jalan Raya Sepi',
    story: [
      'Hari mulai gelap. Jalan raya Jakarta sepi, mobil-mobil berserakan.',
      'Mereka harus menyebrang dengan hati-hati. Zombie bisa muncul kapan saja!',
    ],
    next: 'Game',
  },
  {
    title: 'Bab 6: Kantor Polisi',
    story: [
      'Mereka sampai di kantor polisi. Di sana mereka menemukan senjata!',
      'Senjata polisi lebih kuat dari kayu. Haqi upgrade senjatanya!',
    ],
    next: 'Game',
  },
  {
    title: 'Bab 7: Menuju Sarang Zombie',
    story: [
      'Dari kantor polisi, mereka berjalan menuju sarang zombie.',
      'Semakin dekat, semakin banyak zombie berkumpul. Mereka harus siap!',
      'BERSAMBUNG...',
    ],
    next: 'Game',
  },
  {
    title: 'Bab 8: Selamatkan Shaka!',
    story: [
      'Di sarang zombie, mereka menemukan Shaka! Dia dikurung di kandang.',
      'Tapi... ada ZOMBIE RAJA yang menjaga! Zombie raksasa dan sangat kuat!',
      'Kalahkan zombie raja, selamatkan Shaka, dan pulang ke rumah!',
    ],
    next: 'Game',
  },
]

export class StoryScene extends Phaser.Scene {
  private chapterIndex = 0
  private lineIndex = 0
  private storyText!: Phaser.GameObjects.Text
  private chapterKey!: Phaser.Input.Keyboard.Key

  constructor() {
    super('Story')
  }

  // Cuma unduh background bab yang lagi dibuka. Dulu kedelapan gambar
  // di-preload di BootScene walau pemain cuma lihat satu.
  preload() {
    if (this.registry.get('mode') === 'adventure') return
    const idx = this.registry.get('chapter') ?? 0
    const key = `story_bab${idx + 1}`
    if (this.textures.exists(key)) return
    // File-nya boleh belum ada — StoryScene otomatis jatuh ke background procedural
    this.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, () => {})
    this.load.image(key, `assets/story/bab${idx + 1}.png`)
  }

  create() {
    const { width, height } = this.scale
    // Font size relatif layar — anti overflow di portrait sempit (HP)
    const fs = (w: number, h: number) => Math.round(Math.min(width * w, height * h))
    // Fit-to-width: shrink sampai muat lebar layar (judul bab panjang)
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
    this.chapterIndex = 0
    this.lineIndex = 0

    // Ambil data chapter dari registry (dikirim dari scene sebelumnya)
    const startIdx = this.registry.get('chapter') ?? 0
    this.chapterIndex = startIdx

    // Mode adventure — skip cutscene, langsung ke Game
    if (this.registry.get('mode') === 'adventure') {
      this.scene.start('Game')
      return
    }

    const chapter = CHAPTERS[this.chapterIndex]
    if (!chapter) {
      this.scene.start('Game')
      return
    }

    // Background per bab. Prioritas: gambar asli di assets/story/babN.png.
    // Kalau file-nya belum ada, pakai scene procedural (art/story_bg.ts) —
    // jadi semua bab tetap ada latarnya, tinggal ditimpa kalau gambarnya jadi.
    const imgKey = `story_bab${this.chapterIndex + 1}`
    const bgKey = this.textures.exists(imgKey) ? imgKey : ensureStoryBg(this, this.chapterIndex)
    const src = this.textures.get(bgKey).getSourceImage()
    const cover = Math.max(width / src.width, height / src.height)
    this.add
      .image(width / 2, height / 2, bgKey)
      .setDisplaySize(src.width * cover, src.height * cover)
      .setDepth(0)

    // Peredup: tipis di seluruh layar + pita lebih gelap di area teks,
    // biar cerita tetap kebaca di atas gambar seramai apa pun
    const dark = this.add.graphics().setDepth(1)
    dark.fillStyle(0x080a14, 0.34)
    dark.fillRect(0, 0, width, height)
    dark.fillStyle(0x080a14, 0.55)
    dark.fillRect(0, height * 0.4, width, height * 0.32)
    dark.fillStyle(0x080a14, 0.45)
    dark.fillRect(0, 0, width, height * 0.26)

    // Judul bab — fit-to-width biar ga kepotong ("Bab 7: Menuju Sarang Zombie" panjang)
    const titleSize = fitFont(chapter.title, fs(0.12, 0.058), 'Pixelify Sans', width * 0.9)
    this.add
      .text(width / 2, height * 0.15, chapter.title, {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${titleSize}px`,
        color: '#ffd93d',
        stroke: '#8b0000',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(2)

    this.storyText = this.add
      .text(width / 2, height * 0.55, '', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.072, 0.038)}px`,
        color: '#e8e8f0',
        align: 'center',
        wordWrap: { width: width * 0.8 },
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(2)

    this.add
      .text(width / 2, height * 0.88, 'KLIK / TEKAN SPASI untuk lanjut ▶', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.05, 0.025)}px`,
        color: '#a8dadc',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(2)

    // Input
    this.chapterKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)
    this.input.on('pointerdown', () => this.nextLine())

    this.showLine()
  }

  private showLine() {
    const chapter = CHAPTERS[this.chapterIndex]
    const line = chapter.story[this.lineIndex]
    this.storyText.setText(line)
  }

  private nextLine() {
    const chapter = CHAPTERS[this.chapterIndex]
    this.lineIndex++
    if (this.lineIndex >= chapter.story.length) {
      // Chapter selesai — lanjut ke scene tujuan
      this.sound.play('pickup')
      const next = chapter.next ?? 'Game'
      if (next === 'Puzzle') {
        this.scene.start('Puzzle')
      } else {
        this.scene.start('Game')
      }
    } else {
      this.showLine()
      this.sound.play('footstep', { volume: 0.3 })
    }
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.chapterKey)) {
      this.nextLine()
    }
  }
}
