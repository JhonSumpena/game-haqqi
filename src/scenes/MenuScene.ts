import Phaser from 'phaser'
import { MusicManager } from '../audio'
import { loadSave, clearSave } from '../config'

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu')
  }

  create() {
    const { width, height } = this.scale
    // Reset registry biar ga nyangkut chapter dari run sebelumnya
    this.registry.set('chapter', 0)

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

    // Background gradasi
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x1a1a2e, 0x1a1a2e, 0x16213e, 0x16213e, 1)
    bg.fillRect(0, 0, width, height)

    // Judul — fit-to-width biar ga overflow di layar sempit
    const titleSize = fitFont('MELAWAN ZOMBIE', fs(0.14, 0.07), 'Pixelify Sans', width * 0.92)
    this.add
      .text(width / 2, height * 0.3, 'HAQI & TEMAN\nMELAWAN ZOMBIE', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${titleSize}px`,
        color: '#ffd93d',
        align: 'center',
        stroke: '#8b0000',
        strokeThickness: 8,
      })
      .setOrigin(0.5)

    this.add
      .text(width / 2, height * 0.48, 'Petualangan di Jakarta 🧟', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.06, 0.032)}px`,
        color: '#a8dadc',
      })
      .setOrigin(0.5)

    const save = loadSave()
    const startStory = (chapter: number) => {
      this.registry.set('chapter', chapter)
      this.sound.play('pickup')
      MusicManager.stop(this)
      this.scene.start('Story')
    }

    const makeBtn = (text: string, y: number, maxW: number, bgColor: string, color: string) => {
      const btnSize = fitFont(text, fs(0.085, 0.042), 'Pixelify Sans', maxW)
      const btn = this.add
        .text(width / 2, y, text, {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: `${btnSize}px`,
          color,
          backgroundColor: bgColor,
          padding: { x: 24, y: 14 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
      btn.on('pointerover', () => btn.setScale(1.08))
      btn.on('pointerout', () => btn.setScale(1))
      return btn
    }

    if (save) {
      // Ada save → 2 tombol: lanjut dari bab tersimpan, atau mulai baru dari awal
      const cont = makeBtn(`▶ LANJUT (Bab ${save.chapter + 1})`, height * 0.62, width * 0.82, '#2ecc71', '#1a1a2e')
      cont.on('pointerdown', () => startStory(save.chapter))

      const fresh = makeBtn('↺ MULAI BARU', height * 0.76, width * 0.82, '#e74c3c', '#fff')
      fresh.on('pointerdown', () => {
        clearSave()
        startStory(0)
      })
    } else {
      const start = makeBtn('▶ MULAI PETUALANGAN', height * 0.62, width * 0.82, '#ffd93d', '#1a1a2e')
      start.on('pointerdown', () => startStory(0))
    }

    // Versi
    this.add
      .text(width / 2, height * 0.9, 'v0.1 — Dibuat untuk Haqi, Shaka & Nafis ❤️', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${fs(0.038, 0.02)}px`,
        color: '#5a5a7a',
      })
      .setOrigin(0.5)
  }
}
