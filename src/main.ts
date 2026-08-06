import Phaser from 'phaser'
import './style.css'
import { BootScene } from './scenes/BootScene'
import { MenuScene } from './scenes/MenuScene'
import { GameScene } from './scenes/GameScene'
import { StoryScene } from './scenes/StoryScene'
import { PuzzleScene } from './scenes/PuzzleScene'
import { GameOverScene } from './scenes/GameOverScene'
import { WinScene } from './scenes/WinScene'
import { LobbyScene } from './scenes/LobbyScene'
import { unlockAudio } from './audio'

// Resolution adaptif per device: rasio internal = rasio layar → NO letterbox.
// MOBILE: portrait (9:16) kayak roguelike Android — HP tegak, viewport sempit & tinggi.
// DESKTOP: landscape 16:9 normal.
const isTouch =
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 0 && window.innerWidth < 1024) ||
  window.matchMedia('(pointer: coarse)').matches

// Hitung internal resolution dari ukuran layar aktual.
// Internal 1.5x baseline → supersample: render lebih detail, scale-down CSS bikin crisp (HD pixel)
const _w = Math.max(window.innerWidth, window.innerHeight)
const _h = Math.min(window.innerWidth, window.innerHeight)
const _scale = (_w / 390) * 1.5 // HD: 1.5x internal resolution
const VIEW_H = isTouch ? Math.min(1080, Math.max(720, Math.round(720 * _scale / 1.5))) : 810
const VIEW_W = isTouch ? Math.round(VIEW_H * Math.min(0.65, Math.max(0.45, _h / _w))) : 1440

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
  scene: [BootScene, MenuScene, LobbyScene, StoryScene, GameScene, PuzzleScene, GameOverScene, WinScene],
  render: {
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    powerPreference: 'high-performance',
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
