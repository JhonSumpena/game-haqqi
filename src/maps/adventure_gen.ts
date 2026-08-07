// ===== Adventure Map Generator — Ciracas Jakarta Timur =====
// Procedural room-based: bikin room random, hubungin koridor (road),
// sisanya bangunan. Seed = floor → deterministic, tiap floor beda.
import { ADVENTURE_FLOOR_MIN, ADVENTURE_FLOOR_MAX } from '../config'

export interface BuildingRect { x: number; y: number; w: number; h: number }
export interface MapLabel { x: number; y: number; text: string }
export interface GeneratedMap {
  cols: number
  rows: number
  roadMask: string
  buildings: BuildingRect[]
  labels: MapLabel[]
  spawn: { x: number; y: number }
  exit: { x: number; y: number }
}

// Nama jalan/gang ala Ciracas Jakarta Timur — dikocok per floor
const CIRACAS_STREETS = [
  'Jl. Raya Bogor', 'Jl. Raya Ciracas', 'Jl. Raya Cibubur', 'Jl. Raya Condet',
  'Gang Nangka', 'Gang Manggis', 'Gang Jambu', 'Gang Rambutan',
  'Gang H. Zen', 'Gang H. Muhri', 'Gang H. Nawawi', 'Gang H. Usman',
  'Gang M. Kahfi', 'Gang M. Saidi', 'Gang Aladin', 'Gang Nurul Iman',
  'Jl. Centex', 'Jl. Penganten Ali', 'Jl. Kerja Bakti', 'Jl. Cikeas',
  'Gang Beringin', 'Gang Melati', 'Gang Kenanga', 'Gang Cempaka',
  'Gang Sawo', 'Gang Durian', 'Gang Salak', 'Gang Duku',
]

// RNG deterministic — mulberry32, seed number
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function generateAdventureMap(floor: number): GeneratedMap {
  const rand = mulberry32(floor * 7919 + 13)
  // Ukuran makin gede makin dalam
  const cols = ADVENTURE_FLOOR_MIN + Math.floor(rand() * (ADVENTURE_FLOOR_MAX - ADVENTURE_FLOOR_MIN))
  const rows = ADVENTURE_FLOOR_MIN + Math.floor(rand() * (ADVENTURE_FLOOR_MAX - ADVENTURE_FLOOR_MIN))

  // Grid: 0 = bangunan/blocked, 1 = road
  const grid: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0))

  // Room-based: 6-10 room, tiap room = area road
  const roomCount = 6 + Math.floor(rand() * 5)
  const rooms: { x: number; y: number; w: number; h: number; index: number }[] = []
  for (let i = 0; i < roomCount; i++) {
    const w = 4 + Math.floor(rand() * 6)
    const h = 4 + Math.floor(rand() * 6)
    const x = 2 + Math.floor(rand() * (cols - w - 4))
    const y = 2 + Math.floor(rand() * (rows - h - 4))
    rooms.push({ x, y, w, h, index: i })
    for (let ry = y; ry < y + h; ry++) {
      for (let rx = x; rx < x + w; rx++) {
        grid[ry][rx] = 1
      }
    }
  }

  // Koridor hubungin room — L-shaped, 2 tile lebar (biar ga stuck pas papasan zombie)
  const connect = (a: { x: number; y: number; index: number }, b: { x: number; y: number; index: number }) => {
    const ax = a.x + Math.floor((rooms[a.index]?.w ?? 0) / 2)
    const ay = a.y + Math.floor((rooms[a.index]?.h ?? 0) / 2)
    const bx = b.x + Math.floor((rooms[b.index]?.w ?? 0) / 2)
    const by = b.y + Math.floor((rooms[b.index]?.h ?? 0) / 2)
    // Horizontal dulu, terus vertikal — lebar 2 tile
    for (let x = Math.min(ax, bx) - 1; x <= Math.max(ax, bx) + 1; x++) {
      if (grid[ay] && ay < rows) grid[ay][x] = 1
      if (grid[ay + 1] && ay + 1 < rows) grid[ay + 1][x] = 1
    }
    for (let y = Math.min(ay, by); y <= Math.max(ay, by) + 1; y++) {
      if (grid[y] && bx < cols) grid[y][bx] = 1
      if (grid[y] && bx + 1 < cols) grid[y][bx + 1] = 1
    }
  }
  for (let i = 1; i < rooms.length; i++) {
    connect(rooms[i - 1], rooms[i])
  }

  // ROAD_MASK string — '1' road, '0' blocked
  let roadMask = ''
  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      roadMask += grid[ry][rx] ? '1' : '0'
    }
  }

  // BUILDINGS — semua tile non-road jadi building rect (kumpulin contiguous)
  const buildings: BuildingRect[] = []
  const visited = new Set<string>()
  const findBuilding = (sx: number, sy: number): BuildingRect | null => {
    if (grid[sy][sx] === 1 || visited.has(`${sx},${sy}`)) return null
    // Expand horizontal
    let w = 1
    while (sx + w < cols && grid[sy][sx + w] === 0 && !visited.has(`${sx + w},${sy}`)) w++
    let h = 1
    outer: while (sy + h < rows) {
      for (let x = sx; x < sx + w; x++) {
        if (grid[sy + h][x] === 1 || visited.has(`${x},${sy + h}`)) break outer
      }
      h++
    }
    for (let y = sy; y < sy + h; y++) {
      for (let x = sx; x < sx + w; x++) visited.add(`${x},${y}`)
    }
    return { x: sx, y: sy, w, h }
  }
  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      const b = findBuilding(rx, ry)
      if (b) buildings.push(b)
    }
  }

  // Labels — nama jalan di koridor panjang.
  //
  // BUG lama: loop-nya jalan per BARIS. Koridor di sini lebar 4-10 tile,
  // jadi satu jalan yang sama menghasilkan satu label per baris — 7 nama
  // ditumpuk di titik yang praktis sama. Itu yang bikin "di 1 jalan bisa
  // ada 3 nama jalan atau lebih".
  //
  // Sekarang: begitu satu run dikasih nama, seluruh lebar koridornya
  // ditandai terpakai, plus ada jarak minimum antar label.
  const labels: MapLabel[] = []
  const streetNames = [...CIRACAS_STREETS].sort(() => rand() - 0.5)
  let nameIdx = 0
  const dipakai: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false))
  const JARAK_MIN = 10 // tile — kira-kira 2 layar teks, cukup buat ga tabrakan

  const bolehTaruh = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return false
    if (dipakai[y][x]) return false
    return labels.every((l) => Math.abs(l.x - x) + Math.abs(l.y - y) >= JARAK_MIN)
  }
  const tandai = (x0: number, x1: number, y0: number, y1: number) => {
    for (let y = Math.max(0, y0); y <= Math.min(rows - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(cols - 1, x1); x++) dipakai[y][x] = true
    }
  }

  // Koridor horizontal
  for (let ry = 2; ry < rows - 2; ry++) {
    let run = 0
    let start = 0
    const tutupRun = () => {
      if (run >= 8 && nameIdx < streetNames.length) {
        const cx = start + Math.floor(run / 2)
        if (bolehTaruh(cx, ry)) {
          labels.push({ x: cx, y: ry, text: streetNames[nameIdx++] })
          // Tandai seluruh lebar koridor, bukan cuma barisnya
          tandai(start, start + run - 1, ry - 5, ry + 5)
        }
      }
      run = 0
    }
    for (let rx = 0; rx < cols; rx++) {
      if (grid[ry][rx] === 1) {
        if (run === 0) start = rx
        run++
      } else {
        tutupRun()
      }
    }
    tutupRun()
  }

  // Koridor vertikal (kalau masih ada nama sisa)
  for (let rx = 2; rx < cols - 2 && nameIdx < streetNames.length; rx++) {
    let run = 0
    let start = 0
    const tutupRun = () => {
      if (run >= 8 && nameIdx < streetNames.length) {
        const cy = start + Math.floor(run / 2)
        if (bolehTaruh(rx, cy)) {
          labels.push({ x: rx, y: cy, text: streetNames[nameIdx++] })
          tandai(rx - 5, rx + 5, start, start + run - 1)
        }
      }
      run = 0
    }
    for (let ry = 0; ry < rows; ry++) {
      if (grid[ry][rx] === 1) {
        if (run === 0) start = ry
        run++
      } else {
        tutupRun()
      }
    }
    tutupRun()
  }

  // SPAWN — room pertama (kiri atas), EXIT — room terjauh (Manhattan)
  const firstRoom = rooms[0]
  const spawn = {
    x: firstRoom.x + Math.floor(firstRoom.w / 2),
    y: firstRoom.y + Math.floor(firstRoom.h / 2),
  }
  // Exit: room dengan jarak Manhattan terjauh dari spawn
  let exit = { x: spawn.x, y: spawn.y }
  let bestD = -1
  for (const r of rooms) {
    const cx = r.x + Math.floor(r.w / 2)
    const cy = r.y + Math.floor(r.h / 2)
    const d = Math.abs(cx - spawn.x) + Math.abs(cy - spawn.y)
    if (d > bestD) {
      bestD = d
      exit = { x: cx, y: cy }
    }
  }

  return { cols, rows, roadMask, buildings, labels, spawn, exit }
}
