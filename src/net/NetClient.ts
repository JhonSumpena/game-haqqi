// ===== NetClient — sisi non-host (Player 2-4) =====
// Join room via room code, kirim input, terima snapshot. Semua gameplay
// dihitung host; client cuma render + prediksi lokal hero sendiri.
import Peer from 'peerjs'
import type { DataConnection } from 'peerjs'
import type { NetMsg, PlayerProfile, HeroNetState, ZombieNetState, NetEvent } from './types'
import { MAX_MSG_LEN, ICE_CONFIG, unpackHero, unpackZombie } from './types'

// Interpolasi: simpan snapshot dengan timestamp, render posisi ~100ms di masa
// lalu biar gerakan musuh halus (bukan teleport tiap 100ms).
interface SnapshotBufferEntry {
  seq: number
  floor: number
  ack: number
  receivedAt: number
  heroes: HeroNetState[]
  zombies: ZombieNetState[]
  events: NetEvent[]
}

// Posisi hasil prediksi client pada saat input nomor `s` dikirim.
interface JejakInput {
  s: number
  x: number
  y: number
}

// Buffer interpolasi: musuh & pemain lain dirender segini di masa lalu supaya
// gerakannya halus, bukan teleport tiap snapshot masuk. Aturannya kira-kira
// 2x jarak antar-snapshot, biar satu paket telat pun masih ketutup.
// Snapshot sekarang 50ms (20Hz), jadi 105ms udah cukup — dulu 150ms waktu
// snapshot-nya masih 66ms. 45ms yang dipangkas ini kerasa langsung pas mukul:
// musuh digambar lebih dekat ke posisi aslinya di host.
const RENDER_DELAY_MS = 105

// Batas ekstrapolasi waktu buffer kehabisan (paket telat). 2 tick snapshot;
// lebih dari ini gerakannya jadi tebakan liar dan kelihatan meluncur.
const EXTRAPOLATE_MAX_MS = 100

export class NetClient {
  private peer: Peer | null = null
  private conn: DataConnection | null = null
  private buffer: SnapshotBufferEntry[] = []
  private inputSeq = 0
  private frameSeq = 0
  // Riwayat posisi prediksi per nomor input — dipakai buat membandingkan
  // posisi host dengan posisi client PADA WAKTU YANG SAMA (lihat ambilKoreksi)
  private jejak: JejakInput[] = []
  private ackTerpakai = -1

  // state terbaru (dibaca GameScene tiap frame)
  latestHeroes: HeroNetState[] = []
  latestZombies: ZombieNetState[] = []
  pendingEvents: NetEvent[] = []
  connected = false
  hostPeerId = ''

  // callbacks
  onConnected: () => void = () => {}
  onError: (msg: string) => void = () => {}
  onLobby: (players: unknown[]) => void = () => {}
  onStart: (you: number) => void = () => {}
  onRoomClosed: () => void = () => {}
  onStatus: (msg: string) => void = () => {}

  // netId sendiri (dari start msg) — buat identify hero sendiri di snapshot
  myId = -1

  // join room: roomCode 4 digit -> peer id host (prefix haqi_ + hash)
  join(roomCode: string, name: string, profile: PlayerProfile): void {
    const id = `haqi_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`
    console.log('[net] client peer id:', id)
    this.onStatus('Membuat identitas…')
    this.peer = new Peer(id, { config: ICE_CONFIG, debug: 3 })
    this.peer.on('open', () => {
      // Hubungi host: peer id host di-encode dari room code
      const hostId = hostPeerIdFromCode(roomCode)
      console.log('[net] client peer open, connecting to host:', hostId)
      this.onStatus('Menghubungi host…')
      const conn = this.peer!.connect(hostId, { reliable: true })
      this.conn = conn
      conn.on('open', () => {
        console.log('[net] conn open! connected to host')
        this.connected = true
        this.hostPeerId = hostId
        conn.send({ t: 'welcome', name, profile })
        this.onConnected()
      })
      conn.on('data', (raw) => this.handleData(raw))
      conn.on('close', () => this.handleClose())
      // ICE state — PeerJS emit di connection (EventEmitter), bukan dataChannel
      conn.on('iceStateChanged', (state: string) => {
        console.log('[net] client iceState:', state)
      })
      conn.on('error', (e) => {
        console.error('[net] conn error:', e)
        this.onError('Gagal terhubung ke host')
      })

      // ===== Diagnostik: kenapa nyangkut di "Menghubungi host…" =====
      // Broker udah ketemu host (kalau ga, errornya 'peer-unavailable'),
      // jadi yang gagal pasti handshake ICE. Tanpa ini kegagalannya sunyi.
      this.watchIce(conn)
    })
    this.peer.on('error', (e) => {
      console.error('[net] peer error:', e.type, e.message)
      this.onError(e.type === 'peer-unavailable' ? 'Room tidak ditemukan' : `Koneksi gagal: ${e.type}`)
    })
  }

  // Pantau proses ICE dan laporkan hasilnya ke layar, bukan cuma ke console.
  // Dipakai buat bedain 3 kegagalan yang gejalanya sama-sama "nyangkut":
  //   - ga ada kandidat sama sekali  -> config ICE salah / jaringan blokir
  //   - ada kandidat tapi ga pernah 'connected' -> antar-laptop ga saling lihat
  //     (AP isolation, beda subnet, atau mDNS ga nyambung)
  //   - 'failed' -> butuh TURN (beda jaringan / NAT ketat)
  private watchIce(conn: DataConnection): void {
    const t0 = Date.now()
    const cand: string[] = []
    let pc: RTCPeerConnection | null = null

    const attach = () => {
      pc = (conn as unknown as { peerConnection?: RTCPeerConnection }).peerConnection ?? null
      if (!pc) return false
      pc.addEventListener('icecandidate', (e) => {
        if (e.candidate) cand.push(e.candidate.type || '?')
      })
      pc.addEventListener('iceconnectionstatechange', () => {
        const st = pc!.iceConnectionState
        console.log('[net] ICE state:', st, '| kandidat:', cand.join(',') || 'BELUM ADA')
        if (st === 'failed') {
          this.onError('ICE gagal — kedua laptop ga bisa saling lihat. Cek wifi sama & bukan mode guest/AP isolation.')
        } else if (st === 'checking') {
          this.onStatus('Mencocokkan jalur koneksi…')
        }
      })
      return true
    }

    // peerConnection baru ada setelah PeerJS mulai negosiasi — tungguin sebentar
    const poll = setInterval(() => {
      if (attach()) clearInterval(poll)
    }, 120)

    // Batas waktu: kalau 20 detik belum kebuka, laporkan sebabnya sejelas mungkin.
    // Hitung kandidat lewat getStats() — bukan dari event, karena listener bisa
    // kepasang telat dan malah bikin salah lapor "nol kandidat".
    setTimeout(async () => {
      clearInterval(poll)
      if (this.connected) return
      const ice = pc?.iceConnectionState ?? 'belum-mulai'
      const gather = pc?.iceGatheringState ?? '?'
      let lokal = 0
      let remote = 0
      const tipeLokal = new Set<string>()
      try {
        const stats = await pc?.getStats()
        stats?.forEach((r: { type?: string; candidateType?: string }) => {
          if (r.type === 'local-candidate') {
            lokal++
            if (r.candidateType) tipeLokal.add(r.candidateType)
          }
          if (r.type === 'remote-candidate') remote++
        })
      } catch {
        // getStats bisa gagal kalau pc udah ditutup — biarin, angkanya 0
      }
      console.error(
        `[net] timeout 20s | ICE:${ice} gathering:${gather} | kandidat lokal:${lokal} (${[...tipeLokal].join(',') || '-'}) remote:${remote}`
      )
      // remote 0 = host ga ngirim kandidat sama sekali -> masalahnya di HOST
      if (lokal > 0 && remote === 0) {
        this.onError('Host ga kirim kandidat. Reload penuh tab HOST (Cmd+Shift+R) lalu bikin room baru.')
      } else if (lokal === 0) {
        this.onError(`Nol kandidat lokal (gathering:${gather}). Browser/jaringan memblokir WebRTC.`)
      } else {
        this.onError(`ICE ${ice} — dua laptop ga saling tembus. Cek AP isolation / beda subnet.`)
      }
    }, 20000)
    void t0
    void cand
  }

  private handleData(raw: unknown): void {
    // Sama seperti di NetHost.parse: PeerJS nganterin OBJEK, bukan string.
    // Syarat `typeof raw !== 'string'` dulu bikin semua snapshot dibuang.
    let msg: NetMsg
    if (raw && typeof raw === 'object') {
      msg = raw as NetMsg
      if (typeof (msg as { t?: unknown }).t !== 'string') return
    } else if (typeof raw === 'string') {
      if (raw.length > MAX_MSG_LEN) return
      try {
        msg = JSON.parse(raw) as NetMsg
      } catch {
        return
      }
    } else {
      return
    }
    switch (msg.t) {
      case 'lobby': {
        this.onLobby(msg.players)
        return
      }
      case 'start': {
        this.myId = msg.you
        this.onStart(msg.you)
        return
      }
      case 'snapshot': {
        // Datang dalam bentuk padat (array angka) — dibalikin ke bentuk objek
        // di sini juga, jadi seluruh kode render di bawah ga berubah sama sekali.
        const heroes = msg.h.map(unpackHero)
        const zombies = msg.z.map(unpackZombie)
        this.buffer.push({
          seq: msg.q,
          floor: msg.f,
          ack: typeof msg.a === 'number' ? msg.a : 0,
          // performance.now(), BUKAN Date.now() — harus sejam dengan target
          // di getRenderState (lihat penjelasan di sana)
          receivedAt: performance.now(),
          heroes,
          zombies,
          events: msg.e,
        })
        // Simpan 8 snapshot terakhir (~400ms di 20Hz) — buang yang tua.
        // Harus > RENDER_DELAY biar pasangan interpolasinya selalu ada,
        // termasuk waktu ada paket yang telat.
        if (this.buffer.length > 8) this.buffer.shift()
        // event langsung diambil (bukan diinterpolasi)
        this.pendingEvents.push(...msg.e)
        return
      }
      case 'roomClosed': {
        this.onRoomClosed()
        return
      }
    }
  }

  private handleClose(): void {
    this.connected = false
    this.onRoomClosed()
  }

  // ===== API GameScene =====
  sendReady(): void {
    this.conn?.send({ t: 'ready' })
  }

  // Kirim input — throttle ke ~30Hz biar ga spam.
  // Balikannya: nomor urut input yang barusan dikirim, atau 0 kalau frame ini
  // dilewat. Nomor itu dipakai GameScene buat nyatet posisi prediksinya
  // (catatJejak) supaya rekonsiliasi nanti apple-to-apple.
  sendInput(x: number, y: number): number {
    if (!this.connected || !this.conn) return 0
    this.frameSeq++
    // Tiap 2 frame (60fps -> 30Hz). Sebelumnya tiap 3 (20Hz) = tambahan
    // ~17ms delay arah baru. Payload input cuma ~30 byte, jadi murah.
    if (this.frameSeq % 2 !== 0) return 0
    const s = ++this.inputSeq
    this.conn.send({ t: 'input', x: clamp1(x), y: clamp1(y), s })
    return s
  }

  // Catat posisi prediksi client pas input nomor `s` dikirim
  catatJejak(s: number, x: number, y: number): void {
    this.jejak.push({ s, x, y })
    // ~2 detik riwayat di 30Hz. Lebih dari itu ga ada gunanya — latensi
    // sebesar itu game-nya udah ga kepakai duluan.
    if (this.jejak.length > 60) this.jejak.shift()
  }

  // ===== Rekonsiliasi =====
  // Masalah lama: posisi client dibandingkan langsung dengan posisi host dari
  // snapshot. Dua-duanya BENAR, cuma beda waktu — snapshot itu potret host
  // ~1 latensi yang lalu, jadi pas kita jalan, host "ketinggalan" 40-80px.
  // Selisih semu itu yang dikoreksi, dan hasilnya hero kelihatan ketarik
  // mundur tiap kali berhenti. Nutupinnya dulu pakai zona mati + tunda 400ms,
  // tapi begitu latensi lewat 400ms (TURN relay) tarikannya balik lagi.
  //
  // Sekarang host ngasih tau input nomor berapa yang dia pakai (`ack`). Kita
  // ambil posisi prediksi KITA saat input nomor itu dikirim, lalu bandingkan
  // dengan posisi host — dua-duanya potret momen yang sama. Kalau prediksi
  // benar hasilnya nol berapa pun latensinya, jadi ga ada lagi tarikan palsu.
  //
  // Balikannya cuma sekali per snapshot baru (null kalau belum ada yang baru).
  ambilKoreksi(myId: number): { x: number; y: number; jauh: number } | null {
    const akhir = this.buffer[this.buffer.length - 1]
    if (!akhir || akhir.seq === this.ackTerpakai) return null
    const host = akhir.heroes.find((h) => h.id === myId)
    if (!host) return null
    this.ackTerpakai = akhir.seq
    // Cari jejak yang nomornya sama dengan ack host
    let cocok: JejakInput | undefined
    for (const j of this.jejak) {
      if (j.s <= akhir.ack) cocok = j
      else break
    }
    // Belum pernah ngirim input (baru masuk) — pakai posisi host apa adanya
    if (!cocok) return null
    // Buang jejak yang udah lewat, biar ga numpuk
    this.jejak = this.jejak.filter((j) => j.s >= akhir.ack)
    const dx = host.x - cocok.x
    const dy = host.y - cocok.y
    return { x: dx, y: dy, jauh: Math.hypot(dx, dy) }
  }

  // Wajib dipanggil tiap kali GameScene menerapkan koreksi ke posisi hero.
  //
  // Riwayat jejak itu "posisi kita di masa lalu". Kalau kita geser posisi
  // sekarang tapi riwayatnya ga ikut digeser, snapshot berikutnya bakal
  // ngitung ulang selisih yang SUDAH dibayar — koreksinya numpuk dan hero
  // malah kelewat jauh (di uji: latensi 500ms bikin hero ketinggalan ~98px
  // dari host, padahal prediksinya sendiri udah benar).
  geserJejak(dx: number, dy: number): void {
    for (const j of this.jejak) {
      j.x += dx
      j.y += dy
    }
  }

  // minta host pindah floor (host yang autoritatif)
  sendFloor(floor: number): void {
    if (!this.connected || !this.conn) return
    this.conn.send({ t: 'floor', floor })
  }

  // Lapor koin yang barusan diambil. Client udah menghapusnya lokal biar
  // responsif; host yang mencoret koin itu buat semua orang.
  sendCoin(id: number): void {
    if (!this.connected || !this.conn || id < 0) return
    this.conn.send({ t: 'coin', id })
  }

  // Kabari host tiap profil berubah (ganti job, beli senjata/armor, alokasi
  // stat, naik level). Host yang jalanin hero kita, jadi dia harus tau.
  sendProfile(profile: PlayerProfile): void {
    if (!this.connected || !this.conn) return
    this.conn.send({ t: 'profile', profile })
  }

  // Snapshot untuk render — interpolasi antara 2 snapshot sekitar now-delay.
  //
  // Jamnya WAJIB satu sumber (performance.now). Dulu snapshot dicap pakai
  // Date.now() (epoch, ~1.79e12) tapi pembandingnya `scene.time.now` (relatif
  // sejak halaman dibuka, ~1e5). Angkanya beda 10 pangkat 7, jadi syarat
  // `receivedAt <= target` ga pernah kepenuhan: pasangan interpolasi ga pernah
  // ketemu dan client SELALU jatuh ke cabang "pakai yang terbaru aja".
  // Efeknya musuh & pemain lain lompat tiap snapshot masuk, bukan bergerak —
  // itu yang kebaca sebagai patah-patah / delay walau jaringannya sehat.
  getRenderState(): { heroes: HeroNetState[]; zombies: ZombieNetState[] } {
    if (this.buffer.length === 0) {
      return { heroes: this.latestHeroes, zombies: this.latestZombies }
    }
    const target = performance.now() - RENDER_DELAY_MS
    // cari pasangan snapshot sebelum/sesudah target
    let a = this.buffer[0]
    let b: SnapshotBufferEntry | undefined
    for (const s of this.buffer) {
      if (s.receivedAt <= target) a = s
      else {
        b = s
        break
      }
    }
    if (!b || a === b) {
      // Buffer kehabisan — paket berikutnya telat. Dulu di sini langsung
      // dipakai snapshot terbaru apa adanya: semua musuh BEKU di tempat,
      // lalu LOMPAT begitu paket telat itu nyampe. Pola beku-lompat itu yang
      // paling kebaca sebagai "ga smooth", bahkan pas jaringannya sehat —
      // cukup satu paket telat sekali-sekali.
      //
      // Sekarang gerakannya diteruskan (ekstrapolasi) dari dua snapshot
      // terakhir, dibatasi EXTRAPOLATE_MAX_MS. Batasnya penting: kalau musuh
      // sebetulnya sudah berhenti, ekstrapolasi kelamaan bikin dia meluncur
      // jauh lalu ditarik balik — obatnya malah lebih parah dari penyakitnya.
      const n = this.buffer.length
      const last = this.buffer[n - 1]
      const prev = n >= 2 ? this.buffer[n - 2] : null
      const maju = target - last.receivedAt
      if (!prev || maju <= 0 || maju > EXTRAPOLATE_MAX_MS) {
        this.latestHeroes = last.heroes
        this.latestZombies = last.zombies
        return { heroes: this.latestHeroes, zombies: this.latestZombies }
      }
      const dt = Math.max(1, last.receivedAt - prev.receivedAt)
      const k = maju / dt
      this.latestHeroes = lerpHeroes(prev.heroes, last.heroes, 1 + k)
      this.latestZombies = lerpZombies(prev.zombies, last.zombies, 1 + k)
      return { heroes: this.latestHeroes, zombies: this.latestZombies }
    }
    const t = Math.max(0, Math.min(1, (target - a.receivedAt) / Math.max(1, b.receivedAt - a.receivedAt)))
    this.latestHeroes = lerpHeroes(a.heroes, b.heroes, t)
    this.latestZombies = lerpZombies(a.zombies, b.zombies, t)
    return { heroes: this.latestHeroes, zombies: this.latestZombies }
  }

  // floor aktif host (dari snapshot terakhir)
  getFloor(): number {
    return this.buffer.length > 0 ? this.buffer[this.buffer.length - 1].floor : 1
  }

  drainEvents(): NetEvent[] {
    const evts = this.pendingEvents
    this.pendingEvents = []
    return evts
  }

  disconnect(): void {
    try {
      this.conn?.send({ t: 'bye' })
    } catch {
      // ignore
    }
    try {
      this.conn?.close()
    } catch {
      // ignore
    }
    try {
      this.peer?.destroy()
    } catch {
      // ignore
    }
    this.connected = false
    this.buffer = []
    this.jejak = []
    this.latestHeroes = []
    this.latestZombies = []
    this.pendingEvents = []
  }
}

// ===== helpers =====
function clamp1(v: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0
  return Math.max(-1, Math.min(1, v))
}

// host peer id dari room code: hash 4 digit -> cari id yang roomCode()-nya sama
// Implementasi: host id = haqi_XXXXXX_TTTTTT. roomCode = hash(id) % 10000.
// Client ga bisa brute-force peer id asli dari code, jadi host harus
// register id-nya di signaling. PeerJS cloud default nyimpen id -> connect
// butuh id penuh. Solusi: host id dibuat DETERMINISTIK dari code:
// haqi_<code>_<salt>. Client connect ke haqi_<code>_0.
export function hostPeerIdFromCode(code: string): string {
  const clean = code.replace(/\D/g, '').padStart(4, '0').slice(0, 4)
  return `haqi_${clean}_0`
}

// ---- helper ----


// interpolasi linear antar 2 snapshot
// t > 1 = ekstrapolasi (nerusin gerakan). HP sengaja TIDAK diekstrapolasi —
// nebak darah musuh bikin bar-nya turun-naik sendiri.
function lerpHeroes(a: HeroNetState[], b: HeroNetState[], t: number): HeroNetState[] {
  return b.map((hb) => {
    const ha = a.find((h) => h.id === hb.id)
    if (!ha) return hb
    return {
      ...hb,
      x: ha.x + (hb.x - ha.x) * t,
      y: ha.y + (hb.y - ha.y) * t,
      hp: hb.hp,
      maxHp: hb.maxHp,
      lastDir: hb.lastDir,
      moving: hb.moving,
    }
  })
}

function lerpZombies(a: ZombieNetState[], b: ZombieNetState[], t: number): ZombieNetState[] {
  return b.map((zb) => {
    const za = a.find((z) => z.id === zb.id)
    if (!za) return zb
    return {
      ...zb,
      x: za.x + (zb.x - za.x) * t,
      y: za.y + (zb.y - za.y) * t,
      hp: zb.hp,
    }
  })
}
