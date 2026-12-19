import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Procedural gnarled tree (like the indoor jabuticaba/ficus trees in the
// garden strips): tapered tubes for trunk and branches, plus leaf-card
// placements clustered at the twig ends.

function rand(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

function taperedTube(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number, seg = 16, radial = 8) {
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false)
  const pos = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i <= seg; i++) {
    const t = i / seg
    const c = curve.getPointAt(t)
    const r = r0 + (r1 - r0) * Math.pow(t, 0.8)
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c)
      pos.setXYZ(k, v.x, v.y, v.z)
    }
  }
  g.computeVertexNormals()
  // scale bark UVs by length
  const uv = g.attributes.uv
  const len = curve.getLength()
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len * 1.5, uv.getY(i))
  return g
}

export interface TreeData {
  wood: THREE.BufferGeometry
  leaves: THREE.Matrix4[]
}

export function makeTree(opts: {
  seed: number
  base: THREE.Vector3
  /** horizontal direction the canopy leans towards */
  lean: THREE.Vector3
  height: number
  spread: number
}): TreeData {
  const r = rand(opts.seed * 9973 + 7)
  const geos: THREE.BufferGeometry[] = []
  const leaves: THREE.Matrix4[] = []

  const grow = (start: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    const pts: THREE.Vector3[] = [start.clone()]
    const d = dir.clone().normalize()
    let p = start.clone()
    const steps = 4
    for (let i = 1; i <= steps; i++) {
      // wander + slight gravity/lean for gnarled look
      d.add(new THREE.Vector3((r() - 0.5) * 0.7, (r() - 0.5) * 0.3, (r() - 0.5) * 0.7))
      d.add(opts.lean.clone().multiplyScalar(0.12 * (depth + 1)))
      d.normalize()
      p = p.clone().add(d.clone().multiplyScalar(len / steps))
      pts.push(p)
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    const endR = depth >= 3 ? rad * 0.25 : rad * 0.6
    geos.push(taperedTube(curve, rad, endR, depth === 0 ? 20 : 10, depth === 0 ? 10 : 6))

    if (depth >= 3 || len < 0.25) {
      // leaf cluster
      const n = 40 + Math.floor(r() * 24)
      for (let k = 0; k < n; k++) {
        const off = new THREE.Vector3((r() - 0.5) * 0.9, (r() - 0.3) * 0.5, (r() - 0.5) * 0.9)
        const pos = p.clone().add(off)
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * Math.PI, r() * Math.PI * 2, r() * Math.PI))
        const s = 0.28 + r() * 0.2
        leaves.push(new THREE.Matrix4().compose(pos, q, new THREE.Vector3(s, s, s)))
      }
      return
    }
    const kids = depth === 0 ? 3 : 2 + (r() > 0.5 ? 1 : 0)
    for (let k = 0; k < kids; k++) {
      const t = 0.45 + r() * 0.55
      const from = curve.getPointAt(t)
      const nd = d.clone().add(new THREE.Vector3((r() - 0.5) * 1.6, 0.2 + r() * 0.5, (r() - 0.5) * 1.6)).normalize()
      grow(from, nd, len * (0.55 + r() * 0.25), rad * (0.55 + r() * 0.1), depth + 1)
    }
  }

  const up = new THREE.Vector3(0, 1, 0).add(opts.lean.clone().multiplyScalar(0.35))
  grow(opts.base, up, opts.height * 0.55, 0.13, 0)
  // a second leader for the twin-trunk look
  grow(opts.base.clone().add(new THREE.Vector3(0.05, 0.2, 0.08)), up.clone().add(new THREE.Vector3(0.3, 0, -0.4)), opts.height * 0.45, 0.09, 1)

  return { wood: mergeGeometries(geos.map((g) => g.toNonIndexed()), false)!, leaves }
}
