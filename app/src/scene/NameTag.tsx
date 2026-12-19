import { useMemo } from 'react'
import * as THREE from 'three'

// Name label drawn on a canvas and shown as a sprite: always faces the camera,
// is hidden by walls like real geometry, and needs no font download.

const cache = new Map<string, { tex: THREE.CanvasTexture; aspect: number }>()

function tagTexture(text: string, hot: boolean) {
  const key = `${hot ? 1 : 0}|${text}`
  let t = cache.get(key)
  if (t) return t
  const scale = 2
  const font = `600 ${28 * scale}px "Segoe UI", system-ui, sans-serif`
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')!
  ctx.font = font
  const w = Math.ceil(ctx.measureText(text).width) + 36 * scale
  const h = 50 * scale
  c.width = w
  c.height = h
  ctx.font = font
  const r = h / 2
  ctx.beginPath()
  ctx.roundRect(2, 2, w - 4, h - 4, r - 2)
  ctx.fillStyle = hot ? 'rgba(242, 196, 92, 0.96)' : 'rgba(22, 17, 12, 0.82)'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = hot ? '#fff3cf' : 'rgba(255, 236, 210, 0.35)'
  ctx.stroke()
  ctx.fillStyle = hot ? '#231707' : '#f6efe4'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, w / 2, h / 2 + 2)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  t = { tex, aspect: w / h }
  cache.set(key, t)
  return t
}

export function NameTag({ text, hot, y = 1.2 }: { text: string; hot: boolean; y?: number }) {
  const { tex, aspect } = tagTexture(text, hot)
  const mat = useMemo(
    () => new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }),
    [tex],
  )
  const h = hot ? 0.2 : 0.16
  return <sprite material={mat} position={[0, y, 0]} scale={[h * aspect, h, 1]} renderOrder={5} />
}
