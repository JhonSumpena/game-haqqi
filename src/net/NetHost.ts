// ===== NetHost — sisi otoritas (Player 1) =====
// Bikin room via PeerJS, terima input dari client, broadcast snapshot tiap
// 100ms. GameScene host yang pegang sim; kelas ini cuma transport + buffer.
import Peer from 'peerjs'
import type { DataConnection } from 'peerjs'
import type { NetMsg, LobbyPlayer, PlayerProfile, HeroNetState, ZombieNetState, NetEvent } from './types'
import { MAX_MSG_LEN, ICE_CONFIG, packHero, packZombie } from './types'

export interface RemoteInput {
  x: number
  y: number
}

const MAX_CLIENTS = 3 // total pemain 4 (host + 3)

export class NetHost {
  private conns = new Map<number, DataConnection>()
  private inputs = new Map<number, RemoteInput>()
  // Nomor input terakhir yang sudah diproses per client. Dikirim balik di
  // snapshot supaya client tau posisi host ini "hasil input yang mana".
  private ack = new Map<number, number>()
  private profiles = new Map<number, PlayerProfile>() // 0 = host
  private ready = new Set<number>()
  private nextId = 1
  private started = false
  private emitSeq = 0
  private peer: Peer

  // callbacks (dipasang GameScene)
  onInput: (netId: number, input: RemoteInput) => void = () => {}
  onJoin: (netId: number, profile: PlayerProfile, name: string) => void = () => {}
  onLeft: (netId: number) => void = () => {}
  onLobby: (players: LobbyPlayer[]) => void = () => {}
  onFloor: (netId: number, floor: number) => void = () => {}
  onCoin: (netId: number, coinId: number) => void = () => {}
  onProfile: (netId: number, profile: PlayerProfile) => void = () => {}

  constructor() {
    // Peer id DETERMINISTIK dari room code (4 digit) — client ngeconnect
    // ke `haqi_<code>_0` tanpa tau id host asli. Code dipilih acak oleh host.
    this.room = String(Math.floor(Math.random() * 10000)).padStart(4, '0')
    const id = `haqi_${this.room}_0`
    console.log('[net] host peer id:', id)
    this.peer = new Peer(id, { config: ICE_CONFIG, debug: 3 })
  }

  get peerId(): string {
    return this.peer.id
  }

  // Uji mandiri: bisa ga browser+jaringan HOST ngumpulin kandidat ICE?
  // Dijalankan sebelum ada client, jadi kalau hasilnya 0 kita langsung tau
  // masalahnya di sisi host — bukan nunggu client nyangkut 20 detik dulu.
  static probeNetwork(): Promise<{ jumlah: number; tipe: string[]; policy: string }> {
    return new Promise((resolve) => {
      const tipe = new Set<string>()
      let n = 0
      let pc: RTCPeerConnection
      try {
        pc = new RTCPeerConnection(ICE_CONFIG)
      } catch {
        resolve({ jumlah: 0, tipe: [], policy: 'gagal-bikin-pc' })
        return
      }
      const policy = pc.getConfiguration?.().iceTransportPolicy ?? 'all'
      const selesai = () => {
        try {
          pc.close()
        } catch {
          // sudah tertutup
        }
        resolve({ jumlah: n, tipe: [...tipe], policy })
      }
      pc.onicecandidate = (e) => {
        if (!e.candidate) {
          selesai()
          return
        }
        n++
        if (e.candidate.type) tipe.add(e.candidate.type)
      }
      pc.createDataChannel('probe')
      pc.createOffer()
        .then((o) => pc.setLocalDescription(o))
        .catch(() => selesai())
      setTimeout(selesai, 6000)
    })
  }

  roomCode(): string {
    return this.room || '0000'
  }
  private room = ''

  // ===== lifecycle =====
  onOpen(cb: () => void): void {
    this.peer.on('open', () => {
      console.log('[net] host peer open:', this.peer.id)
      cb()
    })
  }
  onError(cb: (err: string) => void): void {
    this.peer.on('error', (e) => {
      console.error('[net] host peer error:', e.type, e.message)
      cb(e.type || 'peer_error')
    })
  }

  // Terima koneksi client (maks 3). Tolak kalau udah mulai / penuh.
  onConnection(cb: () => void): void {
    this.peer.on('connection', (conn) => {
      if (this.started || this.conns.size >= MAX_CLIENTS) {
        this.trySend(conn, { t: 'roomClosed' })
        conn.close()
        return
      }
      const netId = this.nextId++
      this.conns.set(netId, conn)

      // Diagnostik ICE sisi host. Kalau host gagal ngumpulin kandidat (mis.
      // tab-nya masih pakai config relay lama), client bakal nyangkut selamanya
      // tanpa error — jadi ini dicetak biar ketahuan dari sisi sini juga.
      {
        const poll = setInterval(() => {
          const pc = (conn as unknown as { peerConnection?: RTCPeerConnection }).peerConnection
          if (!pc) return
          clearInterval(poll)
          const tipe = new Set<string>()
          pc.addEventListener('icecandidate', (e) => {
            if (e.candidate?.type) tipe.add(e.candidate.type)
          })
          pc.addEventListener('iceconnectionstatechange', () => {
            console.log(`[net] HOST ICE:${pc.iceConnectionState} kandidat:${[...tipe].join(',') || 'BELUM ADA'}`)
          })
          setTimeout(() => {
            const cfg = pc.getConfiguration?.()
            console.log(
              `[net] HOST ringkasan | kandidat:${[...tipe].join(',') || 'NOL'} | policy:${cfg?.iceTransportPolicy ?? 'all(default)'}`
            )
            if (cfg?.iceTransportPolicy === 'relay') {
              console.error('[net] HOST MASIH PAKAI relay-only — tab ini belum reload penuh. Cmd+Shift+R.')
            }
          }, 8000)
        }, 120)
      }
      console.log('[net] host connection received, netId:', netId, 'peer:', conn.peer)

      conn.on('data', (raw) => {
        const msg = this.parse(raw)
        if (!msg) return
        switch (msg.t) {
          case 'welcome': {
            const name = sanitize(msg.name)
            this.profiles.set(netId, bersihkanProfil(msg.profile, name))
            this.onJoin(netId, this.profiles.get(netId)!, name)
            console.log('[net] host welcome from', netId, name)
            this.emitLobby()
            return
          }
          case 'profile': {
            // Profil client berubah di tengah main. Disimpan juga di sini
            // (bukan cuma diteruskan) karena `eachProfile` dipakai lagi buat
            // bikin ulang hero tiap pindah floor — kalau ga di-update, ganti
            // job-nya ke-reset balik begitu ganti map.
            const lama = this.profiles.get(netId)
            const baru = bersihkanProfil(msg.profile, lama?.name ?? 'Pemain')
            this.profiles.set(netId, baru)
            this.onProfile(netId, baru)
            return
          }
          case 'ready': {
            this.ready.add(netId)
            this.emitLobby()
            return
          }
          case 'input': {
            if (this.started) {
              const input = { x: clamp1(msg.x), y: clamp1(msg.y) }
              this.inputs.set(netId, input)
              // Paket bisa datang ga urut — ack cuma boleh maju
              const s = typeof msg.s === 'number' && Number.isFinite(msg.s) ? msg.s : 0
              if (s > (this.ack.get(netId) ?? 0)) this.ack.set(netId, s)
              this.onInput(netId, input)
            }
            return
          }
          case 'floor': {
            this.onFloor(netId, msg.floor)
            return
          }
          case 'coin': {
            if (this.started && typeof msg.id === 'number') this.onCoin(netId, msg.id)
            return
          }
          case 'bye': {
            conn.close()
            return
          }
        }
      })
      conn.on('close', () => this.dropConn(netId))
      // ICE state — PeerJS emit di connection (EventEmitter), bukan dataChannel
      conn.on('iceStateChanged', (state: string) => {
        console.log('[net] host iceState:', state, 'netId:', netId)
      })
      cb()
    })
  }

  private dropConn(netId: number): void {
    this.conns.delete(netId)
    this.inputs.delete(netId)
    this.ack.delete(netId)
    this.profiles.delete(netId)
    this.ready.delete(netId)
    this.onLeft(netId)
    this.emitLobby()
  }

  // ===== state =====
  lobbyList(): LobbyPlayer[] {
    const list: LobbyPlayer[] = []
    this.conns.forEach((conn, id) => {
      list.push({
        id,
        peerId: conn.peer,
        name: this.profiles.get(id)?.name ?? 'Pemain',
        ready: this.ready.has(id),
      })
    })
    return list
  }

  emitLobby(): void {
    this.onLobby(this.lobbyList())
    this.broadcast({ t: 'lobby', players: this.lobbyList() })
  }

  setHostProfile(p: PlayerProfile): void {
    this.profiles.set(0, p)
  }

  clientCount(): number {
    // profiles UDAH termasuk host (id 0, diisi setHostProfile). Dulu di-`+1`
    // lagi, jadi host kehitung dua kali: belum ada yang join pun udah "2/4"
    // dan tombol MULAI kebuka padahal main sendirian.
    let klien = 0
    this.profiles.forEach((_, id) => {
      if (id !== 0) klien++
    })
    return klien + 1 // + host sendiri
  }
  isStarted(): boolean {
    return this.started
  }

  // ===== komunikasi =====
  private broadcast(msg: NetMsg, except?: number): void {
    this.conns.forEach((c, id) => {
      if (id === except) return
      this.trySend(c, msg)
    })
  }

  private trySend(conn: DataConnection, msg: unknown): void {
    // koneksi harus udah open — kalau tidak, PeerJS lempar 'Connection is not open'
    if (!conn.open) return
    try {
      conn.send(msg)
    } catch {
      // channel rusak — biarkan drop
    }
  }

  private parse(raw: unknown): NetMsg | null {
    // PeerJS (serialisasi default) nganterin OBJEK, bukan string. Dulu di sini
    // langsung `return null` kalau bukan string — jadi SEMUA pesan dibuang
    // diam-diam: welcome, ready, input, snapshot. Koneksi kebentuk tapi ga ada
    // data yang pernah lewat. Sekarang dua-duanya diterima.
    if (raw && typeof raw === 'object') {
      const m = raw as NetMsg
      return typeof (m as { t?: unknown }).t === 'string' ? m : null
    }
    if (typeof raw !== 'string') return null
    if (raw.length > MAX_MSG_LEN) return null
    try {
      return JSON.parse(raw) as NetMsg
    } catch {
      return null
    }
  }

  // ===== API GameScene (host) =====
  sendStart(): void {
    this.started = true
    // tiap client dapet `you` = netId sendiri — buat identify hero di snapshot
    this.conns.forEach((c, id) => {
      if (c.open) {
        this.trySend(c, { t: 'start', you: id })
        return
      }
      // Balapan: DataConnection sisi host kadang belum 'open' walau client-nya
      // udah. Dulu di sini langsung `return` dan pesan start-nya HILANG —
      // client ga pernah tau netId-nya, jadi nyangkut di 0 (= netId host) dan
      // ngira hero host itu dirinya sendiri. Sekarang ditunda sampai open.
      c.once('open', () => this.trySend(c, { t: 'start', you: id }))
    })
  }

  eachProfile(fn: (netId: number, p: PlayerProfile) => void): void {
    this.profiles.forEach((p, id) => fn(id, p))
  }
  profileOf(netId: number): PlayerProfile | null {
    return this.profiles.get(netId) ?? null
  }
  getInput(netId: number): RemoteInput {
    return { ...(this.inputs.get(netId) ?? { x: 0, y: 0 }) }
  }
  isReady(netId: number): boolean {
    return this.ready.has(netId)
  }

  // netId client yang lagi tersambung — GameScene butuh ini buat bikin
  // snapshot per-orang (musuh yang dikirim beda-beda tergantung posisi dia)
  clientIds(): number[] {
    return [...this.conns.keys()]
  }

  // Satu seq untuk seluruh putaran broadcast, biar urutan snapshot konsisten
  nextSeq(): number {
    return ++this.emitSeq
  }

  // Kirim snapshot yang SUDAH di-cull & dipadatkan ke satu client.
  // Dulu satu payload identik di-broadcast ke semua (semua musuh, bentuk objek
  // penuh) — itu yang bikin ~1.2 GB/jam.
  sendSnapshotTo(
    netId: number,
    seq: number,
    heroes: HeroNetState[],
    zombies: ZombieNetState[],
    events: NetEvent[],
    floor: number
  ): void {
    if (!this.started) return
    const conn = this.conns.get(netId)
    if (!conn) return
    this.trySend(conn, {
      t: 'snapshot',
      q: seq,
      f: floor,
      a: this.ack.get(netId) ?? 0,
      h: heroes.map(packHero),
      z: zombies.map(packZombie),
      e: events,
    })
  }

  cleanup(): void {
    this.broadcast({ t: 'roomClosed' })
    this.conns.forEach((c) => {
      try {
        c.close()
      } catch {
        // ignore
      }
    })
    this.conns.clear()
    this.inputs.clear()
    this.ack.clear()
    this.profiles.clear()
    this.ready.clear()
    try {
      this.peer.destroy()
    } catch {
      // ignore
    }
  }
}

// ---- helper ----


function clamp1(v: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0
  return Math.max(-1, Math.min(1, v))
}

// Profil datang dari jaringan — jangan dipercaya bentuknya. Field yang aneh
// bisa bikin GameScene crash (mis. stats bukan objek) atau nyuntik HTML lewat
// id yang dipakai buat nyari texture.
function bersihkanProfil(p: unknown, name: string): PlayerProfile {
  const o = (p ?? {}) as Record<string, unknown>
  const id = (v: unknown, fallback: string) =>
    typeof v === 'string' && /^[a-z0-9_-]{1,24}$/i.test(v) ? v : fallback
  const angka = (v: unknown, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : min
  const s = (o.stats ?? {}) as Record<string, unknown>
  return {
    name,
    heroId: id(o.heroId, 'haqi'),
    jobId: id(o.jobId, 'fighter'),
    weaponId: id(o.weaponId, 'stick'),
    armorId: id(o.armorId, 'none'),
    cosmeticId: id(o.cosmeticId, 'none'),
    level: angka(o.level, 1, 999),
    stats: {
      str: angka(s.str, 0, 999),
      agi: angka(s.agi, 0, 999),
      luck: angka(s.luck, 0, 999),
      vit: angka(s.vit, 0, 999),
    },
  }
}

// sanitize nama pemain — buang karakter HTML (XSS) + batas panjang
function sanitize(name: string): string {
  return (
    String(name)
      .replace(/[<>&"'`\\]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 16) || 'Pemain'
  )
}
