import { mats } from '../materials'
import type { MatKey } from '../models/builder'
import type * as THREE from 'three'

export function MergedModel({
  parts,
  castShadow = true,
  receiveShadow = true,
  override,
}: {
  parts: { geometry: THREE.BufferGeometry; mat: MatKey }[]
  castShadow?: boolean
  receiveShadow?: boolean
  override?: Partial<Record<MatKey, THREE.Material>>
}) {
  const m = mats()
  return (
    <>
      {parts.map((p, i) => (
        <mesh
          key={i}
          geometry={p.geometry}
          material={override?.[p.mat] ?? m[p.mat]}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        />
      ))}
    </>
  )
}
