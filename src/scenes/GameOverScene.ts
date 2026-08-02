import Phaser from 'phaser'
import { clearSave } from '../config'

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver')
  }

  create() {
    const { width, height } = this.scale
    // Font size relatif layar — anti overflow di portrait sempit (HP)
    const fs = (w: number, h: number) => Math.round(Math.min(width * w, height * h))

    const bg = this.add.graphics()
    bg.fillGradientStyle(0x2a0a0a, 0x1a0505, 0x2a0a0a, 0x1a0505, 1)
    bg.fillRect(0, 0, width, height)

    this.add
      .text(width / 2, height * 0.3, 'KAMU TERTANGKAP ZOMBIE! 🧟', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.13, 0.06)}px`,
        color: '#e74c3c',
        stroke: '#000000',
        strokeThickness: 8,
      })
      .setOrigin(0.5)

    this.add
      .text(width / 2, height * 0.45, 'Tapi tenang... kamu bisa coba lagi dari checkpoint bab ini!', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.05, 0.026)}px`,
        color: '#e8e8f0',
        align: 'center',
      })
      .setOrigin(0.5)

    const retryBtn = this.add
      .text(width / 2, height * 0.62, '🔄 COBA LAGI', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.08, 0.04)}px`,
        color: '#1a1a2e',
        backgroundColor: '#ffd93d',
        padding: { x: 24, y: 12 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })

    retryBtn.on('pointerover', () => retryBtn.setScale(1.06))
    retryBtn.on('pointerout', () => retryBtn.setScale(1))
    retryBtn.on('pointerdown', () => {
      this.sound.play('pickup')
      this.scene.start('Game')
    })

    const menuBtn = this.add
      .text(width / 2, height * 0.78, '🏠 KE MENU', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.055, 0.028)}px`,
        color: '#a8dadc',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })

    menuBtn.on('pointerdown', () => {
      clearSave()
      this.scene.start('Menu')
    })
  }
}
