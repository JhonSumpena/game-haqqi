import Phaser from 'phaser'
import './style.css'
import { BootScene } from './scenes/BootScene'
import { MenuScene } from './scenes/MenuScene'
import { GameScene } from './scenes/GameScene'
import { StoryScene } from './scenes/StoryScene'
import { PuzzleScene } from './scenes/PuzzleScene'
import { GameOverScene } from './scenes/GameOverScene'
import { WinScene } from './scenes/WinScene'

// Konfigurasi skala: support desktop + tablet + HP
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  backgroundColor: '#1a1a2e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 960,
    height: 540,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [BootScene, MenuScene, StoryScene, GameScene, PuzzleScene, GameOverScene, WinScene],
  render: {
    pixelArt: true,
    antialias: false,
    roundPixels: true,
  },
}

new Phaser.Game(config)

// Deteksi orientasi via JS (lebih reliable dari CSS media query di webview HP)
document.body.classList.add('js-orientation')
const applyOrientation = () => {
  document.body.classList.toggle('portrait', window.innerHeight > window.innerWidth)
}
applyOrientation()
window.addEventListener('resize', applyOrientation)
window.addEventListener('orientationchange', applyOrientation)
