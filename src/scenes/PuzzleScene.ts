import Phaser from 'phaser'

// Puzzle peta: susun potongan peta ke posisi yang benar
// Bab 3: Haqi nemu potongan peta robek di rumah
const PIECES = [
  { id: 0, label: 'A', x: 0.25, y: 0.35, color: 0x3498db },
  { id: 1, label: 'B', x: 0.5, y: 0.65, color: 0x2ecc71 },
  { id: 2, label: 'C', x: 0.75, y: 0.35, color: 0xe67e22 },
  { id: 3, label: 'D', x: 0.5, y: 0.15, color: 0xe74c3c },
]

export class PuzzleScene extends Phaser.Scene {
  private slots: Phaser.GameObjects.Rectangle[] = []
  private pieces: Phaser.GameObjects.Rectangle[] = []
  private placed = new Set<number>()
  private hintText!: Phaser.GameObjects.Text

  constructor() {
    super('Puzzle')
  }

  create() {
    const { width, height } = this.scale

    const bg = this.add.graphics()
    bg.fillGradientStyle(0x2a1a3a, 0x1a0a2a, 0x2a1a3a, 0x1a0a2a, 1)
    bg.fillRect(0, 0, width, height)

    this.add
      .text(width / 2, height * 0.12, '🧩 SUSUN PETA', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.max(24, Math.round(height * 0.07))}px`,
        color: '#ffd93d',
        stroke: '#8b0000',
        strokeThickness: 5,
      })
      .setOrigin(0.5)

    this.add
      .text(width / 2, height * 0.2, 'Seret potongan peta ke tempat yang benar!', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.max(13, Math.round(height * 0.03))}px`,
        color: '#a8dadc',
      })
      .setOrigin(0.5)

    // Slot (posisi tujuan) — grid 2x2 di tengah, ukuran adaptif ke layar
    const slotSize = Phaser.Math.Clamp(Math.round(height * 0.2), 60, 110)
    const startX = width / 2 - slotSize * 0.75
    const startY = height * 0.32
    PIECES.forEach((p, i) => {
      const col = i % 2
      const row = Math.floor(i / 2)
      const sx = startX + col * slotSize * 1.1
      const sy = startY + row * slotSize * 1.1
      const slot = this.add
        .rectangle(sx, sy, slotSize, slotSize, 0xffffff, 0.08)
        .setStrokeStyle(3, 0xffffff, 0.3)
      slot.setData('pieceId', p.id)
      this.slots.push(slot)

      // Potongan peta (dapat diseret)
      const piece = this.add
        .rectangle(width * p.x, height * p.y, slotSize * 0.8, slotSize * 0.8, p.color)
        .setStrokeStyle(3, 0xffffff, 0.6)
        .setInteractive({ draggable: true, useHandCursor: true })
      piece.setData('pieceId', p.id)
      this.add
        .text(piece.x, piece.y, p.label, {
          fontFamily: '"Pixelify Sans", sans-serif',
          fontSize: `${Math.max(20, Math.round(slotSize * 0.32))}px`,
          color: '#ffffff',
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setData('pieceId', p.id)
        .setDepth(20)
      this.pieces.push(piece)
    })

    // Drag events
    this.input.on('drag', (_p: unknown, obj: Phaser.GameObjects.Rectangle, dragX: number, dragY: number) => {
      obj.x = dragX
      obj.y = dragY
    })

    this.input.on('dragend', (_p: unknown, obj: Phaser.GameObjects.Rectangle) => {
      const pieceId = obj.getData('pieceId')
      // Cek apakah di atas slot yang benar
      for (const slot of this.slots) {
        const slotId = slot.getData('pieceId')
        if (slotId !== pieceId) continue
        const bounds = slot.getBounds()
        if (bounds.contains(obj.x, obj.y)) {
          // Snap!
          obj.x = slot.x
          obj.y = slot.y
          obj.disableInteractive()
          obj.setStrokeStyle(4, 0x2ecc71, 1)
          this.placed.add(pieceId)
          this.sound.play('pickup', { volume: 0.5 })
          this.checkComplete()
          return
        }
      }
    })

    this.hintText = this.add
      .text(width / 2, height - 80, '', {
        fontFamily: '"Pixelify Sans", sans-serif',
        fontSize: `${Math.max(13, Math.round(height * 0.035))}px`,
        color: '#e8e8f0',
      })
      .setOrigin(0.5)
  }

  private checkComplete() {
    if (this.placed.size >= PIECES.length) {
      this.hintText.setText('✅ Peta tersusun! Jalan ke markas zombie terbuka!')
      this.hintText.setColor('#2ecc71')
      this.time.delayedCall(1200, () => {
        this.sound.play('door', { volume: 0.5 })
        this.scene.start('Game')
      })
    } else {
      this.hintText.setText(`Potongan terpasang: ${this.placed.size}/${PIECES.length}`)
    }
  }
}
