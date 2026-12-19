import * as THREE from 'three'

// All textures are generated procedurally on <canvas> once and cached,
// so the twin needs no downloaded assets.

const cache = new Map<string, THREE.Texture>()

function memo(key: string, make: () => THREE.Texture) {
  let t = cache.get(key)
  if (!t) {
    t = make()
    cache.set(key, t)
  }
  return t
}

// ---------- noise ----------
function mulberry(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

class Noise {
  perm: Uint8Array
  grads: Float32Array
  constructor(seed = 1) {
    const r = mulberry(seed)
    this.perm = new Uint8Array(512)
    const p = Array.from({ length: 256 }, (_, i) => i)
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      ;[p[i], p[j]] = [p[j], p[i]]
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255]
    this.grads = new Float32Array(512)
    for (let i = 0; i < 256; i++) {
      const a = r() * Math.PI * 2
      this.grads[i * 2] = Math.cos(a)
      this.grads[i * 2 + 1] = Math.sin(a)
    }
  }
  // periodic gradient noise (period px, py) so textures tile
  n2(x: number, y: number, px = 256, py = 256) {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const g = (ix: number, iy: number, dx: number, dy: number) => {
      const h = this.perm[(((ix % px) + px) % px & 255) + this.perm[(((iy % py) + py) % py) & 255]] & 255
      return this.grads[h * 2] * dx + this.grads[h * 2 + 1] * dy
    }
    const u = xf * xf * (3 - 2 * xf)
    const v = yf * yf * (3 - 2 * yf)
    const a = g(xi, yi, xf, yf)
    const b = g(xi + 1, yi, xf - 1, yf)
    const c = g(xi, yi + 1, xf, yf - 1)
    const d = g(xi + 1, yi + 1, xf - 1, yf - 1)
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.4
  }
  fbm(x: number, y: number, oct: number, px: number, py: number) {
    let s = 0
    let amp = 0.5
    let f = 1
    for (let i = 0; i < oct; i++) {
      s += amp * this.n2(x * f, y * f, px * f, py * f)
      amp *= 0.5
      f *= 2
    }
    return s
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function toTex(c: HTMLCanvasElement, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

// ---------- wood grain (long boards) ----------
/** Plank-free wood grain, grain runs along U. Used for furniture & panels. */
export function woodGrain(key: string, pale: string, dark: string, seed = 3, rings = 9) {
  return memo('wood-' + key, () => {
    const W = 1024
    const H = 256
    const [c, ctx] = canvas(W, H)
    const img = ctx.createImageData(W, H)
    const nz = new Noise(seed)
    const P = hexRgb(pale)
    const D = hexRgb(dark)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W
        const v = y / H
        const warp = nz.fbm(u * 2, v * 1, 4, 2, 1) * 0.55
        const g = v * rings + warp + nz.n2(u * 2, v * 6, 2, 6) * 0.25
        const ring = Math.pow(Math.abs(Math.sin(g * Math.PI)), 6)
        const fibre = nz.n2(u * 6, v * 180, 6, 180) * 0.5 + 0.5
        const broad = nz.fbm(u * 3, v * 3, 3, 3, 3) * 0.5 + 0.5
        let t = 0.35 + ring * 0.35 + (fibre - 0.5) * 0.18 + (broad - 0.5) * 0.35
        t = clamp(t)
        const i = (y * W + x) * 4
        img.data[i] = lerp(P[0], D[0], t)
        img.data[i + 1] = lerp(P[1], D[1], t)
        img.data[i + 2] = lerp(P[2], D[2], t)
        img.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    return toTex(c)
  })
}

// ---------- parquet floor (merbau, short staggered strips) ----------
export function floorTexture() {
  return memo('floor', () => {
    const W = 1024
    const H = 1024
    const [c, ctx] = canvas(W, H)
    const img = ctx.createImageData(W, H)
    const nz = new Noise(11)
    const r = mulberry(5)
    // texture covers 1.6m x 1.6m ; strips 9cm wide, 40-90cm long
    const rows = 18
    const rowH = H / rows
    const tones: { start: number; len: number; tone: number; seed: number }[][] = []
    for (let j = 0; j < rows; j++) {
      const row: { start: number; len: number; tone: number; seed: number }[] = []
      let x = -r() * 400
      while (x < W) {
        const len = 260 + r() * 300
        row.push({ start: x, len, tone: r(), seed: r() * 100 })
        x += len
      }
      tones.push(row)
    }
    const pal = [hexRgb('#6b3518'), hexRgb('#3a1a0b'), hexRgb('#8a4a22'), hexRgb('#2a1208')]
    for (let y = 0; y < H; y++) {
      const j = Math.floor(y / rowH)
      const inRow = (y % rowH) / rowH
      const row = tones[j]
      for (let x = 0; x < W; x++) {
        let pl = row[0]
        for (const p of row) if (x >= p.start && x < p.start + p.len) pl = p
        // wrap last plank
        if (x < pl.start || x >= pl.start + pl.len) pl = row[row.length - 1]
        const u = x / W
        const v = y / H
        const grain =
          Math.pow(Math.abs(Math.sin((v * rows * 3 + nz.fbm(u * 3 + pl.seed, v * 8, 3, 3, 8) * 1.6) * Math.PI)), 3) * 0.5 +
          (nz.n2(u * 4, v * 220, 4, 220) * 0.5 + 0.5) * 0.35
        const tone = pl.tone
        const a = pal[Math.floor(tone * 3.999)]
        const b = pal[(Math.floor(tone * 3.999) + 1) % 4]
        const mix = clamp(0.3 + grain * 0.6 + (nz.n2(u * 8 + pl.seed, v * 2, 8, 2)) * 0.2)
        let rr = lerp(a[0], b[0], mix * 0.5) * (0.75 + grain * 0.5)
        let gg = lerp(a[1], b[1], mix * 0.5) * (0.75 + grain * 0.5)
        let bb = lerp(a[2], b[2], mix * 0.5) * (0.75 + grain * 0.5)
        // seams
        const edgeY = Math.min(inRow, 1 - inRow) * rowH
        const ex = Math.min(x - pl.start, pl.start + pl.len - x)
        const seam = Math.min(clamp(edgeY / 1.5), clamp(ex / 1.5))
        rr *= 0.45 + 0.55 * seam
        gg *= 0.45 + 0.55 * seam
        bb *= 0.45 + 0.55 * seam
        const i = (y * W + x) * 4
        img.data[i] = rr
        img.data[i + 1] = gg
        img.data[i + 2] = bb
        img.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    return toTex(c)
  })
}

/** Roughness map for the floor: lacquer with mild variation & darker seams. */
export function floorRoughness() {
  return memo('floor-r', () => {
    const W = 256
    const [c, ctx] = canvas(W, W)
    const img = ctx.createImageData(W, W)
    const nz = new Noise(4)
    for (let y = 0; y < W; y++)
      for (let x = 0; x < W; x++) {
        const v = 90 + nz.fbm(x / 32, y / 32, 3, 8, 8) * 60
        const i = (y * W + x) * 4
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v
        img.data[i + 3] = 255
      }
    ctx.putImageData(img, 0, 0)
    return toTex(c, false)
  })
}

// ---------- granite (black & white flowing gneiss, like the inlays) ----------
export function graniteTexture() {
  return memo('granite', () => {
    const W = 768
    const [c, ctx] = canvas(W, W)
    const img = ctx.createImageData(W, W)
    const nz = new Noise(21)
    for (let y = 0; y < W; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W
        const v = y / W
        const w1 = nz.fbm(u * 2, v * 2, 5, 2, 2)
        const w2 = nz.fbm(u * 4 + 5.2, v * 4 + 1.3, 4, 4, 4)
        // flowing gneiss bands: thin dark veins in a light grey body
        const band = Math.sin((v * 5 + u * 1 + w1 * 2.2 + w2 * 0.6) * Math.PI * 2)
        const band2 = Math.sin((v * 11 - u * 2 + w1 * 3.0 + w2 * 1.2) * Math.PI * 2)
        const vein = 1 - clamp(Math.abs(band) / 0.32)
        const vein2 = 1 - clamp(Math.abs(band2) / 0.18)
        const grit = nz.n2(u * 260, v * 260, 260, 260)
        const cloud = nz.fbm(u * 6, v * 6, 3, 6, 6)
        const val = clamp((150 + cloud * 45 + grit * 34 - Math.pow(vein, 1.5) * 135 - Math.pow(vein2, 2) * 70) / 255) * 255
        const i = (y * W + x) * 4
        img.data[i] = val * 0.97
        img.data[i + 1] = val
        img.data[i + 2] = val * 1.02
        img.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    return toTex(c)
  })
}

// ---------- cane webbing (octagonal open weave) ----------
export function caneTexture() {
  return memo('cane', () => {
    const W = 256
    const [c, ctx] = canvas(W, W)
    ctx.fillStyle = '#d8bd86'
    ctx.fillRect(0, 0, W, W)
    const cell = W / 8
    // holes
    ctx.fillStyle = '#000'
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        ctx.beginPath()
        ctx.arc(i * cell + cell / 2, j * cell + cell / 2, cell * 0.3, 0, Math.PI * 2)
        ctx.fill()
      }
    // strands shading
    ctx.globalAlpha = 0.35
    ctx.strokeStyle = '#a7834b'
    ctx.lineWidth = 2
    for (let k = -W; k < W * 2; k += cell / 2) {
      ctx.beginPath()
      ctx.moveTo(k, 0)
      ctx.lineTo(k + W, W)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(k, W)
      ctx.lineTo(k + W, 0)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    return toTex(c)
  })
}

/** alpha map matching caneTexture (white = solid). */
export function caneAlpha() {
  return memo('cane-a', () => {
    const W = 256
    const [c, ctx] = canvas(W, W)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, W, W)
    const cell = W / 8
    ctx.fillStyle = '#000'
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        ctx.beginPath()
        ctx.arc(i * cell + cell / 2, j * cell + cell / 2, cell * 0.3, 0, Math.PI * 2)
        ctx.fill()
      }
    return toTex(c, false)
  })
}

// ---------- rope basket weave (armchair backs) ----------
export function ropeTexture() {
  return memo('rope', () => {
    const W = 256
    const [c, ctx] = canvas(W, W)
    ctx.fillStyle = '#3b2c1c'
    ctx.fillRect(0, 0, W, W)
    const n = 8
    const s = W / n
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const horiz = (i + j) % 2 === 0
        const x = i * s
        const y = j * s
        for (let k = 0; k < 3; k++) {
          const g = ctx.createLinearGradient(
            horiz ? 0 : x + (k * s) / 3,
            horiz ? y + (k * s) / 3 : 0,
            horiz ? 0 : x + ((k + 1) * s) / 3,
            horiz ? y + ((k + 1) * s) / 3 : 0,
          )
          g.addColorStop(0, '#9c8461')
          g.addColorStop(0.5, '#e2cfa8')
          g.addColorStop(1, '#8a7252')
          ctx.fillStyle = g
          if (horiz) ctx.fillRect(x + 2, y + (k * s) / 3 + 1, s - 4, s / 3 - 2)
          else ctx.fillRect(x + (k * s) / 3 + 1, y + 2, s / 3 - 2, s - 4)
        }
      }
    return toTex(c)
  })
}

// ---------- board-formed concrete ----------
export function concreteTexture() {
  return memo('concrete', () => {
    const W = 512
    const [c, ctx] = canvas(W, W)
    const img = ctx.createImageData(W, W)
    const nz = new Noise(8)
    const boards = 6
    for (let y = 0; y < W; y++) {
      const b = Math.floor((y / W) * boards)
      const inB = ((y / W) * boards) % 1
      for (let x = 0; x < W; x++) {
        const u = x / W
        const v = y / W
        const n = nz.fbm(u * 6, v * 6, 4, 6, 6)
        const grain = nz.n2(u * 3 + b * 7, v * 60, 3, 60) * 0.5
        const seam = inB < 0.03 || inB > 0.97 ? -28 : 0
        const val = 128 + n * 40 + grain * 18 + seam + (b % 2) * 6
        const i = (y * W + x) * 4
        img.data[i] = val * 0.98
        img.data[i + 1] = val
        img.data[i + 2] = val * 1.0
        img.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    return toTex(c)
  })
}

// ---------- kumiko-like square lattice alpha ----------
export function latticeAlpha(cells = 8, bar = 0.18) {
  return memo('lattice-' + cells + bar, () => {
    const W = 512
    const [c, ctx] = canvas(W, W)
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, W)
    ctx.fillStyle = '#fff'
    const s = W / cells
    const b = s * bar
    for (let i = 0; i <= cells; i++) {
      ctx.fillRect(i * s - b / 2, 0, b, W)
      ctx.fillRect(0, i * s - b / 2, W, b)
    }
    const t = toTex(c, false, true)
    return t
  })
}

// ---------- leaf (compound leaflet cluster) ----------
export function leafTexture() {
  return memo('leaf', () => {
    const W = 256
    const [c, ctx] = canvas(W, W)
    ctx.clearRect(0, 0, W, W)
    const r = mulberry(3)
    // rachis
    ctx.strokeStyle = '#4b6b2a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(W / 2, W)
    ctx.quadraticCurveTo(W / 2 + 10, W / 2, W / 2 - 4, 8)
    ctx.stroke()
    for (let k = 0; k < 9; k++) {
      const t = 0.12 + k * 0.095
      const y = W - t * W
      for (const side of [-1, 1]) {
        if (k === 8 && side === 1) continue
        const len = 52 - k * 2.5 + r() * 8
        const ang = side * (0.9 + r() * 0.2)
        ctx.save()
        ctx.translate(W / 2 + (k === 8 ? 0 : side * 3), y)
        ctx.rotate(k === 8 ? 0 : ang - Math.PI / 2 * side * 0.15)
        const g = ctx.createLinearGradient(0, 0, 0, -len)
        const base = 90 + r() * 50
        g.addColorStop(0, `rgb(${base * 0.45},${base},${base * 0.3})`)
        g.addColorStop(1, `rgb(${base * 0.6},${base * 1.25},${base * 0.35})`)
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(len * 0.28, -len * 0.5, 0, -len)
        ctx.quadraticCurveTo(-len * 0.28, -len * 0.5, 0, 0)
        ctx.fill()
        ctx.restore()
      }
    }
    const t = toTex(c, true, false)
    return t
  })
}

// ---------- bark ----------
export function barkTexture() {
  return memo('bark', () => {
    const W = 256
    const H = 512
    const [c, ctx] = canvas(W, H)
    const img = ctx.createImageData(W, H)
    const nz = new Noise(31)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const u = x / W
        const v = y / H
        const n = nz.fbm(u * 6, v * 3, 4, 6, 3)
        const streak = nz.n2(u * 24, v * 2, 24, 2)
        const moss = clamp(nz.fbm(u * 3 + 9, v * 2, 3, 3, 2) * 2 + 0.1)
        let rr = 120 + n * 60 + streak * 30
        let gg = 98 + n * 50 + streak * 25
        let bb = 80 + n * 40 + streak * 20
        rr = lerp(rr, 70, moss * 0.8)
        gg = lerp(gg, 110, moss * 0.8)
        bb = lerp(bb, 40, moss * 0.8)
        const i = (y * W + x) * 4
        img.data[i] = rr
        img.data[i + 1] = gg
        img.data[i + 2] = bb
        img.data[i + 3] = 255
      }
    ctx.putImageData(img, 0, 0)
    return toTex(c)
  })
}

// ---------- fabric (sofa upholstery) ----------
export function fabricTexture(key: string, base: string) {
  return memo('fabric-' + key, () => {
    const W = 128
    const [c, ctx] = canvas(W, W)
    const img = ctx.createImageData(W, W)
    const B = hexRgb(base)
    const nz = new Noise(13)
    for (let y = 0; y < W; y++)
      for (let x = 0; x < W; x++) {
        const weave = ((x + y) % 2 === 0 ? 1 : -1) * 5 + ((x >> 1) % 2 === 0 ? 3 : -3)
        const n = nz.n2(x / 8, y / 8, 16, 16) * 12
        const i = (y * W + x) * 4
        img.data[i] = clamp((B[0] + weave + n) / 255) * 255
        img.data[i + 1] = clamp((B[1] + weave + n) / 255) * 255
        img.data[i + 2] = clamp((B[2] + weave + n) / 255) * 255
        img.data[i + 3] = 255
      }
    ctx.putImageData(img, 0, 0)
    return toTex(c)
  })
}

/** Patterned cushion (geometric, as in the photos) */
export function pillowTexture(variant: number) {
  return memo('pillow' + variant, () => {
    const W = 256
    const [c, ctx] = canvas(W, W)
    ctx.fillStyle = '#e8e4dc'
    ctx.fillRect(0, 0, W, W)
    ctx.strokeStyle = '#3a3a3c'
    ctx.lineWidth = variant ? 7 : 5
    const s = W / 5
    for (let j = 0; j <= 5; j++)
      for (let i = 0; i <= 5; i++) {
        ctx.beginPath()
        if (variant === 0) {
          ctx.moveTo(i * s, j * s - s / 2)
          ctx.lineTo(i * s + s / 2, j * s)
          ctx.lineTo(i * s, j * s + s / 2)
          ctx.lineTo(i * s - s / 2, j * s)
          ctx.closePath()
        } else {
          ctx.arc(i * s, j * s, s / 2, 0, Math.PI * 2)
        }
        ctx.stroke()
      }
    return toTex(c, true, false)
  })
}

/** Sky / outdoor greenery seen through the windows */
export function windowView(night: boolean) {
  return memo('window-' + night, () => {
    const W = 1024
    const H = 512
    const [c, ctx] = canvas(W, H)
    const g = ctx.createLinearGradient(0, 0, 0, H)
    if (night) {
      g.addColorStop(0, '#0b1322')
      g.addColorStop(0.6, '#142032')
      g.addColorStop(1, '#0b0f14')
    } else {
      g.addColorStop(0, '#eef6ff')
      g.addColorStop(0.55, '#dfeee7')
      g.addColorStop(1, '#b9cdb5')
    }
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    const r = mulberry(night ? 9 : 7)
    // soft out-of-focus foliage blobs
    for (let i = 0; i < 140; i++) {
      const x = r() * W
      const y = H * (0.25 + r() * 0.8)
      const rad = 20 + r() * 70
      const gr = ctx.createRadialGradient(x, y, 0, x, y, rad)
      const col = night ? `rgba(20,40,30,${0.4 + r() * 0.3})` : `rgba(${60 + r() * 60},${110 + r() * 60},${50 + r() * 40},${0.35 + r() * 0.35})`
      gr.addColorStop(0, col)
      gr.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = gr
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
    if (night) {
      for (let i = 0; i < 30; i++) {
        const x = r() * W
        const y = H * (0.45 + r() * 0.4)
        const rad = 3 + r() * 14
        const gr = ctx.createRadialGradient(x, y, 0, x, y, rad)
        gr.addColorStop(0, 'rgba(255,220,160,0.9)')
        gr.addColorStop(1, 'rgba(255,200,120,0)')
        ctx.fillStyle = gr
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
      }
    }
    return toTex(c, true, true)
  })
}

/** "SIGNATURE" emblem plate for the logo wall (generic shell-fan mark). */
export function logoTexture() {
  return memo('logo', () => {
    const W = 512
    const H = 512
    const [c, ctx] = canvas(W, H)
    ctx.clearRect(0, 0, W, H)
    ctx.strokeStyle = '#d9b77a'
    ctx.fillStyle = '#d9b77a'
    ctx.lineWidth = 6
    const cx = W / 2
    const cy = 250
    // fan / shell mark
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (0.15 + (i / 8) * 0.7)
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx - Math.cos(a) * 120, cy - Math.sin(a) * 150)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.ellipse(cx, cy - 10, 125, 150, 0, Math.PI * 1.1, Math.PI * 1.9)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx - 30, cy)
    ctx.lineTo(cx, cy + 40)
    ctx.lineTo(cx + 30, cy)
    ctx.stroke()
    ctx.font = '600 22px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText('D I A L O G I', cx, 340)
    ctx.font = '500 56px Georgia, serif'
    ctx.fillText('SIGNATURE', cx, 400)
    return toTex(c, true, false)
  })
}
