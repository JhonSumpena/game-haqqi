// Ekstrak warna dominan dari BMP 64x64 (haqi.png downsample)
// Output: warna dominan per region (kepala, badan, bawah) buat bikin palette karakter
const fs = require('fs')

const buf = fs.readFileSync('/tmp/haqi_64.bmp')
// BMP header: pixel offset di byte 10 (4 byte little endian)
const pixelOffset = buf.readUInt32LE(10)
// width/height di byte 18/22 (int32)
const w = buf.readInt32LE(18)
const hRaw = buf.readInt32LE(22)
const h = Math.abs(hRaw)
const topDown = hRaw < 0
// 24-bit BMP: 3 byte per pixel BGR, row padded to 4 bytes
const rowSize = Math.ceil((w * 3) / 4) * 4

// quantize warna ke bucket 32-level per channel
function bucket(v) {
  return Math.floor(v / 32) * 32
}

// region: 'head' (0-25%), 'body' (25-60%), 'legs' (60-100%)
const regions = {
  head: new Map(),
  body: new Map(),
  legs: new Map(),
}

for (let y = 0; y < h; y++) {
  const srcY = topDown ? y : h - 1 - y
  for (let x = 0; x < w; x++) {
    const idx = pixelOffset + srcY * rowSize + x * 3
    const b = buf[idx]
    const g = buf[idx + 1]
    const r = buf[idx + 2]
    const key = `${bucket(r)},${bucket(g)},${bucket(b)}`
    const region = y < h * 0.25 ? 'head' : y < h * 0.6 ? 'body' : 'legs'
    const map = regions[region]
    const cur = map.get(key) || { count: 0, r: 0, g: 0, b: 0 }
    cur.count++
    cur.r += r
    cur.g += g
    cur.b += b
    map.set(key, cur)
  }
}

for (const [region, map] of Object.entries(regions)) {
  const sorted = [...map.entries()].sort((a, b) => b[1].count - a[1].count)
  console.log(`=== ${region.toUpperCase()} ===`)
  sorted.slice(0, 6).forEach(([key, v]) => {
    const r = Math.round(v.r / v.count)
    const g = Math.round(v.g / v.count)
    const b = Math.round(v.b / v.count)
    const hex = '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
    console.log(`  ${hex}  (${v.count} px)`)
  })
}
