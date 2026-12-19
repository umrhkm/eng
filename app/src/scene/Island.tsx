import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { mats } from '../materials'
import { COLUMNS, HIDDEN_DOOR, HIDDEN_DOORS, ISLAND, PARTITION_PANELS, ROOM } from '../layout'
import { Builder } from '../models/builder'
import { sofaModel } from '../models/furniture'
import { useStore } from '../store'
import { MergedModel } from './MergedModel'
import { worldPlane } from './Room'

// The central core: back-to-back grey sofas divided by a frosted glass
// partition (whose panels pivot open), and south of it the entrance corridor
// that ends at a high table, with lattice "hidden doors" in its walls.

const C = ROOM.corridorHalf
const H = ISLAND.half
const GLASS_Y0 = 1.08
const GLASS_Y1 = 2.72

/** One pivoting frosted-glass panel between the two sofa rows. */
function PartitionPanel({ index, z, len }: { index: number; z: number; len: number }) {
  const m = mats()
  const ref = useRef<THREE.Group>(null)
  const open = useStore((s) => s.partitions[index] ?? 0)
  const mode = useStore((s) => s.mode)
  const quality = useStore((s) => s.quality)
  const toggle = useStore((s) => s.togglePartition)

  const frame = useMemo(() => {
    const b = new Builder()
    const w = len - 0.04
    const h = GLASS_Y1 - GLASS_Y0
    b.box(0.05, h, 0.05, 'frame', [0, 0, -w / 2 + 0.025])
    b.box(0.05, h, 0.05, 'frame', [0, 0, w / 2 - 0.025])
    b.box(0.05, 0.05, w, 'frame', [0, 0, 0])
    b.box(0.05, 0.05, w, 'frame', [0, h - 0.05, 0])
    return b.build()
  }, [len])

  useFrame((_, dt) => {
    if (!ref.current) return
    const target = open * (Math.PI / 2) * 0.96
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, target, 5, dt)
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (mode !== 'setting') return
    e.stopPropagation()
    toggle(index)
  }

  return (
    <group ref={ref} position={[0, GLASS_Y0, z]}>
      <group userData={{ partition: index }} onClick={onClick}>
        <MergedModel parts={frame} receiveShadow={false} />
        <mesh
          material={quality === 'high' ? m.frosted : m.frostedLow}
          position={[0, (GLASS_Y1 - GLASS_Y0) / 2, 0]}
          rotation={[0, Math.PI / 2, 0]}
          renderOrder={2}
        >
          <planeGeometry args={[len - 0.12, GLASS_Y1 - GLASS_Y0 - 0.1]} />
        </mesh>
      </group>
    </group>
  )
}

/** Frosted wing screen with lattice bottom, spanning x0..x1 at z. */
function WingScreen({ z, x0, x1 }: { z: number; x0: number; x1: number }) {
  const m = mats()
  const quality = useStore((s) => s.quality)
  const W = x1 - x0
  const parts = useMemo(() => {
    const b = new Builder()
    for (const x of [-W / 2, W / 2]) b.box(0.07, 2.72, 0.07, 'frame', [x, 0, 0])
    if (W > 2) b.box(0.07, 2.72, 0.07, 'frame', [0, 0, 0])
    b.box(W, 0.07, 0.07, 'frame', [0, 2.68, 0])
    b.box(W, 0.06, 0.07, 'frame', [0, 0.95, 0])
    b.box(W, 0.05, 0.07, 'frame', [0, 0.05, 0])
    return b.build()
  }, [W])
  const lat = useMemo(() => worldPlane(W - 0.05, 0.88), [W])
  return (
    <group position={[(x0 + x1) / 2, 0, z]}>
      <MergedModel parts={parts} />
      <mesh geometry={lat} material={m.lattice} position={[0, 0.52, 0]} castShadow />
      <mesh material={quality === 'high' ? m.frosted : m.frostedLow} position={[0, 1.83, 0]} renderOrder={2}>
        <planeGeometry args={[W - 0.06, 1.66]} />
      </mesh>
    </group>
  )
}

/** Lattice hidden door: two leaves that swing out into the room. */
function HiddenDoor({ index, side }: { index: number; side: number }) {
  const m = mats()
  const open = useStore((s) => s.doors[index] ?? 0)
  const mode = useStore((s) => s.mode)
  const toggle = useStore((s) => s.toggleDoor)
  const a = useRef<THREE.Group>(null)
  const b = useRef<THREE.Group>(null)
  const len = (HIDDEN_DOOR.z1 - HIDDEN_DOOR.z0) / 2
  const H = 2.7
  const lat = useMemo(() => worldPlane(len - 0.08, H - 0.1), [len])
  const frame = useMemo(() => {
    const bb = new Builder()
    bb.box(0.05, H, 0.05, 'frame', [0, 0, 0.025])
    bb.box(0.05, H, 0.05, 'frame', [0, 0, len - 0.025])
    bb.box(0.05, 0.05, len, 'frame', [0, 0, len / 2])
    bb.box(0.05, 0.05, len, 'frame', [0, H - 0.05, len / 2])
    return bb.build()
  }, [len])
  useFrame((_, dt) => {
    const t = open * (Math.PI / 2) * 0.95
    if (a.current) a.current.rotation.y = THREE.MathUtils.damp(a.current.rotation.y, side * t, 4, dt)
    if (b.current) b.current.rotation.y = THREE.MathUtils.damp(b.current.rotation.y, Math.PI - side * t, 4, dt)
  })
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (mode !== 'setting') return
    e.stopPropagation()
    toggle(index)
  }
  const leaf = (
    <group userData={{ door: index }} onClick={onClick}>
      <MergedModel parts={frame} />
      <mesh geometry={lat} material={m.lattice} position={[0, H / 2, len / 2]} rotation={[0, Math.PI / 2, 0]} castShadow />
    </group>
  )
  return (
    <group>
      {/* hinged at z0, leaf runs +z */}
      <group ref={a} position={[side * (C - 0.01), 0, HIDDEN_DOOR.z0]}>
        {leaf}
      </group>
      {/* hinged at z1, leaf runs -z (rotated 180°) */}
      <group ref={b} position={[side * (C - 0.01), 0, HIDDEN_DOOR.z1]} rotation={[0, Math.PI, 0]}>
        {leaf}
      </group>
    </group>
  )
}

export function Island() {
  const m = mats()
  const sofa = useMemo(() => sofaModel(ISLAND.bayLength - 0.04), [])
  const fixed = useMemo(() => {
    const b = new Builder()
    const len = ISLAND.z1 - ISLAND.z0
    const zc = (ISLAND.z0 + ISLAND.z1) / 2
    // spine behind the sofa backs
    b.box(0.12, 0.82, len, 'darkFrame', [0, 0, zc])
    // lattice band rails, top beam and filler up to the slat ceiling
    b.box(0.08, 0.05, len, 'frame', [0, 0.8, zc])
    b.box(0.08, 0.05, len, 'frame', [0, GLASS_Y0 - 0.05, zc])
    b.box(0.1, 0.1, len, 'frame', [0, GLASS_Y1, zc])
    b.box(0.06, ROOM.height - GLASS_Y1 - 0.1, len, 'frame', [0, GLASS_Y1 + 0.1, zc])
    // posts between panels
    const posts = new Set<number>([ISLAND.z0, ISLAND.z1])
    for (const p of PARTITION_PANELS) {
      posts.add(+(p.z - p.len / 2).toFixed(3))
      posts.add(+(p.z + p.len / 2).toFixed(3))
    }
    for (const z of posts) b.box(0.08, GLASS_Y1 - 0.8, 0.08, 'frame', [0, 0.8, z])
    // columns at the south end of the sofa rows
    for (const c of COLUMNS) b.box(c.w, ROOM.slatHeight, c.d, 'panel', [c.x, 0, c.z])
    // high table + stools at the end of the corridor (photo 15)
    const tz = ISLAND.z1 + 0.4
    b.box(1.1, 0.05, 0.55, 'walnut', [0, 1.02, tz], undefined, 0.01)
    for (const sx of [-1, 1]) b.box(0.06, 1.02, 0.45, 'walnut', [sx * 0.48, 0, tz])
    for (const sx of [-0.35, 0, 0.35]) {
      const sz = tz + 0.55
      b.add(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 20), 'walnut', [sx, 0.72, sz])
      for (const [dx, dz] of [
        [-0.1, -0.1],
        [0.1, -0.1],
        [-0.1, 0.1],
        [0.1, 0.1],
      ])
        b.rod([sx + dx * 1.3, 0, sz + dz * 1.3], [sx + dx, 0.7, sz + dz], 0.018, 'walnut', 6)
    }
    // sculpture sphere on the table
    b.add(new THREE.IcosahedronGeometry(0.36, 1), 'steel', [0, 1.43, tz])
    return b.build()
  }, [])
  const lat = useMemo(() => worldPlane(ISLAND.z1 - ISLAND.z0, GLASS_Y0 - 0.83), [])
  // fixed lattice on the corridor walls (outside the hidden doors)
  // [z0, z1, inset]: south part sits on the concrete blocks, so it goes inside the corridor
  const corridorLattice: [number, number, number][] = [
    [ISLAND.z1 + 0.05, HIDDEN_DOOR.z0, 0.035],
    [HIDDEN_DOOR.z1, ROOM.facadeZ + 0.3, 0.035],
  ]

  return (
    <group>
      <MergedModel parts={fixed} />
      <mesh geometry={lat} material={m.lattice} position={[0, (GLASS_Y0 + 0.83) / 2 - 0.02, (ISLAND.z0 + ISLAND.z1) / 2]} rotation={[0, Math.PI / 2, 0]} castShadow />
      {ISLAND.bays.map((bz) =>
        [-1, 1].map((s) => (
          <group key={`${bz}${s}`} position={[s * (H - 0.47), 0, bz]} rotation={[0, (s * Math.PI) / 2, 0]}>
            <MergedModel parts={sofa} />
          </group>
        )),
      )}
      {PARTITION_PANELS.map((p, i) => (
        <PartitionPanel key={i} index={i} z={p.z} len={p.len} />
      ))}
      {/* wing screens across both sofa rows at the ends and between the bays */}
      {ISLAND.wings.map((z) => (
        <WingScreen key={z} z={z} x0={-H} x1={H} />
      ))}
      {HIDDEN_DOORS.map((d, i) => (
        <HiddenDoor key={i} index={i} side={d.side} />
      ))}
      {[-1, 1].map((s) =>
        corridorLattice.map(([z0, z1, inset]) => {
          const g = worldPlane(z1 - z0, 2.7)
          return (
            <group key={`${s}${z0}`}>
              <mesh geometry={g} material={m.lattice} position={[s * (C - inset), 1.35, (z0 + z1) / 2]} rotation={[0, Math.PI / 2, 0]} />
              <mesh material={m.walnut} position={[s * (C - inset + 0.025), 1.35, (z0 + z1) / 2]}>
                <boxGeometry args={[0.02, 2.7, z1 - z0]} />
              </mesh>
            </group>
          )
        }),
      )}
    </group>
  )
}
