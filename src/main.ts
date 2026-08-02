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
// MOBILE: portrait (9:16) kayak roguelike Android — HP tegak, viewport sempit & tinggi.
// DESKTOP: landscape 16:9 normal.
const isTouch =
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 0 && window.innerWidth < 1024) ||
  window.matchMedia('(pointer: coarse)').matches

// Hitung internal resolution dari ukuran layar aktual
const _w = Math.max(window.innerWidth, window.innerHeight)
const _h = Math.min(window.innerWidth, window.innerHeight)
const _scale = _w / 390 // baseline: HP portrait 390px lebar
const VIEW_H = isTouch ? Math.min(720, Math.max(480, Math.round(480 * _scale))) : 540
const VIEW_W = isTouch ? Math.round(VIEW_H * Math.min(0.65, Math.max(0.45, _h / _w))) : 960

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
