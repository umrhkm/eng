import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mats } from '../materials'
import { ROOM } from '../layout'
import { makeTree } from '../models/tree'

const SOIL_Y = 0.62

const WX = ROOM.westX
const EX = ROOM.eastX
const GW = ROOM.gardenDepth
const Z1 = ROOM.glassZ0

export const TREE_SPOTS: { x: number; z: number; seed: number }[] = [
  { x: WX - 1.1, z: 1.6, seed: 1 },
  { x: WX - 1.3, z: 5.2, seed: 2 },
  { x: WX - 1.0, z: 8.9, seed: 3 },
  { x: EX + 1.1, z: 1.9, seed: 4 },
  { x: EX + 1.3, z: 5.6, seed: 5 },
  { x: EX + 1.0, z: 9.0, seed: 6 },
]

function rand(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

export function Garden() {
  const m = mats()
  const leafRef = useRef<THREE.InstancedMesh>(null)
  const fernRef = useRef<THREE.InstancedMesh>(null)

  const { wood, leaves } = useMemo(() => {
    const woods: THREE.BufferGeometry[] = []
    const leaves: THREE.Matrix4[] = []
    for (const t of TREE_SPOTS) {
      const lean = new THREE.Vector3(-Math.sign(t.x), 0, 0) // lean over the ledge into the room
      const tr = makeTree({ seed: t.seed, base: new THREE.Vector3(t.x, SOIL_Y - 0.05, t.z), lean, height: 3.3, spread: 2 })
      woods.push(tr.wood)
      // keep leaves below the ceiling
      for (const l of tr.leaves) {
        const p = new THREE.Vector3().setFromMatrixPosition(l)
        if (p.y < ROOM.height - 0.25 && p.y > 1.1) leaves.push(l)
      }
    }
    const merged = woods.length ? woods.reduce((a, b) => {
      // merging large trees one by one keeps memory in check
      return mergeTwo(a, b)
    }) : new THREE.BufferGeometry()
    return { wood: merged, leaves }
  }, [])

  const ferns = useMemo(() => {
    const r = rand(42)
    const out: THREE.Matrix4[] = []
    for (const s of [-1, 1]) {
      for (let i = 0; i < 160; i++) {
        const x = s < 0 ? WX - 0.15 - r() * (GW - 0.3) : EX + 0.15 + r() * (GW - 0.3)
        const z = 0.3 + r() * (Z1 - 0.6)
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4 - r() * 0.8, r() * Math.PI * 2, 0, 'YXZ'))
        const sc = 0.35 + r() * 0.35
        out.push(new THREE.Matrix4().compose(new THREE.Vector3(x, SOIL_Y + sc * 0.25, z), q, new THREE.Vector3(sc, sc, sc)))
      }
    }
    return out
  }, [])

  const rocks = useMemo(() => {
    const r = rand(7)
    const out: { p: [number, number, number]; s: [number, number, number]; rot: number }[] = []
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        out.push({
          p: [s < 0 ? WX - 0.3 - r() * 1.7 : EX + 0.3 + r() * 1.7, SOIL_Y, r() * Z1],
          s: [0.2 + r() * 0.35, 0.15 + r() * 0.25, 0.2 + r() * 0.3],
          rot: r() * 6,
        })
      }
    return out
  }, [])

  useLayoutEffect(() => {
    if (leafRef.current) {
      leaves.forEach((mtx, i) => leafRef.current!.setMatrixAt(i, mtx))
      leafRef.current.instanceMatrix.needsUpdate = true
      leafRef.current.computeBoundingSphere()
    }
    if (fernRef.current) {
      ferns.forEach((mtx, i) => fernRef.current!.setMatrixAt(i, mtx))
      fernRef.current.instanceMatrix.needsUpdate = true
      fernRef.current.computeBoundingSphere()
    }
  }, [leaves, ferns])

  // gentle sway from the ceiling fans
  const t0 = useRef(0)
  useFrame((_, dt) => {
    t0.current += dt
    if (leafRef.current) leafRef.current.rotation.z = Math.sin(t0.current * 0.7) * 0.0015
  })

  const leafGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1)
    g.translate(0, 0.5, 0)
    return g
  }, [])
  const fernGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.7, 1.3)
    g.translate(0, 0.6, 0)
    return g
  }, [])
  const rockGeo = useMemo(() => new THREE.DodecahedronGeometry(1, 0), [])

  const len = Z1
  const zc = Z1 / 2

  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* raised soil bed with grass */}
          <mesh material={m.soil} position={[s < 0 ? WX - GW / 2 : EX + GW / 2, SOIL_Y / 2, zc]} receiveShadow>
            <boxGeometry args={[GW, SOIL_Y, len]} />
          </mesh>
          <mesh material={m.grass} position={[s < 0 ? WX - GW / 2 : EX + GW / 2, SOIL_Y + 0.005, zc]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[GW, len]} />
          </mesh>
        </group>
      ))}
      <mesh geometry={wood} material={m.bark} castShadow receiveShadow />
      <instancedMesh ref={leafRef} args={[leafGeo, m.leaf, leaves.length]} castShadow />
      <instancedMesh ref={fernRef} args={[fernGeo, m.leaf, ferns.length]} />
      {rocks.map((r, i) => (
        <mesh key={i} geometry={rockGeo} material={i % 3 === 0 ? m.moss : m.rock} position={r.p} scale={r.s} rotation={[0, r.rot, 0]} castShadow receiveShadow />
      ))}
    </group>
  )
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry) {
  const out = new THREE.BufferGeometry()
  for (const k of ['position', 'normal', 'uv'] as const) {
    const A = a.attributes[k] as THREE.BufferAttribute
    const B = b.attributes[k] as THREE.BufferAttribute
    const arr = new Float32Array(A.array.length + B.array.length)
    arr.set(A.array as Float32Array, 0)
    arr.set(B.array as Float32Array, A.array.length)
    out.setAttribute(k, new THREE.BufferAttribute(arr, A.itemSize))
  }
  return out
}
