import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mats } from '../materials'
import { GLASS_OPENINGS, ROOM } from '../layout'
import { Builder } from '../models/builder'
import { useStore } from '../store'
import { MergedModel } from './MergedModel'

const GW = ROOM.gardenDepth
const WX = ROOM.westX
const EX = ROOM.eastX
const C = ROOM.corridorHalf
const I = ROOM.islandHalf
const FZ = ROOM.facadeZ
const SLAT_OUT = 5.6 // outer edge of the wood-slat ceiling in each room
const CORRIDOR_CEIL = 2.9

/** Plane whose UVs are in metres, so repeating textures keep real scale. */
export function worldPlane(w: number, h: number) {
  const g = new THREE.PlaneGeometry(w, h)
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h)
  return g
}

function boxWorldUV(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.attributes.uv
  const dims = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ]
  for (let f = 0; f < 6; f++)
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i
      uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1])
    }
  return g
}

type WallMat = 'concrete' | 'plaster' | 'panel' | 'darkCeiling'

function Wall({ from, to, y0 = 0, y1 = ROOM.height, t = 0.2, mat = 'concrete' }: { from: [number, number]; to: [number, number]; y0?: number; y1?: number; t?: number; mat?: WallMat }) {
  const m = mats()
  const geo = useMemo(() => {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1])
    return boxWorldUV(len, y1 - y0, t)
  }, [from, to, y0, y1, t])
  const ang = Math.atan2(to[1] - from[1], to[0] - from[0])
  return (
    <mesh
      geometry={geo}
      material={m[mat]}
      position={[(from[0] + to[0]) / 2, (y0 + y1) / 2, (from[1] + to[1]) / 2]}
      rotation={[0, -ang, 0]}
      receiveShadow
      castShadow
    />
  )
}

function Floor() {
  const m = mats()
  const geo = useMemo(() => worldPlane(EX - WX, FZ + 0.6 + 1.6), [])
  const out = useMemo(() => worldPlane(60, 30), [])
  return (
    <>
      <mesh geometry={geo} material={m.floor} rotation={[-Math.PI / 2, 0, 0]} position={[(WX + EX) / 2, 0, (FZ + 0.6 - 1.6) / 2]} receiveShadow />
      {/* paving outside the entrance */}
      <mesh geometry={out} material={m.concrete} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, FZ + 15.3]} receiveShadow />
    </>
  )
}

/** Ledge / planter wall in front of each garden strip. */
function Ledges() {
  const parts = useMemo(() => {
    const b = new Builder()
    const len = ROOM.glassZ0 - ROOM.northZ
    const zc = len / 2
    for (const [x, s] of [
      [WX + ROOM.ledge / 2, -1],
      [EX - ROOM.ledge / 2, 1],
    ] as const) {
      b.box(ROOM.ledge, 0.82, len, 'ledge', [x, 0, zc])
      b.box(ROOM.ledge + 0.08, 0.08, len, 'ledge', [x + s * 0.04 * -1, 0.82, zc], undefined, 0.012)
    }
    return b.build()
  }, [])
  return <MergedModel parts={parts} castShadow receiveShadow />
}

function Ceiling() {
  const ref = useRef<THREE.Group>(null)
  const m = mats()
  const mode = useStore((s) => s.mode)
  const parts = useMemo(() => {
    const b = new Builder()
    const len = ROOM.glassZ0
    const zc = len / 2
    // wood slats of the dropped ceilings beside the island
    const slatW = 0.11
    for (const [a, c] of [
      [-SLAT_OUT, -I],
      [I, SLAT_OUT],
    ]) {
      const w = c - a
      const n = Math.floor(w / (slatW + 0.012))
      for (let i = 0; i < n; i++) b.box(slatW, 0.03, len, 'slat', [a + (i + 0.5) * (w / n), ROOM.slatHeight, zc])
      b.box(w, 0.02, len, 'blackMatte', [(a + c) / 2, ROOM.slatHeight + 0.035, zc])
      const edge = a < 0 ? a : c
      b.box(0.03, 0.32, len, 'slat', [edge, ROOM.slatHeight - 0.02, zc])
      // filler from slats up to the concrete soffit along the island side
      b.box(0.03, ROOM.height - ROOM.slatHeight, len, 'blackMatte', [a < 0 ? c : a, ROOM.slatHeight, zc])
    }
    // exposed dark beams over the garden halves
    for (const s of [-1, 1]) {
      const edge = s < 0 ? WX : EX
      for (let x = SLAT_OUT + 0.8; x < Math.abs(edge) + GW; x += 1.05) b.box(0.18, 0.26, len, 'beam', [s * x, ROOM.height - 0.27, zc])
      for (let z = 1.2; z < len; z += 2.6) {
        const a = SLAT_OUT
        const c = Math.abs(edge) + GW
        b.box(c - a, 0.14, 0.12, 'beam', [s * (a + c) / 2, ROOM.height - 0.42, z])
      }
    }
    // beams over the window strip
    for (const x of [-7.5, -5.5, -3.5, 3.5, 5.5, 7.5]) b.box(0.18, 0.24, FZ - ROOM.glassZ1, 'beam', [x, ROOM.height - 0.25, (FZ + ROOM.glassZ1) / 2])
    // lower corridor ceiling
    b.box(C * 2, 0.05, FZ + 0.6 - ROOM.glassZ0 + 3.2, 'darkCeiling', [0, CORRIDOR_CEIL, (FZ + 0.6 + ROOM.glassZ0 - 3.2) / 2])
    return b.build()
  }, [])

  const leds = useMemo(() => {
    const b = new Builder()
    const len = ROOM.glassZ0
    for (const s of [-1, 1]) b.box(0.025, 0.015, len, 'led', [s * (SLAT_OUT + 0.02), ROOM.slatHeight + 0.24, len / 2])
    for (let z = 1.0; z < len; z += 2.2)
      for (const x of [-4.6, -2.9, 2.9, 4.6]) b.add(new THREE.CircleGeometry(0.045, 16), 'downlight', [x, ROOM.slatHeight - 0.005, z], [Math.PI / 2, 0, 0])
    for (let z = 1.5; z < len; z += 3) for (const x of [-7.2, 7.8]) b.add(new THREE.CircleGeometry(0.05, 16), 'downlight', [x, ROOM.height - 0.02, z], [Math.PI / 2, 0, 0])
    for (const x of [-6.5, -4.5, 4.5, 6.5]) b.add(new THREE.CircleGeometry(0.05, 16), 'downlight', [x, ROOM.height - 0.02, 12.6], [Math.PI / 2, 0, 0])
    return b.build()
  }, [])

  const sculpture = useMemo(() => {
    // nested steel frames hanging in the corridor (photo 15)
    const b = new Builder()
    for (let k = 0; k < 7; k++) {
      const w = 1.55 - k * 0.14
      const d = 1.2 - k * 0.1
      const y = CORRIDOR_CEIL - 0.08 - k * 0.045
      const z = 12.2 - k * 0.32
      b.box(w, 0.012, 0.012, 'steel', [0, y, z - d / 2])
      b.box(w, 0.012, 0.012, 'steel', [0, y, z + d / 2])
      b.box(0.012, 0.012, d, 'steel', [-w / 2, y, z])
      b.box(0.012, 0.012, d, 'steel', [w / 2, y, z])
    }
    return b.build()
  }, [])

  const plane = useMemo(() => worldPlane(EX - WX + GW * 2 + 0.4, FZ + 0.6 + 1.6), [])

  useFrame(({ camera }) => {
    if (!ref.current) return
    // cut-away: hide the roof when looking at the floor plan from above
    ref.current.visible = !(mode !== 'walk' && camera.position.y > ROOM.height - 0.1)
  })

  return (
    <group ref={ref}>
      <mesh geometry={plane} material={m.darkCeiling} rotation={[Math.PI / 2, 0, 0]} position={[(WX + EX) / 2, ROOM.height, (FZ + 0.6 - 1.6) / 2]} />
      <MergedModel parts={parts} castShadow={false} receiveShadow />
      <MergedModel parts={leds} castShadow={false} />
      <MergedModel parts={sculpture} castShadow={false} />
      <Fans />
    </group>
  )
}

function Fans() {
  const m = mats()
  const refs = useRef<THREE.Group[]>([])
  const blade = useMemo(() => new THREE.BoxGeometry(0.62, 0.012, 0.11), [])
  const positions: [number, number][] = [
    [-7.3, 2.6],
    [-7.3, 7.6],
    [7.9, 2.6],
    [7.9, 7.6],
    [-5.5, 12.6],
    [5.5, 12.6],
  ]
  useFrame((_, dt) => refs.current.forEach((g, i) => g && (g.rotation.y += dt * (1.6 + i * 0.07))))
  return (
    <>
      {positions.map(([x, z], i) => (
        <group key={i} position={[x, ROOM.height - 0.55, z]}>
          <mesh material={m.metal} position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.5, 6]} />
          </mesh>
          <group ref={(g) => void (g && (refs.current[i] = g))}>
            <mesh material={m.metal}>
              <cylinderGeometry args={[0.08, 0.09, 0.08, 16]} />
            </mesh>
            {[0, 1, 2].map((k) => (
              <mesh key={k} geometry={blade} material={m.metal} rotation={[0.08, (k * Math.PI * 2) / 3, 0]} position={[Math.cos((k * Math.PI * 2) / 3) * 0.38, 0, -Math.sin((k * Math.PI * 2) / 3) * 0.38]} />
            ))}
          </group>
        </group>
      ))}
    </>
  )
}

/** Outer glass of the garden strips with the outdoor view beyond. */
function GardenGlass() {
  const m = mats()
  const tod = useStore((s) => s.timeOfDay)
  const view = tod === 'day' ? m.windowDay : m.windowNight
  const frames = useMemo(() => {
    const b = new Builder()
    const len = ROOM.glassZ0
    for (const x of [WX - GW, EX + GW]) {
      for (let z = 0; z <= len + 0.01; z += 1.5) b.box(0.08, ROOM.height, 0.08, 'frame', [x, 0, z])
      b.box(0.1, 0.1, len, 'frame', [x, 0, len / 2])
      b.box(0.1, 0.12, len, 'frame', [x, ROOM.height - 0.12, len / 2])
    }
    return b.build()
  }, [])
  const planeGeo = useMemo(() => new THREE.PlaneGeometry(ROOM.glassZ0 + 8, 7), [])
  return (
    <group>
      <MergedModel parts={frames} castShadow={false} />
      {[WX - GW, EX + GW].map((x) => {
        const s = Math.sign(x)
        return (
          <group key={x}>
            <mesh geometry={planeGeo} material={view} position={[x + s * 1.6, 2.2, ROOM.glassZ0 / 2]} rotation={[0, -s * Math.PI / 2, 0]} />
            <mesh material={m.glass} position={[x, ROOM.height / 2, ROOM.glassZ0 / 2]} rotation={[0, -s * Math.PI / 2, 0]}>
              <planeGeometry args={[ROOM.glassZ0, ROOM.height]} />
            </mesh>
          </group>
        )
      })}
      {/* end walls of the garden strips */}
      <Wall from={[WX - GW - 0.1, ROOM.glassZ0 + 0.1]} to={[WX, ROOM.glassZ0 + 0.1]} />
      <Wall from={[EX, ROOM.glassZ0 + 0.1]} to={[EX + GW + 0.1, ROOM.glassZ0 + 0.1]} />
    </group>
  )
}

/** North wall: restroom behind glass (west), logo panel + door (east). */
function NorthWall() {
  const m = mats()
  const z = ROOM.northZ
  const parts = useMemo(() => {
    const b = new Builder()
    // restroom recess (west room, by the garden)
    b.box(2.0, 0.85, 0.55, 'walnut', [-7.4, 0, z - 0.85], undefined, 0.01)
    for (const x of [-7.9, -6.9]) b.add(new THREE.CylinderGeometry(0.2, 0.15, 0.14, 24), 'whitePlastic', [x, 0.92, z - 0.85])
    for (const x of [-7.9, -6.9]) b.rod([x, 0.99, z - 1.08], [x, 1.2, z - 1.08], 0.012, 'steel')
    b.box(0.08, 2.7, 0.1, 'frame', [-8.45, 0, z])
    b.box(0.08, 2.7, 0.1, 'frame', [-6.35, 0, z])
    b.box(2.18, 0.1, 0.1, 'frame', [-7.4, 2.6, z])
    // west room: wood pilasters on sage plaster
    for (const x of [-5.6, -4.0, -2.4]) b.box(0.1, ROOM.slatHeight, 0.08, 'frame', [x, 0, z + 0.13])
    // east room: logo panel, speakers, door by the garden
    b.box(1.6, ROOM.slatHeight, 0.35, 'panel', [5.2, 0, z + 0.2])
    for (const x of [3.9, 6.5]) {
      b.box(0.36, 0.48, 0.36, 'blackMatte', [x, 0, z + 0.55], undefined, 0.02)
      b.rod([x, 0.48, z + 0.55], [x, 1.5, z + 0.55], 0.018, 'metal')
      b.box(0.24, 0.42, 0.22, 'blackMatte', [x, 1.5, z + 0.55], undefined, 0.02)
    }
    b.box(0.08, 2.6, 0.12, 'frame', [7.95, 0, z])
    b.box(0.08, 2.6, 0.12, 'frame', [9.15, 0, z])
    b.box(1.28, 0.1, 0.12, 'frame', [8.55, 2.6, z])
    b.box(0.03, 0.4, 0.05, 'steel', [8.2, 0.9, z + 0.07])
    return b.build()
  }, [z])
  return (
    <group>
      {/* wall segments */}
      <Wall from={[WX - GW - 0.1, z - 0.1]} to={[-8.45, z - 0.1]} />
      <Wall from={[-8.45, z - 1.5]} to={[-6.35, z - 1.5]} />
      <Wall from={[-8.45, z - 1.5]} to={[-8.45, z]} t={0.1} />
      <Wall from={[-6.35, z - 1.5]} to={[-6.35, z]} t={0.1} />
      <Wall from={[-8.45, z - 0.1]} to={[-6.35, z - 0.1]} y0={2.65} />
      <Wall from={[-6.35, z - 0.1]} to={[7.9, z - 0.1]} mat="plaster" />
      <Wall from={[7.9, z - 0.1]} to={[9.2, z - 0.1]} y0={2.6} />
      <Wall from={[9.2, z - 0.1]} to={[EX + GW + 0.1, z - 0.1]} />
      {/* door leaf (closed) */}
      <mesh material={m.frame} position={[8.55, 1.3, z - 0.05]}>
        <boxGeometry args={[1.12, 2.58, 0.05]} />
      </mesh>
      {/* restroom glass + mirror */}
      <mesh material={m.glass} position={[-7.4, 1.32, z]}>
        <planeGeometry args={[2.05, 2.6]} />
      </mesh>
      <mesh material={m.steel} position={[-7.4, 1.6, z - 1.43]}>
        <planeGeometry args={[1.8, 0.9]} />
      </mesh>
      <MergedModel parts={parts} />
      <mesh material={m.logo} position={[5.2, 1.75, z + 0.38]}>
        <planeGeometry args={[1.1, 1.1]} />
      </mesh>
    </group>
  )
}

/** Line of glass sliding doors separating the rooms from the window strip. */
function GlassDoorLine() {
  const z = (ROOM.glassZ0 + ROOM.glassZ1) / 2
  const segments = useMemo(() => {
    const out: [number, number][] = []
    for (const [a, c] of [
      [WX, -I],
      [I, EX],
    ] as [number, number][]) {
      let x = a
      for (const [o0, o1] of GLASS_OPENINGS) {
        if (o0 >= a && o1 <= c) {
          out.push([x, o0])
          x = o1
        }
      }
      out.push([x, c])
    }
    return out
  }, [])
  const parts = useMemo(() => {
    const b = new Builder()
    for (const [o0, o1] of GLASS_OPENINGS) {
      // header and jambs
      b.box(o1 - o0 + 0.1, 0.12, 0.14, 'frame', [(o0 + o1) / 2, 2.7, z])
      b.box(0.08, 2.7, 0.12, 'frame', [o0, 0, z])
      b.box(0.08, 2.7, 0.12, 'frame', [o1, 0, z])
      // sliding leaves parked open at both ends
      for (const [x, k] of [
        [o0 + 0.62, 0],
        [o1 - 0.62, 1],
      ] as const) {
        for (const dz of [-0.04, 0.04]) {
          const xx = x + (k ? -1 : 1) * (dz > 0 ? 0.08 : 0)
          b.box(1.15, 0.06, 0.04, 'frame', [xx, 0.02, z + dz])
          b.box(1.15, 0.06, 0.04, 'frame', [xx, 2.6, z + dz])
          b.box(0.06, 2.6, 0.04, 'frame', [xx - 0.55, 0.02, z + dz])
          b.box(0.06, 2.6, 0.04, 'frame', [xx + 0.55, 0.02, z + dz])
        }
      }
    }
    return b.build()
  }, [z])
  return (
    <group>
      {segments.map(([a, c], i) => (
        <Wall key={i} from={[a, z]} to={[c, z]} t={ROOM.glassZ1 - ROOM.glassZ0} />
      ))}
      {GLASS_OPENINGS.map(([o0, o1], i) => (
        <Wall key={'h' + i} from={[o0, z]} to={[o1, z]} y0={2.82} t={ROOM.glassZ1 - ROOM.glassZ0} />
      ))}
      <MergedModel parts={parts} />
    </group>
  )
}

/** Front facade: windows to the outside, dark plastered upper wall, wood portal. */
function Facade() {
  const m = mats()
  const tod = useStore((s) => s.timeOfDay)
  const view = tod === 'day' ? m.windowDay : m.windowNight
  const parts = useMemo(() => {
    const b = new Builder()
    for (const [a, c] of [
      [WX, -I],
      [I, EX],
    ]) {
      const n = Math.round((c - a) / 1.15)
      for (let i = 0; i <= n; i++) b.box(0.09, 2.75, 0.12, 'frame', [a + ((c - a) * i) / n, 0, FZ])
      b.box(c - a, 0.12, 0.14, 'frame', [(a + c) / 2, 2.75, FZ])
      b.box(c - a, 0.25, 0.3, 'concrete', [(a + c) / 2, 0, FZ])
    }
    // wood portal around the entrance (photo 15)
    const pz = FZ + 0.3
    b.box(0.32, 2.95, 0.9, 'ledge', [-C - 0.16, 0, pz])
    b.box(0.32, 2.95, 0.9, 'ledge', [C + 0.16, 0, pz])
    b.box(C * 2 + 0.64, 0.4, 0.9, 'ledge', [0, 2.75, pz])
    return b.build()
  }, [])
  return (
    <group>
      <MergedModel parts={parts} />
      {/* glass + view */}
      {[
        [WX, -I],
        [I, EX],
      ].map(([a, c]) => (
        <group key={a}>
          <mesh material={m.glass} position={[(a + c) / 2, 1.4, FZ]}>
            <planeGeometry args={[c - a, 2.75]} />
          </mesh>
          <mesh material={view} position={[(a + c) / 2, 2.0, FZ + 2.5]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[c - a + 4, 6]} />
          </mesh>
        </group>
      ))}
      {/* dark upper facade */}
      <Wall from={[WX - GW - 0.1, FZ]} to={[EX + GW + 0.1, FZ]} y0={2.87} y1={ROOM.height} t={0.3} mat="darkCeiling" />
      {/* side walls of the window strip */}
      <Wall from={[WX - 0.1, ROOM.glassZ0]} to={[WX - 0.1, FZ]} />
      <Wall from={[EX + 0.1, ROOM.glassZ0]} to={[EX + 0.1, FZ]} />
    </group>
  )
}

/** Solid blocks either side of the entrance corridor (to the glass-door line). */
function CorridorBlocks() {
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Wall from={[s * (C + I) / 2, ROOM.glassZ0]} to={[s * (C + I) / 2, FZ + 0.6]} t={I - C} mat="concrete" />
        </group>
      ))}
    </group>
  )
}

export function Room() {
  return (
    <group>
      <Floor />
      <Ledges />
      <GardenGlass />
      <NorthWall />
      <GlassDoorLine />
      <Facade />
      <CorridorBlocks />
      <Ceiling />
    </group>
  )
}
