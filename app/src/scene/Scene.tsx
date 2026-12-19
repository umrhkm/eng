import { Suspense, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, AdaptiveDpr } from '@react-three/drei'
import { EffectComposer, Bloom, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useStore } from '../store'
import { Room } from './Room'
import { Garden } from './Garden'
import { Island } from './Island'
import { Furniture } from './Furniture'
import { Lighting } from './Lighting'
import { Player } from './Player'

/** Shared with the HUD so new pieces are dropped where the user is looking. */
export const viewCenter = new THREE.Vector3(4, 0, 5)

const ORBIT_POS = new THREE.Vector3(6, 13, 24)
const ORBIT_TARGET = new THREE.Vector3(0.5, 0.4, 6.5)

function OrbitRig() {
  const topView = useStore((s) => s.topView)
  const ref = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()
  const anim = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; t: number } | null>(null)

  useEffect(() => {
    if (topView) {
      // fit the whole hall (≈17 m × 19 m) whatever the window shape
      const cam = camera as THREE.PerspectiveCamera
      const halfV = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
      // whole building incl. gardens: ≈23 m × 15 m
      const h = Math.max(8.2 / halfV, 12 / (halfV * cam.aspect))
      anim.current = { pos: new THREE.Vector3(0.5, h, 7.01), target: new THREE.Vector3(0.5, 0, 7), t: 0 }
    }
    else anim.current = { pos: ORBIT_POS.clone(), target: ORBIT_TARGET.clone(), t: 0 }
  }, [topView, camera])

  // rundown steps ask the camera to look at a spot: { x, z, dist }
  useEffect(() => {
    const fly = (e: Event) => {
      const { x, z, dist } = (e as CustomEvent<{ x: number; z: number; dist: number }>).detail
      const target = new THREE.Vector3(x, 0.6, z)
      // look from the room side (south-west), away from the garden trees
      const dir = new THREE.Vector3(-0.62, 0, 0.78).multiplyScalar(dist * 0.78)
      const pos = target.clone().add(dir).setY(dist * 0.62)
      anim.current = { pos, target, t: 0 }
    }
    window.addEventListener('twin-fly', fly)
    return () => window.removeEventListener('twin-fly', fly)
  }, [camera])

  useEffect(() => {
    // jump straight to the overview when coming from walk mode
    camera.position.copy(ORBIT_POS)
    ref.current?.target.copy(ORBIT_TARGET)
    ref.current?.update()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useFrame((_, dt) => {
    const c = ref.current
    if (!c) return
    const a = anim.current
    if (a) {
      a.t += dt
      const k = 1 - Math.exp(-6 * dt)
      camera.position.lerp(a.pos, k)
      c.target.lerp(a.target, k)
      if (a.t > 1.6) anim.current = null
    }
    c.update()
    viewCenter.set(
      THREE.MathUtils.clamp(c.target.x, -8, 9),
      0,
      THREE.MathUtils.clamp(c.target.z, 0.5, 14),
    )
  })

  return (
    <OrbitControls
      ref={ref}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={topView ? 0.05 : Math.PI / 2 - 0.04}
      minDistance={1.2}
      maxDistance={60}
      // stop the user dragging the camera underground or far away
      onChange={() => {
        const c = ref.current
        if (!c) return
        c.target.y = THREE.MathUtils.clamp(c.target.y, 0, 3)
      }}
    />
  )
}

function Effects() {
  const quality = useStore((s) => s.quality)
  const tod = useStore((s) => s.timeOfDay)
  if (quality === 'low') return null
  return (
    <EffectComposer multisampling={0}>
      <N8AO aoRadius={0.55} distanceFalloff={0.6} intensity={tod === 'day' ? 2.2 : 1.6} halfRes quality="medium" />
      <Bloom mipmapBlur luminanceThreshold={0.95} luminanceSmoothing={0.2} intensity={tod === 'day' ? 0.35 : 0.8} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Vignette offset={0.28} darkness={0.45} />
      <SMAA />
    </EffectComposer>
  )
}

function ToneMappingSync() {
  // without the composer, let the renderer tone-map directly
  const quality = useStore((s) => s.quality)
  const { gl } = useThree()
  useEffect(() => {
    gl.toneMapping = quality === 'low' ? THREE.AgXToneMapping : THREE.NoToneMapping
    gl.toneMappingExposure = 1
  }, [gl, quality])
  return null
}

/** Removes the static loading screen once the first frame is drawn. */
function FirstFrame() {
  const done = useRef(false)
  useFrame(() => {
    if (done.current) return
    done.current = true
    const el = document.getElementById('loader')
    if (el) {
      el.classList.add('gone')
      setTimeout(() => el.remove(), 700)
    }
    if (import.meta.env.DEV) console.info('[twin] first frame at', Math.round(performance.now()), 'ms')
  })
  return null
}

/** Dev-only handle for scripted camera checks. */
function DevHandle() {
  const { camera, gl, scene } = useThree()
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__twin = { camera, gl, scene, store: useStore }
  }, [camera, gl, scene])
  return null
}

export function Scene() {
  const mode = useStore((s) => s.mode)
  const select = useStore((s) => s.select)
  const quality = useStore((s) => s.quality)
  return (
    <Canvas
      shadows
      dpr={quality === 'high' ? [1, 1.5] : [0.75, 1.25]}
      camera={{ fov: 50, near: 0.05, far: 120, position: ORBIT_POS.toArray() }}
      gl={{ antialias: quality === 'low', powerPreference: 'high-performance' }}
      onPointerMissed={(e) => mode === 'setting' && !e.shiftKey && !e.ctrlKey && !e.metaKey && select([])}
    >
      <ToneMappingSync />
      <DevHandle />
      <Suspense fallback={null}>
        <Lighting />
        <Room />
        <Garden />
        <Island />
        <Furniture />
        <FirstFrame />
      </Suspense>
      {mode === 'walk' ? <Player /> : <OrbitRig />}
      <Effects />
      <AdaptiveDpr pixelated={false} />
    </Canvas>
  )
}
