import * as THREE from 'three'
import * as T from './textures'

// Shared materials (created lazily once). Re-using materials keeps draw
// state switches and shader programs to a minimum.

let M: ReturnType<typeof build> | null = null

function woodMat(key: string, pale: string, dark: string, seed: number, rough = 0.55, repeat: [number, number] = [1, 1], clearcoat = 0) {
  const map = T.woodGrain(key, pale, dark, seed).clone()
  map.repeat.set(...repeat)
  map.needsUpdate = true
  return new THREE.MeshPhysicalMaterial({
    map,
    roughness: rough,
    clearcoat,
    clearcoatRoughness: 0.35,
  })
}

function build() {
  const floorMap = T.floorTexture()
  floorMap.repeat.set(1 / 1.6, 1 / 1.6)
  const floorRough = T.floorRoughness()
  floorRough.repeat.set(1 / 2.5, 1 / 2.5)

  const granite = T.graniteTexture()

  const cane = T.caneTexture()
  cane.repeat.set(6, 3)
  const caneA = T.caneAlpha()
  caneA.repeat.set(6, 3)

  const caneSeat = T.caneTexture().clone()
  caneSeat.repeat.set(3, 3)
  caneSeat.needsUpdate = true

  const rope = T.ropeTexture()
  const concrete = T.concreteTexture()

  const lattice = T.latticeAlpha(8, 0.2)

  return {
    floor: new THREE.MeshPhysicalMaterial({
      map: floorMap,
      roughnessMap: floorRough,
      roughness: 0.55,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
    }),
    // teak furniture (warm honey)
    teak: woodMat('teak', '#b5743d', '#6e3b17', 2, 0.5, [1, 1], 0.2),
    // dark walnut / merbau (tables, frames, ledge)
    walnut: woodMat('walnut', '#7a3f1d', '#3a1708', 5, 0.5, [1, 1], 0.15),
    // ledge: rustic reclaimed timber
    ledge: woodMat('ledge', '#8a5432', '#3e2112', 9, 0.7, [3, 1]),
    // wall panelling & column
    panel: woodMat('panel', '#a1602e', '#5c2f12', 14, 0.6, [1, 1]),
    slat: woodMat('slat', '#9a5a2c', '#5a2c10', 17, 0.65, [1, 1]),
    beam: woodMat('beam', '#6a3a1e', '#2c160a', 21, 0.7),
    frame: new THREE.MeshStandardMaterial({ color: '#5a2a14', roughness: 0.5 }),
    darkFrame: new THREE.MeshStandardMaterial({ color: '#3a1b0f', roughness: 0.45, metalness: 0.0 }),
    granite: new THREE.MeshPhysicalMaterial({
      map: granite,
      roughness: 0.22,
      clearcoat: 0.6,
      clearcoatRoughness: 0.15,
    }),
    cane: new THREE.MeshStandardMaterial({
      map: cane,
      alphaMap: caneA,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.7,
    }),
    caneSeat: new THREE.MeshStandardMaterial({ map: caneSeat, roughness: 0.75 }),
    rope: new THREE.MeshStandardMaterial({ map: rope, roughness: 0.9, side: THREE.DoubleSide }),
    ropeCord: new THREE.MeshStandardMaterial({ color: '#4a4f52', roughness: 0.9 }),
    sofa: new THREE.MeshStandardMaterial({ map: T.fabricTexture('sofa', '#7d7f80'), roughness: 0.95 }),
    cushionLight: new THREE.MeshStandardMaterial({ map: T.fabricTexture('cushl', '#b8b2a5'), roughness: 0.95 }),
    cushionGrey: new THREE.MeshStandardMaterial({ map: T.fabricTexture('cushg', '#a6a8a6'), roughness: 0.95 }),
    pillow0: new THREE.MeshStandardMaterial({ map: T.pillowTexture(0), roughness: 0.95 }),
    pillow1: new THREE.MeshStandardMaterial({ map: T.pillowTexture(1), roughness: 0.95 }),
    concrete: new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.92 }),
    darkCeiling: new THREE.MeshStandardMaterial({ color: '#2b2d2e', roughness: 0.95 }),
    plaster: new THREE.MeshStandardMaterial({ color: '#cfd8d2', roughness: 0.9 }),
    frosted: new THREE.MeshPhysicalMaterial({
      color: '#eef3f0',
      roughness: 0.75,
      transmission: 0.7,
      thickness: 0.05,
      ior: 1.45,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    }),
    // cheaper frosted glass for low quality
    frostedLow: new THREE.MeshStandardMaterial({
      color: '#dfe8e4',
      roughness: 0.4,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#d8ece6',
      roughness: 0.05,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    lattice: new THREE.MeshStandardMaterial({
      color: '#5a2a14',
      alphaMap: lattice,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.55,
    }),
    metal: new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.4, metalness: 0.8 }),
    steel: new THREE.MeshStandardMaterial({ color: '#b9bcbf', roughness: 0.3, metalness: 0.9 }),
    blackMatte: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.6 }),
    whitePlastic: new THREE.MeshStandardMaterial({ color: '#f2f2f0', roughness: 0.35 }),
    grass: new THREE.MeshStandardMaterial({ color: '#5f8f3a', roughness: 0.95 }),
    soil: new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 1 }),
    rock: new THREE.MeshStandardMaterial({ color: '#b5a690', roughness: 0.85, flatShading: true }),
    moss: new THREE.MeshStandardMaterial({ color: '#4f7a2a', roughness: 1 }),
    bark: new THREE.MeshStandardMaterial({ map: T.barkTexture(), roughness: 0.95 }),
    leaf: new THREE.MeshStandardMaterial({
      map: T.leafTexture(),
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.7,
    }),
    led: new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1d6').multiplyScalar(3), toneMapped: false }),
    downlight: new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4e0').multiplyScalar(2.5), toneMapped: false }),
    logo: new THREE.MeshStandardMaterial({
      map: T.logoTexture(),
      transparent: true,
      roughness: 0.3,
      metalness: 0.7,
      emissive: new THREE.Color('#5a4220'),
      emissiveMap: T.logoTexture(),
    }),
    windowDay: new THREE.MeshBasicMaterial({ map: T.windowView(false), toneMapped: true }),
    windowNight: new THREE.MeshBasicMaterial({ map: T.windowView(true), toneMapped: true }),
    selection: new THREE.MeshBasicMaterial({ color: '#35e0a1', transparent: true, opacity: 0.35, depthWrite: false }),
    selectionRing: new THREE.MeshBasicMaterial({ color: '#35e0a1', toneMapped: false }),
  }
}

export function mats() {
  if (!M) M = build()
  return M
}
export type Mats = ReturnType<typeof build>
