import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls } from '@react-three/drei'
import { resolve } from '../collision'
import { useStore } from '../store'

const EYE = 1.6
const RADIUS = 0.25
const WALK = 1.6 // m/s
const RUN = 3.2

export const START_POSE = { x: 0, z: 14.75, yaw: 0 } // in the entrance portal, looking up the corridor

/** First-person walking with WASD/arrow keys, pointer-lock look and collision. */
export function Player() {
  const { camera, scene } = useThree()
  const keys = useRef<Record<string, boolean>>({})
  const vel = useRef(new THREE.Vector3())
  const bob = useRef(0)
  const setLocked = useStore((s) => s.setLocked)
  const lockRef = useRef<{ lock: () => void; unlock: () => void; isLocked: boolean } | null>(null)

  // spawn at the entrance once
  useEffect(() => {
    camera.position.set(START_POSE.x, EYE, START_POSE.z)
    camera.rotation.set(0, START_POSE.yaw, 0, 'YXZ')
    camera.lookAt(START_POSE.x, EYE - 0.05, START_POSE.z - 5)
    ;(camera as THREE.PerspectiveCamera).fov = 70
    ;(camera as THREE.PerspectiveCamera).updateProjectionMatrix()
    return () => {
      ;(camera as THREE.PerspectiveCamera).fov = 50
      ;(camera as THREE.PerspectiveCamera).updateProjectionMatrix()
    }
  }, [camera])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current[e.code] = true
    }
    const up = (e: KeyboardEvent) => {
      keys.current[e.code] = false
    }
    const blur = () => (keys.current = {})
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])

  // click while locked: toggle a partition panel under the crosshair
  useEffect(() => {
    const ray = new THREE.Raycaster()
    ray.far = 4
    const onClick = () => {
      if (!lockRef.current?.isLocked || useStore.getState().role !== 'admin') return
      ray.setFromCamera(new THREE.Vector2(0, 0), camera)
      const hits = ray.intersectObjects(scene.children, true)
      for (const h of hits) {
        let o: THREE.Object3D | null = h.object
        while (o && o.userData.partition === undefined && o.userData.door === undefined) o = o.parent
        if (o) {
          if (o.userData.door !== undefined) useStore.getState().toggleDoor(o.userData.door as number)
          else useStore.getState().togglePartition(o.userData.partition as number)
          return
        }
        // stop at the first solid surface
        if ((h.object as THREE.Mesh).material && !(h.object as THREE.Mesh & { isInstancedMesh?: boolean }).isInstancedMesh) return
      }
    }
    window.addEventListener('click', onClick)
    return () => window.removeEventListener('click', onClick)
  }, [camera, scene])

  // the HUD asks for pointer lock through a window event
  useEffect(() => {
    const req = () => lockRef.current?.lock()
    window.addEventListener('twin-request-lock', req)
    return () => window.removeEventListener('twin-request-lock', req)
  }, [])

  const fwd = new THREE.Vector3()
  const right = new THREE.Vector3()
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const k = keys.current
    const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0)
    const s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0)
    camera.getWorldDirection(fwd)
    fwd.y = 0
    fwd.normalize()
    right.crossVectors(fwd, camera.up).normalize()
    const speed = k.ShiftLeft || k.ShiftRight ? RUN : WALK
    const want = new THREE.Vector3().addScaledVector(fwd, f).addScaledVector(right, s)
    if (want.lengthSq() > 0) want.normalize().multiplyScalar(speed)
    vel.current.lerp(want, 1 - Math.exp(-10 * dt))
    const p = { x: camera.position.x + vel.current.x * dt, z: camera.position.z + vel.current.z * dt }
    resolve(p, RADIUS, useStore.getState().items, useStore.getState().doors)
    camera.position.x = p.x
    camera.position.z = p.z
    const moving = vel.current.length()
    bob.current += dt * moving * 5.5
    camera.position.y = EYE + Math.sin(bob.current) * 0.018 * Math.min(1, moving / WALK)
  })

  return (
    <PointerLockControls
      ref={lockRef as never}
      selector="#__no-auto-lock"
      onLock={() => setLocked(true)}
      onUnlock={() => setLocked(false)}
    />
  )
}
