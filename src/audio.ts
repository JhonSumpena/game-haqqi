import Phaser from 'phaser'

// Theme → track musik per bab. Semua CC0 dari OpenGameArt.
// lobby: "Menu Music" by mrpoly (CC0) — awesomeness.wav
// gang:  "8bit Bossa" by skarn23 (CC0)
// siang: "The Field of Dreams" by pauliuw (CC0)
// sarang:"Dungeon Ambience" by yd (CC0)
// zombie:"Zombies' March" by yd (CC0)
// boss:  "Fast fight/battle music (looped)" by XCVG (CC0)
export type MusicTheme =
  | 'lobby'
  | 'gang'
  | 'taman'
  | 'rumah'
  | 'jalan'
  | 'polisi'
  | 'sarang'
  | 'zombie'
  | 'boss'

export const MUSIC_FILES: Record<MusicTheme, { key: string; file: string; volume: number }> = {
  lobby: { key: 'music_lobby', file: 'assets/music/lobby_mystery.mp3', volume: 0.5 },
  gang: { key: 'music_gang', file: 'assets/music/gang.mp3', volume: 0.35 },
  taman: { key: 'music_taman', file: 'assets/music/siang.mp3', volume: 0.35 },
  rumah: { key: 'music_rumah', file: 'assets/music/siang.mp3', volume: 0.35 },
  jalan: { key: 'music_jalan', file: 'assets/music/siang.mp3', volume: 0.35 },
  polisi: { key: 'music_polisi', file: 'assets/music/siang.mp3', volume: 0.35 },
  sarang: { key: 'music_sarang', file: 'assets/music/sarang.ogg', volume: 0.35 },
  zombie: { key: 'music_zombie', file: 'assets/music/zombie.ogg', volume: 0.4 },
  boss: { key: 'music_boss', file: 'assets/music/boss.ogg', volume: 0.45 },
}

// Map theme bab → music theme
export const CHAPTER_MUSIC: Record<string, MusicTheme> = {
  gang: 'gang',
  taman: 'taman',
  rumah: 'rumah',
  jalan: 'jalan',
  polisi: 'polisi',
  sarang: 'sarang',
}

// Unlock audio iOS: Safari ga mainin audio sebelum user gesture pertama.
// Panggil sekali di gesture pertama (main.ts).
export function unlockAudio() {
  try {
    // Phaser 4: unlock semua audio context
    const game = (window as unknown as { __phaser_game?: { sound: { unlock: () => void } } }).__phaser_game
    if (game?.sound) game.sound.unlock()
    // Fallback: resume AudioContext langsung
    const ctx = (window as unknown as { __audio_ctx?: AudioContext }).__audio_ctx
    if (ctx && ctx.state === 'suspended') void ctx.resume()
  } catch {
    // ignore
  }
}

// Manager musik sederhana: fade in/out antar track, satu instance global
export class MusicManager {
  private static current: Phaser.Sound.BaseSound | null = null
  private static currentKey: string | null = null
  private static volumes = new Map<Phaser.Sound.BaseSound, number>()

  static play(scene: Phaser.Scene, theme: MusicTheme, volume?: number) {
    const cfg = MUSIC_FILES[theme]
    if (!cfg) return
    // Track sama → skip
    if (this.currentKey === cfg.key && this.current?.isPlaying) return

    // Stop musik lama INSTAN — tween fade lama mati saat scene shutdown (double audio)
    this.stopNow()

    // Musik di-load SAAT DIBUTUHKAN, bukan di BootScene. Dulu 7 track (~10 MB)
    // diunduh semua sebelum menu muncul — itu penyebab utama loading lama di HP.
    if (!scene.cache.audio.exists(cfg.key)) {
      // Tandai supaya request yang sama ga dobel kalau play() kepanggil lagi
      this.currentKey = cfg.key
      scene.load.audio(cfg.key, cfg.file)
      scene.load.once(Phaser.Loader.Events.COMPLETE, () => {
        // Keburu ganti theme sebelum selesai unduh → jangan mainkan yang basi
        if (this.currentKey !== cfg.key) return
        this.currentKey = null
        this.play(scene, theme, volume)
      })
      scene.load.start()
      return
    }

    const targetVol = volume ?? cfg.volume
    const snd = scene.sound.add(cfg.key, { loop: true, volume: 0 })
    snd.play()
    scene.tweens.add({
      targets: snd,
      volume: targetVol,
      duration: 1200,
      ease: 'Sine.easeInOut',
    })
    this.current = snd
    this.currentKey = cfg.key
    this.volumes.set(snd, targetVol)
  }

  static stop(_scene: Phaser.Scene, fadeMs = 400) {
    const cur = this.current
    this.current = null
    this.currentKey = null
    if (cur?.isPlaying && fadeMs > 0) {
      // Fade manual via setInterval GLOBAL — tween scene mati saat scene ganti,
      // bikin musik lama ga pernah stop (double audio)
      const startVol = this.volumes.get(cur) ?? 0.4
      const steps = Math.max(1, Math.ceil(fadeMs / 50))
      let i = 0
      const iv = setInterval(() => {
        i++
        if (i >= steps) {
          clearInterval(iv)
          try {
            cur.stop()
          } catch {
            // sound sudah mati
          }
        } else {
          try {
            ;(cur as Phaser.Sound.WebAudioSound).setVolume(startVol * (1 - i / steps))
          } catch {
            clearInterval(iv)
          }
        }
      }, 50)
    } else if (cur?.isPlaying) {
      try {
        cur.stop()
      } catch {
        // sound sudah mati
      }
    }
    this.volumes.delete(cur as Phaser.Sound.BaseSound)
  }

  static stopNow() {
    try {
      this.current?.stop()
    } catch {
      // ignore
    }
    this.current = null
    this.currentKey = null
  }
}
