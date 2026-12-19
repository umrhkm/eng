import { memo, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { CATALOG, ROOM, type Item } from '../layout'
import { furnitureModel } from '../models/furniture'
import { useStore } from '../store'
import { mats } from '../materials'
import { MergedModel } from './MergedModel'
import { NameTag } from './NameTag'
import { useHighlightNames } from '../useStep'
import { norm } from '../schedule'

const SNAP = 0.05
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

type Controls = { enabled: boolean } | null

const hotRing = new THREE.MeshBasicMaterial({ color: '#f2c45c', toneMapped: false })

function SelectionMarker({ item, hot = false }: { item: Item; hot?: boolean }) {
  const m = mats()
  const ring = hot ? hotRing : m.selectionRing
  const c = CATALOG[item.type]
  const geo = useMemo(() => {
    if (c.shape === 'circle') return new THREE.RingGeometry((c.r ?? 0.3) + 0.04, (c.r ?? 0.3) + 0.08, 40)
    const s = new THREE.Shape()
    const w = c.w / 2 + 0.08
    const d = c.d / 2 + 0.08
    s.moveTo(-w, -d)
    s.lineTo(w, -d)
    s.lineTo(w, d)
    s.lineTo(-w, d)
    s.closePath()
    const hole = new THREE.Path()
    const w2 = w - 0.04
    const d2 = d - 0.04
    hole.moveTo(-w2, -d2)
    hole.lineTo(-w2, d2)
    hole.lineTo(w2, d2)
    hole.lineTo(w2, -d2)
    hole.closePath()
    s.holes.push(hole)
    return new THREE.ShapeGeometry(s)
  }, [c])
  return (
    <group>
      <mesh geometry={geo} material={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, hot ? 0.008 : 0.012, 0]} />
      {/* facing arrow */}
      {!hot && <mesh material={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, (c.shape === 'circle' ? (c.r ?? 0.3) : c.d / 2) + 0.2]}>
        <circleGeometry args={[0.07, 3, Math.PI / 2]} />
      </mesh>}
    </group>
  )
}

// ---- drag handling (setting mode) ----
const drag: {
  active: boolean
  startX: number
  startZ: number
  origin: { id: string; x: number; z: number }[]
} = { active: false, startX: 0, startZ: 0, origin: [] }

/** true while the pointer-down that is being processed landed on a piece */
let pieceHit = false

const markerGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.015, 24)
const markerMat = new THREE.MeshBasicMaterial({ color: '#35e0a1', transparent: true, opacity: 0.5, depthWrite: false })

const FurniturePiece = memo(function FurniturePiece({
  item,
  selected,
  editable,
  hot,
  showLabel,
}: {
  item: Item
  selected: boolean
  editable: boolean
  hot: boolean
  showLabel: boolean
}) {
  const isMarker = item.type === 'seat-marker'
  const parts = isMarker ? null : furnitureModel(item.type)
  const controls = useThree((s) => s.controls) as unknown as Controls
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if (!editable || e.button !== 0) return
    e.stopPropagation()
    pieceHit = true
    const st = useStore.getState()
    const additive = e.shiftKey || e.ctrlKey || e.metaKey
    if (additive) {
      st.toggleSelect(item.id)
      if (!useStore.getState().selected.includes(item.id)) return // just deselected
    } else if (!st.selected.includes(item.id)) {
      st.select([item.id])
    }
    // drag every selected piece together
    const sel = new Set(useStore.getState().selected)
    const hit = new THREE.Vector3()
    e.ray.intersectPlane(floorPlane, hit)
    drag.active = true
    drag.startX = hit.x
    drag.startZ = hit.z
    drag.origin = useStore
      .getState()
      .items.filter((i) => sel.has(i.id))
      .map((i) => ({ id: i.id, x: i.x, z: i.z }))
    if (controls) controls.enabled = false
    document.body.style.cursor = 'grabbing'
  }
  return (
    <group
      position={[item.x, 0, item.z]}
      rotation={[0, item.rot, 0]}
      onPointerDown={onDown}
      onPointerOver={(e) => {
        if (!editable) return
        e.stopPropagation()
        if (!drag.active) document.body.style.cursor = 'grab'
      }}
      onPointerOut={() => {
        if (editable && !drag.active) document.body.style.cursor = ''
      }}
      userData={{ itemId: item.id }}
    >
      {parts ? (
        <MergedModel parts={parts} />
      ) : (
        // sofa seat marker: only visible while editing
        <mesh geometry={markerGeo} material={markerMat} position={[0, 0.47, 0]} visible={editable} />
      )}
      {selected && <SelectionMarker item={item} />}
      {hot && !selected && <SelectionMarker item={item} hot />}
      {item.label && (showLabel || hot) && <NameTag text={item.label} hot={hot} y={isMarker ? 1.05 : item.type === 'lounge-chair' ? 1.15 : 1.25} />}
    </group>
  )
})

/** Pointer handling on the canvas: group drag and Shift+drag box selection. */
function PointerController() {
  const { camera, gl, controls } = useThree()
  useEffect(() => {
    const ctl = controls as unknown as Controls
    const el = gl.domElement
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const hit = new THREE.Vector3()
    const box = document.createElement('div')
    box.className = 'marquee'
    document.body.appendChild(box)
    let marquee: { x0: number; y0: number; x1: number; y1: number; additive: boolean } | null = null

    const toFloor = (ev: PointerEvent) => {
      const rect = el.getBoundingClientRect()
      ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      return ray.ray.intersectPlane(floorPlane, hit)
    }

    // runs after R3F's own canvas listener (bubbling), so pieceHit is known
    const down = (ev: PointerEvent) => {
      const hitPiece = pieceHit
      pieceHit = false
      if (ev.button !== 0 || hitPiece || ev.target !== el) return
      if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
        marquee = { x0: ev.clientX, y0: ev.clientY, x1: ev.clientX, y1: ev.clientY, additive: ev.ctrlKey || ev.metaKey }
        if (ctl) ctl.enabled = false
      }
    }
    const move = (ev: PointerEvent) => {
      if (marquee) {
        marquee.x1 = ev.clientX
        marquee.y1 = ev.clientY
        const l = Math.min(marquee.x0, marquee.x1)
        const t = Math.min(marquee.y0, marquee.y1)
        Object.assign(box.style, {
          display: 'block',
          left: `${l}px`,
          top: `${t}px`,
          width: `${Math.abs(marquee.x1 - marquee.x0)}px`,
          height: `${Math.abs(marquee.y1 - marquee.y0)}px`,
        })
        return
      }
      if (!drag.active || !toFloor(ev)) return
      const st = useStore.getState()
      let dx = hit.x - drag.startX
      let dz = hit.z - drag.startZ
      if (st.snap) {
        dx = Math.round(dx / SNAP) * SNAP
        dz = Math.round(dz / SNAP) * SNAP
      }
      // keep the whole group inside the building
      const xs = drag.origin.map((o) => o.x)
      const zs = drag.origin.map((o) => o.z)
      dx = Math.max(ROOM.westX + 0.25 - Math.min(...xs), Math.min(ROOM.eastX - 0.25 - Math.max(...xs), dx))
      dz = Math.max(ROOM.northZ + 0.2 - Math.min(...zs), Math.min(ROOM.facadeZ - 0.2 - Math.max(...zs), dz))
      st.moveItems(drag.origin.map((o) => ({ id: o.id, x: +(o.x + dx).toFixed(3), z: +(o.z + dz).toFixed(3) })))
    }
    const up = () => {
      if (marquee) {
        const rect = el.getBoundingClientRect()
        const l = Math.min(marquee.x0, marquee.x1)
        const r = Math.max(marquee.x0, marquee.x1)
        const t = Math.min(marquee.y0, marquee.y1)
        const b = Math.max(marquee.y0, marquee.y1)
        if (r - l > 4 && b - t > 4) {
          const st = useStore.getState()
          const v = new THREE.Vector3()
          const inside = st.items
            .filter((it) => {
              v.set(it.x, 0.4, it.z).project(camera)
              if (v.z > 1) return false
              const sx = rect.left + ((v.x + 1) / 2) * rect.width
              const sy = rect.top + ((1 - v.y) / 2) * rect.height
              return sx >= l && sx <= r && sy >= t && sy <= b
            })
            .map((it) => it.id)
          st.select(marquee.additive ? Array.from(new Set([...st.selected, ...inside])) : inside)
        }
        marquee = null
        box.style.display = 'none'
        if (ctl) ctl.enabled = true
        return
      }
      if (!drag.active) return
      drag.active = false
      if (ctl) ctl.enabled = true
      document.body.style.cursor = ''
    }
    // Shift/Ctrl held: suspend orbiting so a drag on empty floor draws the box
    const key = (ev: KeyboardEvent) => {
      if (!ctl || drag.active || marquee) return
      ctl.enabled = !(ev.shiftKey || ev.ctrlKey || ev.metaKey)
    }
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
      box.remove()
      if (ctl) ctl.enabled = true
    }
  }, [camera, gl, controls])
  return null
}

/** Keyboard shortcuts for the selection. */
function EditorKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useStore.getState()
      if (st.mode !== 'setting') return
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if ((e.key === 'a' || e.key === 'A') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        st.selectAll()
        return
      }
      if (!st.selected.length) return
      const step = e.shiftKey ? Math.PI / 2 : Math.PI / 12
      if (e.key === 'q' || e.key === 'Q') st.rotateSelected(step)
      else if (e.key === 'e' || e.key === 'E') st.rotateSelected(-step)
      else if (e.key === 'r' || e.key === 'R') st.rotateSelected(Math.PI / 2)
      else if (e.key === 'Delete' || e.key === 'Backspace') st.removeSelected()
      else if ((e.key === 'd' || e.key === 'D') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        st.duplicateSelected()
      } else if (e.key === 'Escape') st.select([])
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const d = e.shiftKey ? 0.25 : 0.05
        const dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0
        const dz = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0
        st.nudgeSelected(dx, dz)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return null
}

export function Furniture() {
  const items = useStore((s) => s.items)
  const selected = useStore((s) => s.selected)
  const mode = useStore((s) => s.mode)
  const editable = mode === 'setting'
  const sel = useMemo(() => new Set(selected), [selected])
  const showLabels = useStore((s) => s.showLabels)
  const hotNames = useHighlightNames()
  return (
    <group>
      {items.map((it) => (
        <FurniturePiece
          key={it.id}
          item={it}
          selected={editable && sel.has(it.id)}
          editable={editable}
          hot={!!it.label && hotNames.has(norm(it.label))}
          showLabel={showLabels}
        />
      ))}
      {editable && <PointerController />}
      {editable && <EditorKeys />}
    </group>
  )
}
