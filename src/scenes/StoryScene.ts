import Phaser from 'phaser'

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

  create() {
    const { width, height } = this.scale
    this.chapterIndex = 0
    this.lineIndex = 0

    // Ambil data chapter dari registry (dikirim dari scene sebelumnya)
    const startIdx = this.registry.get('chapter') ?? 0
    this.chapterIndex = startIdx

    const chapter = CHAPTERS[this.chapterIndex]
    if (!chapter) {
      this.scene.start('Game')
      return
    }

    // Background
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x0f0f23, 0x1a1a2e, 0x0f0f23, 0x16213e, 1)
    bg.fillRect(0, 0, width, height)

    this.add
      .text(width / 2, height * 0.15, chapter.title, {
        fontFamily: '"Comic Sans MS", cursive',
        fontSize: '40px',
        color: '#ffd93d',
        stroke: '#8b0000',
        strokeThickness: 6,
      })
      .setOrigin(0.5)

    this.storyText = this.add
      .text(width / 2, height * 0.55, '', {
        fontFamily: '"Comic Sans MS", cursive',
        fontSize: '26px',
        color: '#e8e8f0',
        align: 'center',
        wordWrap: { width: width * 0.8 },
      })
      .setOrigin(0.5)

    this.add
      .text(width / 2, height * 0.88, 'KLIK / TEKAN SPASI untuk lanjut ▶', {
        fontFamily: 'sans-serif',
        fontSize: '18px',
        color: '#a8dadc',
      })
      .setOrigin(0.5)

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
