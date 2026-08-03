// ===== Papan Skor =====
// PENTING soal sync: GitHub Pages itu hosting STATIS — cuma bisa menyajikan
// file, ga bisa nyimpen kiriman skor. Jadi papan skor di sini LOKAL per
// browser. Buat sync antar-pemain butuh backend di luar Pages; hook-nya
// udah disiapin di bawah (SYNC), tinggal diisi endpoint.
//
// Yang TIDAK boleh: nempelin token GitHub di kode ini biar bisa nulis ke repo.
// Semua yang ada di bundle bisa dibaca siapa pun yang buka DevTools, dan
// repo-nya publik — tokennya bakal langsung kepakai orang lain.

export interface ScoreEntry {
  name: string
  score: number
  floor: number
  chapter: number
  level: number
  gold: number
  kills: number
  mode: 'tutorial' | 'adventure'
  hero: string
  job: string
  at: number // epoch ms
}

const NAME_KEY = 'haqi_game_player_name'
const BOARD_KEY = 'haqi_game_leaderboard_v1'
const MAX_ENTRIES = 50

// ---- Nama pemain ----
// Tiap browser punya nama sendiri. Kalau belum pernah diisi, dibikinin
// nama tamu supaya skornya tetap kecatat tanpa maksa isi form dulu.
export function getPlayerName(): string {
  try {
    const n = localStorage.getItem(NAME_KEY)
    if (n && n.trim()) return n
  } catch {
    // private mode — pakai nama sesi aja
  }
  const guest = `Tamu-${Math.floor(1000 + Math.random() * 9000)}`
  setPlayerName(guest)
  return guest
}

export function setPlayerName(name: string) {
  const clean = sanitizeName(name)
  try {
    localStorage.setItem(NAME_KEY, clean)
  } catch {
    // abaikan
  }
}

// Nama dipakai di papan skor yang (nantinya) dibagi — buang karakter yang
// bisa dipakai nyisipin HTML, dan batasi panjangnya
export function sanitizeName(name: string): string {
  const clean = name
    .replace(/[<>&"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16)
  return clean || `Tamu-${Math.floor(1000 + Math.random() * 9000)}`
}

// ---- Perhitungan poin ----
// Floor paling berat karena itu inti mode endless. Level & gold nyusul,
// kill dikasih porsi kecil biar farming ga jadi strategi utama.
export const SCORE_WEIGHTS = { floor: 1000, level: 120, gold: 2, kill: 5, chapter: 400 }

export function computeScore(s: {
  mode: 'tutorial' | 'adventure'
  floor: number
  chapter: number
  level: number
  gold: number
  kills: number
}): number {
  const base = s.mode === 'adventure'
    ? Math.max(0, s.floor - 1) * SCORE_WEIGHTS.floor
    : s.chapter * SCORE_WEIGHTS.chapter
  return Math.round(
    base + s.level * SCORE_WEIGHTS.level + s.gold * SCORE_WEIGHTS.gold + s.kills * SCORE_WEIGHTS.kill
  )
}

// ---- Penyimpanan lokal ----
export function loadBoard(): ScoreEntry[] {
  try {
    const raw = localStorage.getItem(BOARD_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw) as ScoreEntry[]
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

function saveBoard(list: ScoreEntry[]) {
  try {
    localStorage.setItem(BOARD_KEY, JSON.stringify(list.slice(0, MAX_ENTRIES)))
  } catch {
    // storage penuh / private mode
  }
}

// Simpan skor. Balikin peringkat (1-based) di papan lokal.
export function submitScore(entry: Omit<ScoreEntry, 'at'>): number {
  const full: ScoreEntry = { ...entry, name: sanitizeName(entry.name), at: Date.now() }
  const list = loadBoard()
  list.push(full)
  list.sort((a, b) => b.score - a.score || a.at - b.at)
  saveBoard(list)
  void SYNC.push(full)
  return list.findIndex((e) => e === full || (e.at === full.at && e.score === full.score)) + 1
}

export function topScores(n = 10): ScoreEntry[] {
  return loadBoard().sort((a, b) => b.score - a.score || a.at - b.at).slice(0, n)
}

export function bestScore(): number {
  return loadBoard().reduce((m, e) => Math.max(m, e.score), 0)
}

export function clearBoard() {
  try {
    localStorage.removeItem(BOARD_KEY)
  } catch {
    // ignore
  }
}

// ---- Hook sync (belum aktif) ----
// Isi ENDPOINT dengan backend yang nerima POST JSON dan balikin daftar skor.
// Sengaja dibiarin null: tanpa backend, papan skor tetap jalan secara lokal
// dan ga ada request yang gagal diam-diam.
const SYNC = {
  ENDPOINT: null as string | null,

  async push(entry: ScoreEntry): Promise<void> {
    if (!this.ENDPOINT) return
    try {
      await fetch(this.ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      })
    } catch {
      // offline / backend mati — skor lokal udah aman, jadi diamkan saja
    }
  },

  async fetchTop(n = 10): Promise<ScoreEntry[] | null> {
    if (!this.ENDPOINT) return null
    try {
      const res = await fetch(`${this.ENDPOINT}?limit=${n}`)
      if (!res.ok) return null
      return (await res.json()) as ScoreEntry[]
    } catch {
      return null
    }
  },
}

export const isSyncEnabled = () => SYNC.ENDPOINT !== null
export const fetchOnlineTop = (n = 10) => SYNC.fetchTop(n)
