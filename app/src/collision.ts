import { CATALOG, COLUMNS, GLASS_OPENINGS, HIDDEN_DOOR, ISLAND, ROOM, type Item } from './layout'

export interface AABB {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

const box = (minX: number, maxX: number, minZ: number, maxZ: number): AABB => ({ minX, maxX, minZ, maxZ })
const C = ROOM.corridorHalf
const I = ROOM.islandHalf

function glassLineWalls(): AABB[] {
  const out: AABB[] = []
  const rooms: [number, number][] = [
    [ROOM.westX, -I],
    [I, ROOM.eastX],
  ]
  for (const [a, b] of rooms) {
    let x = a
    for (const [o0, o1] of GLASS_OPENINGS) {
      if (o0 >= a && o1 <= b) {
        out.push(box(x, o0, ROOM.glassZ0, ROOM.glassZ1))
        x = o1
      }
    }
    out.push(box(x, b, ROOM.glassZ0, ROOM.glassZ1))
  }
  return out
}

/** Fixed architecture the visitor cannot walk through. */
export const STATIC_BOXES: AABB[] = [
  // garden ledges
  box(ROOM.westX, ROOM.westX + ROOM.ledge, ROOM.northZ, ROOM.glassZ0),
  box(ROOM.eastX - ROOM.ledge, ROOM.eastX, ROOM.northZ, ROOM.glassZ0),
  // back-to-back sofas + glass partition
  box(-ISLAND.half - 0.03, ISLAND.half + 0.03, ISLAND.z0 - 0.05, ISLAND.z1 + 0.05),
  // high table + stools where the corridor ends
  box(-0.6, 0.6, ISLAND.z1, ISLAND.z1 + 1.0),
  // columns
  ...COLUMNS.map((c) => box(c.x - c.w / 2, c.x + c.w / 2, c.z - c.d / 2, c.z + c.d / 2)),
  // corridor lattice walls either side of the hidden doors
  box(-C - 0.06, -C, ISLAND.z1, HIDDEN_DOOR.z0),
  box(C, C + 0.06, ISLAND.z1, HIDDEN_DOOR.z0),
  box(-C - 0.06, -C, HIDDEN_DOOR.z1, ROOM.glassZ0),
  box(C, C + 0.06, HIDDEN_DOOR.z1, ROOM.glassZ0),
  // solid corridor blocks towards the entrance
  box(-I - 0.05, -C, ROOM.glassZ0, ROOM.facadeZ + 0.7),
  box(C, I + 0.05, ROOM.glassZ0, ROOM.facadeZ + 0.7),
  // glass-door line between rooms and window strip
  ...glassLineWalls(),
  // front facade
  box(ROOM.westX, -C, ROOM.facadeZ, ROOM.facadeZ + 0.3),
  box(C, ROOM.eastX, ROOM.facadeZ, ROOM.facadeZ + 0.3),
  // logo panel on the east room's north wall
  box(4.4, 6.0, ROOM.northZ, ROOM.northZ + 0.4),
]

function doorBoxes(doors: number[]): AABB[] {
  const out: AABB[] = []
  doors.forEach((d, i) => {
    if (d > 0.5) return
    const s = i === 0 ? -1 : 1
    out.push(s < 0 ? box(-C - 0.06, -C, HIDDEN_DOOR.z0, HIDDEN_DOOR.z1) : box(C, C + 0.06, HIDDEN_DOOR.z0, HIDDEN_DOOR.z1))
  })
  return out
}

export const WALK_BOUNDS = {
  minX: ROOM.westX,
  maxX: ROOM.eastX,
  minZ: ROOM.northZ,
  maxZ: ROOM.facadeZ + 0.55,
}

function pushOutAABB(p: { x: number; z: number }, r: number, b: AABB) {
  const cx = Math.max(b.minX, Math.min(p.x, b.maxX))
  const cz = Math.max(b.minZ, Math.min(p.z, b.maxZ))
  const dx = p.x - cx
  const dz = p.z - cz
  const d2 = dx * dx + dz * dz
  if (d2 >= r * r) return
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2)
    p.x = cx + (dx / d) * r
    p.z = cz + (dz / d) * r
  } else {
    // centre is inside the box: push out along the smallest axis
    const l = p.x - b.minX
    const rr = b.maxX - p.x
    const t = p.z - b.minZ
    const bt = b.maxZ - p.z
    const m = Math.min(l, rr, t, bt)
    if (m === l) p.x = b.minX - r
    else if (m === rr) p.x = b.maxX + r
    else if (m === t) p.z = b.minZ - r
    else p.z = b.maxZ + r
  }
}

function pushOutItem(p: { x: number; z: number }, r: number, it: Item) {
  const c = CATALOG[it.type]
  if (c.shape === 'none') return
  if (c.shape === 'circle') {
    const rr = (c.r ?? 0.3) + r
    const dx = p.x - it.x
    const dz = p.z - it.z
    const d2 = dx * dx + dz * dz
    if (d2 < rr * rr && d2 > 1e-9) {
      const d = Math.sqrt(d2)
      p.x = it.x + (dx / d) * rr
      p.z = it.z + (dz / d) * rr
    }
    return
  }
  // oriented box -> local space
  const cos = Math.cos(it.rot)
  const sin = Math.sin(it.rot)
  const dx = p.x - it.x
  const dz = p.z - it.z
  const lp = { x: dx * cos - dz * sin, z: dx * sin + dz * cos }
  pushOutAABB(lp, r, { minX: -c.w / 2, maxX: c.w / 2, minZ: -c.d / 2, maxZ: c.d / 2 })
  p.x = it.x + lp.x * cos + lp.z * sin
  p.z = it.z - lp.x * sin + lp.z * cos
}

export function resolve(p: { x: number; z: number }, r: number, items: Item[], doors: number[] = []) {
  const dyn = doorBoxes(doors)
  for (let iter = 0; iter < 3; iter++) {
    for (const b of STATIC_BOXES) pushOutAABB(p, r, b)
    for (const b of dyn) pushOutAABB(p, r, b)
    for (const it of items) pushOutItem(p, r, it)
    p.x = Math.max(WALK_BOUNDS.minX + r, Math.min(WALK_BOUNDS.maxX - r, p.x))
    p.z = Math.max(WALK_BOUNDS.minZ + r, Math.min(WALK_BOUNDS.maxZ - r, p.z))
  }
}
