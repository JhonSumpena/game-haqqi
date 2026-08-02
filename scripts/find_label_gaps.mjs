// Script: cari koridor jalan yang belum ada label, buat usul nama gang baru
// Run: node scripts/find_label_gaps.mjs (dari haqi_game/)
import { readFileSync } from 'fs'

const src = readFileSync(new URL('../src/maps/jagakarsa_layout.ts', import.meta.url), 'utf8')
const ROAD_MASK = src.match(/ROAD_MASK = '([01]+)'/)[1]
const LABELS = JSON.parse(src.match(/LABELS: MapLabel\[\] = (\[.*?\])/s)[1])
const COLS = 56
const ROWS = 48
const road = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && ROAD_MASK[y * COLS + x] === '1'

// Koridor = run panjang horizontal/vertikal di road mask
const corridors = []
const seen = new Set()
for (let ty = 0; ty < ROWS; ty++) {
  for (let tx = 0; tx < COLS; tx++) {
    if (!road(tx, ty)) continue
    // horizontal run
    if (!road(tx - 1, ty) && road(tx + 1, ty)) {
      let x2 = tx
      while (road(x2 + 1, ty)) x2++
      if (x2 - tx >= 3) {
        const key = `h:${ty}:${tx}:${x2}`
        if (!seen.has(key)) { seen.add(key); corridors.push({ dir: 'h', y: ty, x1: tx, x2, len: x2 - tx + 1 }) }
      }
    }
    // vertical run
    if (!road(tx, ty - 1) && road(tx, ty + 1)) {
      let y2 = ty
      while (road(tx, y2 + 1)) y2++
      if (y2 - ty >= 3) {
        const key = `v:${tx}:${ty}:${y2}`
        if (!seen.has(key)) { seen.add(key); corridors.push({ dir: 'v', x: tx, y1: ty, y2, len: y2 - ty + 1 }) }
      }
    }
  }
}

// Label existing position
const labelPts = LABELS.map(l => ({ x: l.x, y: l.y }))

// Cari koridor yang jauh dari label existing (> 8 tile)
const far = corridors.filter(c => {
  const cx = c.dir === 'h' ? (c.x1 + c.x2) / 2 : c.x
  const cy = c.dir === 'v' ? (c.y1 + c.y2) / 2 : c.y
  return labelPts.every(l => Math.abs(l.x - cx) + Math.abs(l.y - cy) > 8)
})

console.log('Total koridor:', corridors.length)
console.log('Koridor tanpa label dekat:')
for (const c of far.sort((a, b) => b.len - a.len)) {
  if (c.dir === 'h') console.log(`H y=${c.y} x=${c.x1}-${c.x2} len=${c.len} mid=(${Math.floor((c.x1 + c.x2) / 2)}, ${c.y})`)
  else console.log(`V x=${c.x} y=${c.y1}-${c.y2} len=${c.len} mid=(${c.x}, ${Math.floor((c.y1 + c.y2) / 2)})`)
}
