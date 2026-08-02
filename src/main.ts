import Phaser from 'phaser'
import './style.css'
import { BootScene } from './scenes/BootScene'
import { MenuScene } from './scenes/MenuScene'
import { GameScene } from './scenes/GameScene'
import { StoryScene } from './scenes/StoryScene'
import { PuzzleScene } from './scenes/PuzzleScene'
import { GameOverScene } from './scenes/GameOverScene'
import { WinScene } from './scenes/WinScene'
import { unlockAudio } from './audio'

// Resolution adaptif per device: rasio internal = rasio layar → NO letterbox.
// Baseline: HP landscape 390px tinggi → internal 270px tinggi.
// Karakter 48px internal jadi ~69px CSS di HP, konsisten di tablet & desktop.
const isTouch =
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 0 && window.innerWidth < 1024) ||
  window.matchMedia('(pointer: coarse)').matches

// Hitung internal resolution dari ukuran layar aktual
const _w = Math.max(window.innerWidth, window.innerHeight)
const _h = Math.min(window.innerWidth, window.innerHeight)
const _scale = _h / 390
const VIEW_H = isTouch ? Math.min(540, Math.max(270, Math.round(270 * _scale))) : 540
const VIEW_W = isTouch ? Math.round(VIEW_H * Math.min(2.4, Math.max(1.5, _w / _h))) : 960

// Konfigurasi skala: support desktop + tablet + HP
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  backgroundColor: '#1a1a2e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: VIEW_W,
    height: VIEW_H,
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

const game = new Phaser.Game(config)
// Reference global buat unlockAudio() (iOS Safari butuh gesture pertama)
;(window as unknown as { __phaser_game: Phaser.Game }).__phaser_game = game

// Unlock audio iOS: gesture pertama (tap/klik) → resume AudioContext
document.addEventListener(
  'pointerdown',
  () => {
    unlockAudio()
  },
  { once: true }
)

// Deteksi orientasi via JS (lebih reliable dari CSS media query di webview HP)
document.body.classList.add('js-orientation')
const applyOrientation = () => {
  document.body.classList.toggle('portrait', window.innerHeight > window.innerWidth)
}
applyOrientation()
window.addEventListener('resize', applyOrientation)
window.addEventListener('orientationchange', applyOrientation)
