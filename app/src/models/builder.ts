import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Mats } from '../materials'

export type MatKey = keyof Mats

/**
 * Collects primitive parts, bakes their transforms and merges them per
 * material, so one furniture piece renders with only a handful of draw calls.
 */
export class Builder {
  parts = new Map<MatKey, THREE.BufferGeometry[]>()

  add(geo: THREE.BufferGeometry, mat: MatKey, pos?: THREE.Vector3Tuple, rot?: THREE.Vector3Tuple, scale?: THREE.Vector3Tuple) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2))
    }
    // keep only position/normal/uv for merge compatibility
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
    g.morphAttributes = {}
    g.clearGroups()
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...(pos ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))),
      new THREE.Vector3(...(scale ?? [1, 1, 1])),
    )
    g.applyMatrix4(m)
    if (!this.parts.has(mat)) this.parts.set(mat, [])
    this.parts.get(mat)!.push(g)
    return this
  }

  /** box with its base at y (pos is centre-x, bottom-y, centre-z) */
  box(w: number, h: number, d: number, mat: MatKey, pos: THREE.Vector3Tuple, rot?: THREE.Vector3Tuple, radius = 0) {
    const geo = radius > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2, h / 2, d / 2) * 0.999) : new THREE.BoxGeometry(w, h, d)
    return this.add(geo, mat, [pos[0], pos[1] + h / 2, pos[2]], rot)
  }

  /** cylinder rod between two points */
  rod(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, r: number, mat: MatKey, seg = 10) {
    const A = new THREE.Vector3(...a)
    const B = new THREE.Vector3(...b)
    const len = A.distanceTo(B)
    const geo = new THREE.CylinderGeometry(r, r, len, seg, 1)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())
    const e = new THREE.Euler().setFromQuaternion(q)
    const mid = A.clone().add(B).multiplyScalar(0.5)
    return this.add(geo, mat, mid.toArray() as THREE.Vector3Tuple, [e.x, e.y, e.z])
  }

  /** rectangular stick between two points (for flat-sided timber) */
  stick(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, w: number, d: number, mat: MatKey, up: THREE.Vector3Tuple = [0, 0, 1]) {
    const A = new THREE.Vector3(...a)
    const B = new THREE.Vector3(...b)
    const len = A.distanceTo(B)
    const geo = new RoundedBoxGeometry(w, len, d, 2, Math.min(w, d) * 0.3)
    const dir = B.clone().sub(A).normalize()
    const side = new THREE.Vector3(...up).cross(dir).normalize()
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
    const fwd = dir.clone().cross(side).normalize()
    const m = new THREE.Matrix4().makeBasis(side, dir, fwd)
    const e = new THREE.Euler().setFromRotationMatrix(m)
    const mid = A.clone().add(B).multiplyScalar(0.5)
    return this.add(geo, mat, mid.toArray() as THREE.Vector3Tuple, [e.x, e.y, e.z])
  }

  /** tube following an arc on a horizontal circle (theta 0 = +Z) */
  arc(r: number, y: number, t0: number, len: number, tube: number, mat: MatKey, seg = 32) {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= seg; i++) {
      const t = t0 + (len * i) / seg
      pts.push(new THREE.Vector3(r * Math.sin(t), y, r * Math.cos(t)))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    return this.add(new THREE.TubeGeometry(curve, seg, tube, 8, false), mat)
  }

  tube(points: THREE.Vector3Tuple[], tube: number, mat: MatKey, seg = 32) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    return this.add(new THREE.TubeGeometry(curve, seg, tube, 8, false), mat)
  }

  build(): { geometry: THREE.BufferGeometry; mat: MatKey }[] {
    const out: { geometry: THREE.BufferGeometry; mat: MatKey }[] = []
    for (const [mat, geos] of this.parts) {
      const merged = mergeGeometries(geos, false)
      if (!merged) continue
      merged.computeBoundingSphere()
      merged.computeBoundingBox()
      out.push({ geometry: merged, mat })
    }
    return out
  }
}
