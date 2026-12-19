// World units are metres. +X = east, +Z = south (towards the entrance), +Y = up.
//
// Plan (top = north):
//
//   ┌──────────── west room ───────────┬─ island ─┬──────────── east room ───────────┐
//   │garden│ tables     lounges   sofa│▌│ corridor │▐│sofa   lounges   long table│garden│
//   │      │                     column│ hidden doors │column                     │      │
//   ├──────┴──── glass doors ──────────┤  corridor  ├──────── glass doors ────────┴──────┤
//   │  window strip (long table)       │            │   window strip (long table)       │
//   └──────────────────────────────────┘  entrance  └───────────────────────────────────┘

export const ROOM = {
  westX: -8.9, // outer edge of the west room (behind the ledge = garden)
  eastX: 9.9,
  northZ: 0,
  glassZ0: 10.5, // line of glass doors between the rooms and the window strip
  glassZ1: 10.75,
  facadeZ: 14.5, // front facade with windows
  height: 3.5, // exposed (dark) ceiling
  slatHeight: 3.0, // wood-slat ceiling next to the island
  ledge: 0.42,
  gardenDepth: 2.2,
  corridorHalf: 0.9,
  /** half-width of the solid corridor walls / room boundary at the core */
  islandHalf: 1.55,
}

/** Openings in the glass-door line (x ranges) – the rest is wall. */
export const GLASS_OPENINGS: [number, number][] = [
  [-7.85, -3.25],
  [3.2, 8.6],
]

export const ISLAND = {
  /** back-to-back sofas span x = ±half, glass partition at x = 0 */
  half: 1.0,
  z0: 2.4,
  z1: 7.3,
  /** centre of the two sofa bays on each side */
  bays: [3.75, 6.05] as const,
  bayLength: 2.1,
  /** z of the wing screens (the south one is where the corridor ends) */
  wings: [2.52, 4.9, 7.2] as const,
}

/** Lattice hidden doors in the corridor walls. */
export const HIDDEN_DOOR = { z0: 8.1, z1: 10.1 }

/** Wood-clad columns flanking the end of the corridor, next to the hidden doors (photo 1). */
export const COLUMNS = [
  { x: -1.225, z: 7.7, w: 0.65, d: 0.7 },
  { x: 1.225, z: 7.7, w: 0.65, d: 0.7 },
]

export type FurnitureType =
  | 'table-granite'
  | 'table-granite-sq'
  | 'chair-rattan'
  | 'chair-rope'
  | 'lounge-chair'
  | 'sofa-table'
  | 'high-chair'
  | 'seat-marker'

export interface CatalogEntry {
  label: string
  /** footprint in local space: width (x) and depth (z) */
  w: number
  d: number
  /** collision: 'box' uses the footprint, 'circle' uses r, 'none' is walk-through */
  shape: 'box' | 'circle' | 'none'
  /** a place where one person sits (can carry a name label) */
  seat?: boolean
  r?: number
}

export const CATALOG: Record<FurnitureType, CatalogEntry> = {
  'table-granite': { label: 'Meja granit 140×80', w: 1.4, d: 0.8, shape: 'box' },
  'table-granite-sq': { label: 'Meja granit 80×80', w: 0.8, d: 0.8, shape: 'box' },
  'chair-rattan': { label: 'Kursi rotan', w: 0.58, d: 0.56, shape: 'circle', r: 0.28, seat: true },
  'chair-rope': { label: 'Kursi tali (armchair)', w: 0.6, d: 0.6, shape: 'circle', r: 0.29, seat: true },
  'lounge-chair': { label: 'Kursi lounge', w: 0.72, d: 0.78, shape: 'circle', r: 0.36, seat: true },
  'sofa-table': { label: 'Meja sofa', w: 1.3, d: 0.62, shape: 'box' },
  'high-chair': { label: 'Kursi bayi', w: 0.5, d: 0.55, shape: 'circle', r: 0.25, seat: true },
  'seat-marker': { label: 'Penanda duduk sofa', w: 0.5, d: 0.5, shape: 'none', r: 0.22, seat: true },
}

export interface Item {
  id: string
  type: FurnitureType
  x: number
  z: number
  /** rotation around Y in radians; 0 = chair faces +Z */
  rot: number
  /** who sits here (seats only) */
  label?: string
}

let counter = 0
export const uid = () => `f${Date.now().toString(36)}${(counter++).toString(36)}`

const PI = Math.PI

/** Tables lined up along Z (rot = PI/2) with chairs on both long sides + ends. */
function longTableZ(out: Item[], x: number, zs: number[], chair: FurnitureType) {
  for (const z of zs) {
    out.push({ id: uid(), type: 'table-granite', x, z, rot: PI / 2 })
    for (const dz of [-0.35, 0.35]) {
      out.push({ id: uid(), type: chair, x: x - 0.68, z: z + dz, rot: PI / 2 })
      out.push({ id: uid(), type: chair, x: x + 0.68, z: z + dz, rot: -PI / 2 })
    }
  }
  out.push({ id: uid(), type: chair, x, z: zs[0] - 1.05, rot: 0 })
  out.push({ id: uid(), type: chair, x, z: zs[zs.length - 1] + 1.05, rot: PI })
}

/** Tables lined up along X (rot = 0) with chairs on both long sides. */
function longTableX(out: Item[], z: number, xs: number[], chair: FurnitureType) {
  for (const x of xs) {
    out.push({ id: uid(), type: 'table-granite', x, z, rot: 0 })
    for (const dx of [-0.35, 0.35]) {
      out.push({ id: uid(), type: chair, x: x + dx, z: z - 0.66, rot: 0 })
      out.push({ id: uid(), type: chair, x: x + dx, z: z + 0.66, rot: PI })
    }
  }
}

/** Default arrangement: the event layout from the floor plan. */
export function defaultLayout(): Item[] {
  const items: Item[] = []

  // --- East room: 20-seat long table along the garden (photo 2, 11, 12)
  longTableZ(items, 7.75, [2.0, 3.4, 4.8, 6.2, 7.6], 'chair-rope')

  // --- West room: family block of 2 × 3 tables
  for (const x of [-7.1, -6.3]) {
    for (const z of [3.3, 4.7, 6.1]) items.push({ id: uid(), type: 'table-granite', x, z, rot: PI / 2 })
  }
  for (const z of [3.3, 4.7, 6.1]) {
    for (const dz of [-0.35, 0.35]) {
      items.push({ id: uid(), type: 'chair-rattan', x: -7.1 - 0.66, z: z + dz, rot: PI / 2 })
      items.push({ id: uid(), type: 'chair-rattan', x: -6.3 + 0.66, z: z + dz, rot: -PI / 2 })
    }
  }
  for (const x of [-7.1, -6.3]) {
    items.push({ id: uid(), type: 'chair-rattan', x, z: 2.25, rot: 0 })
    items.push({ id: uid(), type: 'chair-rattan', x, z: 7.15, rot: PI })
  }

  // --- Lounges in front of the sofas (both sides of the island)
  for (const s of [-1, 1]) {
    for (const bz of ISLAND.bays) {
      items.push({ id: uid(), type: 'sofa-table', x: s * 1.68, z: bz, rot: PI / 2 })
      for (const dz of [-0.42, 0.42]) {
        items.push({ id: uid(), type: 'lounge-chair', x: s * 2.68, z: bz + dz, rot: s < 0 ? PI / 2 : -PI / 2 })
      }
    }
  }

  // --- Window strip: long tables along the front windows (photo 5)
  longTableX(items, 12.75, [-7.0, -5.6, -4.2], 'chair-rattan')
  longTableX(items, 12.75, [4.0, 5.4, 6.8, 8.2], 'chair-rattan')

  items.push({ id: uid(), type: 'high-chair', x: 2.6, z: 8.6, rot: PI })

  // --- Sofa seats on the east side of the island (kids, per the plan)
  for (const bz of ISLAND.bays) for (const dz of [-0.64, 0, 0.64]) items.push({ id: uid(), type: 'seat-marker', x: 0.62, z: bz + dz, rot: PI / 2 })

  assignPlanNames(items)
  return items
}

/** Names from the seating plan (north → south). */
export const PLAN_NAMES = {
  longWest: ['Zulfan', 'Mas Nopal', 'Mas Hanif', 'Ibu', 'Ayah', 'Umar', 'Om Gatot', 'Tante Yani', 'Om Endro', 'Tante Erni'],
  longEast: ['Mba Vinny', 'Bude Sum', 'Pakde Wit', 'Pakde Hari', 'Bapak', 'Windy', 'Om Agus', 'Tante Ina', 'Mas Nanda', 'Mba Tya'],
  sofaEast: ['Rifat', 'Bryan', 'Kevin', 'Mba Nisa', 'Aska', 'Mba Thaya'],
  lounge: ['Alaya', 'Raga'],
}

function assignPlanNames(items: Item[]) {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.05
  const byZ = (a: Item, b: Item) => a.z - b.z
  const put = (list: Item[], names: string[]) => list.sort(byZ).forEach((it, i) => names[i] && (it.label = names[i]))
  put(items.filter((i) => i.type === 'chair-rope' && near(i.x, 7.07)), PLAN_NAMES.longWest)
  put(items.filter((i) => i.type === 'chair-rope' && near(i.x, 8.43)), PLAN_NAMES.longEast)
  put(items.filter((i) => i.type === 'seat-marker'), PLAN_NAMES.sofaEast)
  const lounges = items.filter((i) => i.type === 'lounge-chair' && i.x > 0).sort(byZ)
  if (lounges.length) {
    lounges[0].label = PLAN_NAMES.lounge[0]
    lounges[lounges.length - 1].label = PLAN_NAMES.lounge[1]
  }
}

/** Glass partition panels between the back-to-back sofas: 2 per bay (north → south). */
export const PARTITION_PANELS = ISLAND.bays.flatMap((bz) => [
  { z: bz - ISLAND.bayLength / 4, len: ISLAND.bayLength / 2 },
  { z: bz + ISLAND.bayLength / 4, len: ISLAND.bayLength / 2 },
])

export const HIDDEN_DOORS = [{ side: -1 }, { side: 1 }]
