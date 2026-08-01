import Phaser from 'phaser'
import { MusicManager } from '../audio'

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu')
  }

  create() {
    const { width, height } = this.scale

    // Musik lobby
    MusicManager.play(this, 'lobby')

    // Background gradasi
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x1a1a2e, 0x1a1a2e, 0x16213e, 0x16213e, 1)
    bg.fillRect(0, 0, width, height)

    // Judul
    this.add
      .text(width / 2, height * 0.3, 'HAQI & TEMAN\nMELAWAN ZOMBIE', {
        fontFamily: '"Comic Sans MS", "Baloo 2", cursive',
        fontSize: '52px',
        color: '#ffd93d',
        align: 'center',
        stroke: '#8b0000',
        strokeThickness: 8,
      })
      .setOrigin(0.5)

    this.add
      .text(width / 2, height * 0.48, 'Petualangan di Jakarta 🧟', {
        fontFamily: '"Comic Sans MS", cursive',
        fontSize: '22px',
        color: '#a8dadc',
      })
      .setOrigin(0.5)

    // Tombol mulai
    const startBtn = this.add
      .text(width / 2, height * 0.62, '▶ MULAI PETUALANGAN', {
        fontFamily: '"Comic Sans MS", cursive',
        fontSize: '30px',
        color: '#1a1a2e',
        backgroundColor: '#ffd93d',
        padding: { x: 24, y: 14 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })

    startBtn.on('pointerover', () => startBtn.setScale(1.08))
    startBtn.on('pointerout', () => startBtn.setScale(1))
    startBtn.on('pointerdown', () => {
      this.sound.play('pickup')
      MusicManager.stop(this)
      this.scene.start('Story')
    })

    // Versi
    this.add
      .text(width / 2, height * 0.9, 'v0.1 — Dibuat untuk Haqi, Shaka & Nafis ❤️', {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#5a5a7a',
      })
      .setOrigin(0.5)
  }
}
