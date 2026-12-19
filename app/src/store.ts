import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { defaultLayout, HIDDEN_DOORS, PARTITION_PANELS, uid, type FurnitureType, type Item } from './layout'

export type Mode = 'walk' | 'orbit' | 'setting'
export type TimeOfDay = 'day' | 'night'
export type Quality = 'high' | 'low'
/** admin = can configure; viewer = look & walk only (follows the admin live) */
export type Role = 'admin' | 'viewer'
export type SyncStatus = 'local' | 'connecting' | 'live' | 'offline' | 'readonly'

interface State {
  mode: Mode
  timeOfDay: TimeOfDay
  quality: Quality
  items: Item[]
  /** 0 = closed, 1 = open, per partition panel */
  partitions: number[]
  /** 0 = closed, 1 = open, per hidden lattice door (west, east) */
  doors: number[]
  /** ids of the selected pieces (setting mode) */
  selected: string[]
  snap: boolean
  topView: boolean
  locked: boolean // pointer lock active (walk mode)
  role: Role
  sync: SyncStatus
  /** admin key, known only to an admin session (for sharing the admin link) */
  adminKey: string
  /** rundown step chosen by the admin (shared with viewers); -1 = none */
  activeStep: number
  /** step a viewer is browsing on their own; null = follow the admin */
  viewStep: number | null
  showLabels: boolean
  setLabel: (id: string, label: string) => void
  setActiveStep: (i: number) => void
  setViewStep: (i: number | null) => void
  setShowLabels: (v: boolean) => void
  setMode: (m: Mode) => void
  setTimeOfDay: (t: TimeOfDay) => void
  setQuality: (q: Quality) => void
  setLocked: (l: boolean) => void
  /** replace the selection */
  select: (ids: string[]) => void
  /** add/remove one piece from the selection */
  toggleSelect: (id: string) => void
  selectAll: () => void
  /** batch position update (used while dragging) */
  moveItems: (moves: { id: string; x: number; z: number }[]) => void
  /** move the selection by an offset */
  nudgeSelected: (dx: number, dz: number) => void
  /** rotate each selected piece; with several pieces they turn around their common centre */
  rotateSelected: (delta: number) => void
  addItem: (type: FurnitureType, x: number, z: number) => void
  duplicateSelected: () => void
  removeSelected: () => void
  togglePartition: (i: number) => void
  setAllPartitions: (open: boolean) => void
  toggleDoor: (i: number) => void
  setSnap: (s: boolean) => void
  setTopView: (t: boolean) => void
  resetLayout: () => void
  importLayout: (items: Item[], partitions?: number[], doors?: number[]) => void
}

const r3 = (v: number) => Math.round(v * 1000) / 1000

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      mode: 'orbit',
      timeOfDay: 'day',
      quality: 'high',
      items: defaultLayout(),
      partitions: PARTITION_PANELS.map(() => 0),
      doors: HIDDEN_DOORS.map(() => 0),
      selected: [],
      snap: true,
      topView: false,
      locked: false,
      role: 'admin',
      sync: 'local',
      adminKey: '',
      activeStep: -1,
      viewStep: null,
      showLabels: true,
      setLabel: (id, label) =>
        set({ items: get().items.map((it) => (it.id === id ? { ...it, label: label.trim() ? label : undefined } : it)) }),
      setActiveStep: (activeStep) => set({ activeStep }),
      setViewStep: (viewStep) => set({ viewStep }),
      setShowLabels: (showLabels) => set({ showLabels }),
      setMode: (mode) => {
        if (mode === 'setting' && get().role !== 'admin') return
        set({ mode, selected: [], topView: mode === 'setting' ? get().topView : false })
      },
      setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
      setQuality: (quality) => set({ quality }),
      setLocked: (locked) => set({ locked }),
      select: (selected) => set({ selected }),
      toggleSelect: (id) => {
        const sel = get().selected
        set({ selected: sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id] })
      },
      selectAll: () => set({ selected: get().items.map((i) => i.id) }),
      moveItems: (moves) => {
        const m = new Map(moves.map((v) => [v.id, v]))
        set({ items: get().items.map((it) => (m.has(it.id) ? { ...it, x: m.get(it.id)!.x, z: m.get(it.id)!.z } : it)) })
      },
      nudgeSelected: (dx, dz) => {
        const sel = new Set(get().selected)
        set({ items: get().items.map((it) => (sel.has(it.id) ? { ...it, x: r3(it.x + dx), z: r3(it.z + dz) } : it)) })
      },
      rotateSelected: (delta) => {
        const sel = new Set(get().selected)
        const chosen = get().items.filter((i) => sel.has(i.id))
        if (!chosen.length) return
        const cx = chosen.reduce((a, i) => a + i.x, 0) / chosen.length
        const cz = chosen.reduce((a, i) => a + i.z, 0) / chosen.length
        const c = Math.cos(delta)
        const s = Math.sin(delta)
        set({
          items: get().items.map((it) => {
            if (!sel.has(it.id)) return it
            if (chosen.length === 1) return { ...it, rot: normAngle(it.rot + delta) }
            // same rotation convention as Object3D.rotation.y
            const dx = it.x - cx
            const dz = it.z - cz
            return { ...it, x: r3(cx + dx * c + dz * s), z: r3(cz - dx * s + dz * c), rot: normAngle(it.rot + delta) }
          }),
        })
      },
      addItem: (type, x, z) => {
        const it: Item = { id: uid(), type, x, z, rot: 0 }
        set({ items: [...get().items, it], selected: [it.id] })
      },
      duplicateSelected: () => {
        const sel = new Set(get().selected)
        const copies = get()
          .items.filter((i) => sel.has(i.id))
          .map((i) => ({ ...i, id: uid(), x: r3(i.x + 0.5), z: r3(i.z + 0.5) }))
        if (!copies.length) return
        set({ items: [...get().items, ...copies], selected: copies.map((c) => c.id) })
      },
      removeSelected: () => {
        const sel = new Set(get().selected)
        set({ items: get().items.filter((i) => !sel.has(i.id)), selected: [] })
      },
      togglePartition: (i) =>
        set({ partitions: get().partitions.map((p, j) => (j === i ? (p > 0.5 ? 0 : 1) : p)) }),
      setAllPartitions: (open) => set({ partitions: get().partitions.map(() => (open ? 1 : 0)) }),
      toggleDoor: (i) => set({ doors: get().doors.map((d, j) => (j === i ? (d > 0.5 ? 0 : 1) : d)) }),
      setSnap: (snap) => set({ snap }),
      setTopView: (topView) => set({ topView }),
      resetLayout: () =>
        set({
          items: defaultLayout(),
          partitions: PARTITION_PANELS.map(() => 0),
          doors: HIDDEN_DOORS.map(() => 0),
          selected: [],
        }),
      importLayout: (items, partitions, doors) =>
        set({
          items,
          partitions: partitions && partitions.length === PARTITION_PANELS.length ? partitions : get().partitions,
          doors: doors && doors.length === HIDDEN_DOORS.length ? doors : get().doors,
          selected: [],
        }),
    }),
    {
      name: 'dialogi-twin-v5',
      partialize: (s) => ({
        items: s.items,
        partitions: s.partitions,
        doors: s.doors,
        timeOfDay: s.timeOfDay,
        quality: s.quality,
        snap: s.snap,
        activeStep: s.activeStep,
        showLabels: s.showLabels,
      }),
    },
  ),
)

function normAngle(a: number) {
  const t = Math.PI * 2
  return ((a % t) + t) % t
}
