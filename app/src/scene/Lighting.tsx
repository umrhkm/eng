import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { useStore } from '../store'
import { ROOM } from '../layout'
import { TREE_SPOTS } from './Garden'

RectAreaLightUniformsLib.init()

function Spot({ x, z, y = ROOM.slatHeight - 0.02, intensity = 18, angle = 0.75, shadow = false, color = '#ffd9a8' }: { x: number; z: number; y?: number; intensity?: number; angle?: number; shadow?: boolean; color?: string }) {
  const target = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(x, 0, z)
    return o
  }, [x, z])
  return (
    <>
      <primitive object={target} />
      <spotLight
        position={[x, Math.abs(x) < 1 ? 2.88 : Math.abs(x) > 5.6 || z > 10.5 ? ROOM.height - 0.02 : y, z]}
        target={target}
        angle={angle}
        penumbra={0.75}
        intensity={intensity}
        distance={9}
        decay={1.6}
        color={color}
        castShadow={shadow}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
    </>
  )
}

function Uplight({ x, z }: { x: number; z: number }) {
  return <pointLight position={[x + Math.sign(x) * -0.3, 0.9, z]} intensity={2.2} distance={4.5} decay={1.4} color="#d8f0b0" />
}

export function Lighting() {
  const tod = useStore((s) => s.timeOfDay)
  const quality = useStore((s) => s.quality)
  const { scene } = useThree()
  const day = tod === 'day'
  useEffect(() => {
    scene.background = new THREE.Color(day ? '#c9d6cf' : '#06080b')
  }, [day, scene])

  const spots = useMemo(() => {
    const all: { x: number; z: number; shadow?: boolean }[] = [
      { x: 7.75, z: 2.4, shadow: true },
      { x: 7.75, z: 4.8 },
      { x: 7.75, z: 7.2 },
      { x: -6.7, z: 3.6, shadow: true },
      { x: -6.7, z: 5.9 },
      { x: -2.2, z: 3.75 },
      { x: 2.2, z: 3.75, shadow: true },
      { x: -2.2, z: 6.05 },
      { x: 2.2, z: 6.05 },
      { x: -5.6, z: 12.75 },
      { x: 6.1, z: 12.75 },
      { x: 0, z: 7.9 },
      { x: 0, z: 9.2 },
      { x: 0, z: 12.6 },
    ]
    return quality === 'high' ? all : all.filter((_, i) => i % 2 === 0).map((s) => ({ ...s, shadow: false }))
  }, [quality])

  return (
    <>
      <Environment key={tod} resolution={128} frames={1} environmentIntensity={day ? 0.9 : 0.35}>
        <color attach="background" args={[day ? '#26231f' : '#050505']} />
        {[-1, 1].map((s) => (
          <Lightformer
            key={s}
            form="rect"
            intensity={day ? 2.4 : 0.15}
            color={day ? '#f3fbff' : '#4060a0'}
            position={[s * 12, 1.8, 0]}
            rotation={[0, (-s * Math.PI) / 2, 0]}
            scale={[14, 3.2, 1]}
          />
        ))}
        <Lightformer form="rect" intensity={day ? 0.8 : 1.4} color="#ffd8a8" position={[0, 3.4, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[18, 12, 1]} />
        <Lightformer form="rect" intensity={0.25} color="#8a5a35" position={[0, -1, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[16, 22, 1]} />
      </Environment>

      <hemisphereLight args={[day ? '#e9f1f4' : '#24324a', day ? '#5b3b22' : '#1a0f08', day ? 0.9 : 0.12]} />

      {day && (
        <directionalLight
          position={[-14, 10, 6]}
          intensity={2.6}
          color="#fff1d8"
          castShadow
          shadow-mapSize={quality === 'high' ? [4096, 4096] : [1024, 1024]}
          shadow-camera-left={-16}
          shadow-camera-right={16}
          shadow-camera-top={16}
          shadow-camera-bottom={-16}
          shadow-camera-near={1}
          shadow-camera-far={40}
          shadow-bias={-0.0003}
          shadow-normalBias={0.03}
        />
      )}
      {day && (
        // sky light coming in through the front windows
        <directionalLight position={[3, 6, 20]} intensity={0.7} color="#dcecff" />
      )}

      {/* warm downlights: on at night, subtle during the day */}
      {spots.map((s, i) => (
        <Spot key={i} x={s.x} z={s.z} shadow={!day && !!s.shadow} intensity={day ? 4 : 22} />
      ))}

      {/* LED cove strips along the wood ceilings */}
      {[-1, 1].map((s) => (
        <rectAreaLight
          key={s}
          position={[s * 5.65, ROOM.slatHeight + 0.2, ROOM.glassZ0 / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
          width={0.3}
          height={ROOM.glassZ0}
          intensity={day ? 1.5 : 6}
          color="#ffe2b8"
        />
      ))}

      {/* garden uplights (night) */}
      {!day && TREE_SPOTS.map((t, i) => <Uplight key={i} x={t.x} z={t.z} />)}
    </>
  )
}
