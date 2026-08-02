import Phaser from 'phaser'
import { clearSave } from '../config'

export class WinScene extends Phaser.Scene {
  constructor() {
    super('Win')
  }

  create() {
    const { width, height } = this.scale
    // Font size relatif layar — anti overflow di portrait sempit (HP)
    const fs = (w: number, h: number) => Math.round(Math.min(width * w, height * h))

    const bg = this.add.graphics()
    bg.fillGradientStyle(0x1a2a1a, 0x0f1f0f, 0x1a2a1a, 0x0f1f0f, 1)
    bg.fillRect(0, 0, width, height)

    this.add
      .text(width / 2, height * 0.25, '🎉 SELAMAT! 🎉', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.17, 0.08)}px`,
        color: '#ffd93d',
        stroke: '#8b0000',
        strokeThickness: 8,
      })
      .setOrigin(0.5)

    this.add
      .text(width / 2, height * 0.42, 'Haqi, Nafis & Shaka berhasil selamat!\nZombie raja dikalahkan, Shaka bebas!', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.065, 0.034)}px`,
        color: '#e8e8f0',
        align: 'center',
        wordWrap: { width: width * 0.8 },
      })
      .setOrigin(0.5)

    this.add
      .text(width / 2, height * 0.58, 'Kalian PEMBERANI! 💪', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.085, 0.042)}px`,
        color: '#2ecc71',
      })
      .setOrigin(0.5)

    const playBtn = this.add
      .text(width / 2, height * 0.72, '🔄 MAIN LAGI', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.075, 0.038)}px`,
        color: '#1a1a2e',
        backgroundColor: '#ffd93d',
        padding: { x: 20, y: 10 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })

    playBtn.on('pointerover', () => playBtn.setScale(1.06))
    playBtn.on('pointerout', () => playBtn.setScale(1))
    playBtn.on('pointerdown', () => {
      this.sound.play('pickup')
      clearSave()
      this.scene.start('Menu')
    })
  }
}
