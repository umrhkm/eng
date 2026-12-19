import * as THREE from 'three'
import { Builder } from './builder'
import type { FurnitureType } from '../layout'

// Procedural furniture, modelled after the reference photos.
// Every model faces +Z (the side a person sits on / the front) at rot = 0.

const PI = Math.PI

function graniteTable(w: number, d: number) {
  const b = new Builder()
  const H = 0.75
  const top = 0.045
  // wooden top
  b.box(w, top, d, 'walnut', [0, H - top, 0], undefined, 0.008)
  // triangular granite inlay (sits flush, 1 mm above)
  const inset = 0.035
  const sh = new THREE.Shape()
  const x0 = -w / 2 + inset
  const x1 = w / 2 - inset
  const z0 = -d / 2 + inset
  const z1 = d / 2 - inset
  if (w > d * 1.3) {
    sh.moveTo(x0, z0)
    sh.lineTo(x0, z1)
    sh.lineTo(x0 + (x1 - x0) * 0.82, z0)
  } else {
    sh.moveTo(x0, z0)
    sh.lineTo(x0, z1)
    sh.lineTo(x1, z0)
  }
  sh.closePath()
  const tri = new THREE.ShapeGeometry(sh)
  // remap UVs to granite scale (~0.9 m per tile)
  const uv = tri.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.9, uv.getY(i) / 0.9)
  b.add(tri, 'granite', [0, H + 0.0012, 0], [-PI / 2, 0, 0])
  // apron
  b.box(w - 0.16, 0.07, 0.03, 'walnut', [0, H - top - 0.07, d / 2 - 0.08])
  b.box(w - 0.16, 0.07, 0.03, 'walnut', [0, H - top - 0.07, -d / 2 + 0.08])
  // trapezoid trestle legs at both ends (wide foot, narrow head)
  const lx = w / 2 - 0.12
  for (const sx of [-1, 1]) {
    const x = sx * lx
    const footZ = d / 2 - 0.07
    const headZ = d / 2 - 0.2
    for (const sz of [-1, 1]) {
      b.stick([x, 0.02, sz * footZ], [x, H - top, sz * headZ], 0.045, 0.045, 'walnut', [1, 0, 0])
    }
    // foot rail and head rail
    b.box(0.045, 0.045, footZ * 2 + 0.04, 'walnut', [x, 0, 0], undefined, 0.006)
    b.box(0.05, 0.05, headZ * 2 + 0.06, 'walnut', [x, H - top - 0.05, 0], undefined, 0.006)
  }
  return b
}

function rattanChair() {
  const b = new Builder()
  const R = 0.27
  const L = 4.25 // arc length (rad) of the back
  const t0 = PI - L / 2
  const seatY = 0.45
  const railY = 0.74
  // cane back band
  const back = new THREE.CylinderGeometry(R, R, railY - seatY - 0.02, 40, 1, true, t0, L)
  b.add(back, 'cane', [0, (railY + seatY) / 2, 0])
  // bentwood top rail & lower rail
  b.arc(R, railY, t0, L, 0.019, 'darkFrame')
  b.arc(R, seatY + 0.005, t0, L, 0.014, 'darkFrame')
  // back stiles
  for (const t of [PI - 0.9, PI + 0.9, PI]) {
    b.rod([R * Math.sin(t), seatY, R * Math.cos(t)], [R * Math.sin(t), railY, R * Math.cos(t)], 0.013, 'darkFrame')
  }
  // seat: cane disc in a wooden ring
  const seat = new THREE.CylinderGeometry(R - 0.01, R - 0.01, 0.035, 32)
  b.add(seat, 'caneSeat', [0, seatY - 0.01, 0.0])
  b.arc(R - 0.005, seatY + 0.005, 0, 2 * PI, 0.016, 'darkFrame', 40)
  // front legs rise into the armrests
  const ax = R * Math.sin(t0)
  const az = R * Math.cos(t0)
  for (const s of [-1, 1]) {
    b.tube(
      [
        [s * 0.215, 0, 0.21],
        [s * 0.225, seatY, 0.19],
        [s * ax * 1.0, railY - 0.04, az + 0.02],
        [s * ax, railY, az],
      ],
      0.017,
      'darkFrame',
      16,
    )
    b.rod([s * 0.2, 0, -0.22], [s * 0.19, seatY, -0.19], 0.017, 'darkFrame')
  }
  // stretcher ring
  b.arc(0.23, 0.16, 0, 2 * PI, 0.009, 'darkFrame', 40)
  return b
}

function ropeArmchair() {
  const b = new Builder()
  const W = 0.58
  const D = 0.56
  const seatY = 0.44
  const hx = W / 2 - 0.025
  // front legs + arm posts
  for (const s of [-1, 1]) {
    b.stick([s * hx, 0, D / 2 - 0.04], [s * hx, 0.62, D / 2 - 0.06], 0.042, 0.042, 'teak')
    // back leg rising into stile (reclined)
    b.stick([s * hx, 0, -D / 2 + 0.04], [s * hx, seatY, -D / 2 + 0.03], 0.042, 0.042, 'teak')
    b.stick([s * (hx - 0.02), seatY, -D / 2 + 0.03], [s * (hx - 0.03), 0.98, -D / 2 - 0.07], 0.04, 0.035, 'teak')
    // armrest: flat plank, slightly wider at the front
    b.box(0.07, 0.03, D + 0.02, 'teak', [s * (hx + 0.005), 0.62, 0.0], [0.03, 0, 0], 0.01)
    // side seat rail
    b.box(0.03, 0.06, D - 0.06, 'teak', [s * hx, seatY - 0.08, 0])
  }
  // front & back seat rails
  b.box(W - 0.06, 0.06, 0.03, 'teak', [0, seatY - 0.08, D / 2 - 0.04])
  b.box(W - 0.06, 0.06, 0.03, 'teak', [0, seatY - 0.08, -D / 2 + 0.04])
  // low stretchers
  b.box(W - 0.06, 0.025, 0.025, 'teak', [0, 0.14, 0])
  // woven rope back panel (tilted)
  const panel = new THREE.PlaneGeometry(W - 0.12, 0.44)
  b.add(panel, 'rope', [0, 0.73, -D / 2 - 0.02], [-0.2, 0, 0])
  b.box(W - 0.06, 0.05, 0.05, 'teak', [0, 0.94, -D / 2 - 0.07], [-0.2, 0, 0], 0.015)
  b.box(W - 0.1, 0.035, 0.035, 'teak', [0, 0.5, -D / 2 + 0.01], [-0.2, 0, 0])
  // seat cushion
  b.box(W - 0.08, 0.075, D - 0.08, 'cushionGrey', [0, seatY - 0.04, 0.01], undefined, 0.03)
  return b
}

function loungeChair() {
  const b = new Builder()
  const W = 0.72
  const seatY = 0.36
  const hx = W / 2 - 0.03
  for (const s of [-1, 1]) {
    // front leg rising to the arm
    b.stick([s * hx, 0, 0.32], [s * hx, 0.58, 0.3], 0.045, 0.045, 'walnut')
    // back leg, raked backwards
    b.stick([s * hx, 0, -0.3], [s * hx, 0.78, -0.42], 0.045, 0.045, 'walnut')
    // armrest
    b.box(0.06, 0.035, 0.78, 'walnut', [s * hx, 0.58, -0.04], undefined, 0.01)
    // lower side rail
    b.box(0.035, 0.04, 0.62, 'walnut', [s * hx, 0.12, 0])
    // rope cords between arm and side rail
    for (let k = 0; k < 7; k++) {
      const z = 0.24 - k * 0.075
      b.rod([s * hx, 0.16, z], [s * hx, 0.57, z - 0.04], 0.006, 'ropeCord', 5)
    }
  }
  b.box(W - 0.06, 0.05, 0.04, 'walnut', [0, seatY - 0.12, 0.3])
  b.box(W - 0.06, 0.05, 0.04, 'walnut', [0, seatY - 0.12, -0.3])
  // cord sling under the seat
  for (let k = 0; k < 6; k++) {
    const x = -0.25 + k * 0.1
    b.rod([x, seatY - 0.1, 0.3], [x, seatY - 0.12, -0.3], 0.006, 'ropeCord', 5)
  }
  // cushions
  b.box(W - 0.1, 0.13, 0.62, 'cushionLight', [0, seatY - 0.08, 0.02], undefined, 0.05)
  b.box(W - 0.12, 0.46, 0.15, 'cushionLight', [0, seatY + 0.02, -0.31], [-0.28, 0, 0], 0.06)
  return b
}

function sofaTable() {
  const b = new Builder()
  const w = 1.3
  const d = 0.62
  const H = 0.62
  b.box(w, 0.04, d, 'teak', [0, H - 0.04, 0], undefined, 0.012)
  // splayed X legs at each end
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - 0.16)
    b.stick([x + sx * 0.1, 0, d / 2 - 0.06], [x - sx * 0.06, H - 0.04, -d / 2 + 0.1], 0.04, 0.04, 'teak')
    b.stick([x + sx * 0.1, 0, -d / 2 + 0.06], [x - sx * 0.06, H - 0.04, d / 2 - 0.1], 0.04, 0.04, 'teak')
  }
  // rattan shelf
  b.box(w - 0.4, 0.02, d - 0.12, 'caneSeat', [0, 0.2, 0])
  b.box(w - 0.38, 0.03, 0.03, 'teak', [0, 0.195, d / 2 - 0.06])
  b.box(w - 0.38, 0.03, 0.03, 'teak', [0, 0.195, -d / 2 + 0.06])
  return b
}

function highChair() {
  const b = new Builder()
  b.box(0.36, 0.05, 0.34, 'whitePlastic', [0, 0.7, 0], undefined, 0.03)
  b.box(0.36, 0.3, 0.04, 'whitePlastic', [0, 0.72, -0.16], undefined, 0.02)
  for (const s of [-1, 1]) b.box(0.04, 0.18, 0.3, 'whitePlastic', [s * 0.17, 0.72, 0], undefined, 0.015)
  b.box(0.42, 0.03, 0.18, 'whitePlastic', [0, 0.92, 0.2], undefined, 0.012)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) b.rod([sx * 0.25, 0, sz * 0.27], [sx * 0.14, 0.7, sz * 0.12], 0.013, 'steel', 8)
  return b
}

const cache = new Map<FurnitureType, ReturnType<Builder['build']>>()

export function furnitureModel(type: FurnitureType) {
  let m = cache.get(type)
  if (!m) {
    const b =
      type === 'table-granite'
        ? graniteTable(1.4, 0.8)
        : type === 'table-granite-sq'
          ? graniteTable(0.8, 0.8)
          : type === 'chair-rattan'
            ? rattanChair()
            : type === 'chair-rope'
              ? ropeArmchair()
              : type === 'lounge-chair'
                ? loungeChair()
                : type === 'sofa-table'
                  ? sofaTable()
                  : highChair()
    m = b.build()
    cache.set(type, m)
  }
  return m
}

// ---------------- fixed pieces ----------------

/** Grey 3-seat sofa with wooden end frames; faces +Z, length along X. */
export function sofaModel(length: number) {
  const b = new Builder()
  const D = 0.9
  const seatY = 0.44
  const armW = 0.07
  // plinth & base
  b.box(length - 0.04, 0.08, D - 0.1, 'darkFrame', [0, 0, 0.0])
  b.box(length - armW * 2, 0.26, D - 0.06, 'sofa', [0, 0.08, 0.02], undefined, 0.03)
  // seat cushions
  const n = 3
  const cw = (length - armW * 2) / n
  for (let i = 0; i < n; i++) {
    const x = -length / 2 + armW + cw * (i + 0.5)
    b.box(cw - 0.012, 0.12, D - 0.22, 'sofa', [x, 0.33, 0.08], undefined, 0.045)
    b.box(cw - 0.02, 0.42, 0.18, 'sofa', [x, seatY, -D / 2 + 0.16], [-0.12, 0, 0], 0.06)
  }
  // back frame
  b.box(length - armW * 2, 0.4, 0.1, 'sofa', [0, 0.34, -D / 2 + 0.05], undefined, 0.02)
  // wooden side frames (arms)
  for (const s of [-1, 1]) {
    const x = s * (length / 2 - armW / 2)
    b.box(armW, 0.04, D, 'teak', [x, 0.6, 0], undefined, 0.01)
    b.box(armW, 0.6, 0.05, 'teak', [x, 0, D / 2 - 0.05])
    b.box(armW, 0.6, 0.05, 'teak', [x, 0, -D / 2 + 0.05])
    b.box(armW - 0.02, 0.5, D - 0.12, 'sofa', [x, 0.08, 0])
  }
  // two patterned throw pillows
  b.box(0.42, 0.42, 0.13, 'pillow0', [-length / 2 + 0.38, seatY + 0.02, -D / 2 + 0.33], [-0.2, 0.15, 0.05], 0.05)
  b.box(0.42, 0.42, 0.13, 'pillow1', [length / 2 - 0.38, seatY + 0.02, -D / 2 + 0.33], [-0.2, -0.15, -0.05], 0.05)
  return b.build()
}
