import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Raycaster,
  RepeatWrapping,
  RingGeometry,
  Scene,
  Spherical,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { resolvePartKey, type PartKey } from './content'
import {
  buildCrumbMaps,
  buildQurbanaSeal,
  sampleHeight,
  vn,
} from './qurbanaSeal'

export type OrbanaSceneApi = {
  dispose: () => void
  flip: () => void
  zoom: (dir: 1 | -1) => void
  setView: (preset: ViewPreset) => void
  resetView: () => void
  selectPart: (id: string) => void
  focusKey: (key: PartKey) => void
  startTour: (
    keys: PartKey[],
    onStep: (key: PartKey, index: number) => void,
    onDone: () => void,
  ) => void
  stopTour: () => void
  getState: () => { selected: string | null }
}

export type OrbanaSceneCallbacks = {
  onSelect: (partId: string, key: PartKey) => void
  onReady?: () => void
}

const TAU = Math.PI * 2
const LIFT = 0.28
const Rt = 0.94
const CAVITY_Y = 0.125
const sm = (t: number) => t * t * (3 - 2 * t)

type Focus = {
  /** Azimuth around Y (0 = front +Z, positive = right +X) */
  theta: number
  /** Polar angle from +Y (0 = straight down, PI/2 = horizon) */
  phi: number
  radius: number
  target: { x: number; y: number; z: number }
}

/** Well-framed three-quarter views so the full loaf and lifted plugs read cleanly */
const FOCUS: Record<PartKey, Focus> = {
  circle: {
    theta: 0.36,
    phi: 0.88,
    radius: 2.68,
    target: { x: 0, y: 0.12, z: 0 },
  },
  center: {
    theta: 0.42,
    phi: 0.84,
    radius: 1.75,
    target: { x: 0, y: 0.18, z: 0 },
  },
  apostles: {
    theta: 0.48,
    phi: 0.86,
    radius: 1.92,
    target: { x: 0.1, y: 0.16, z: 0.08 },
  },
  holes: {
    theta: 0.44,
    phi: 0.85,
    radius: 1.72,
    target: { x: 0.08, y: 0.16, z: 0 },
  },
  inscription: {
    theta: 0.32,
    phi: 0.82,
    radius: 2.2,
    target: { x: 0, y: 0.14, z: 0.08 },
  },
}

export type ViewPreset = 'top' | 'angled' | 'close'

type LiftPiece = {
  mesh: Mesh
  partId: string
  key: PartKey
  restY: number
  targetY: number
}

type CutRegion =
  | {
      kind: 'square'
      cx: number
      cz: number
      half: number
      partId: string
      key: PartKey
    }
  | {
      kind: 'circle'
      cx: number
      cz: number
      radius: number
      partId: string
      key: PartKey
    }
  | {
      kind: 'ring'
      rInner: number
      rOuter: number
      partId: string
      key: PartKey
    }

function pieceMatches(piece: LiftPiece, id: string | null): boolean {
  if (!id) return false
  if (piece.partId === id) return true
  if (id === 'apostles' && piece.key === 'apostles') return true
  if (id === 'holes' && piece.key === 'holes') return true
  if (id === 'inscription' && piece.key === 'inscription') return true
  if (id === 'center' && piece.key === 'center') return true
  return false
}

function inRegion(x: number, z: number, r: CutRegion, pad = 0): boolean {
  if (r.kind === 'square') {
    return (
      Math.abs(x - r.cx) <= r.half + pad && Math.abs(z - r.cz) <= r.half + pad
    )
  }
  if (r.kind === 'ring') {
    const d = Math.hypot(x, z)
    return d >= r.rInner - pad && d <= r.rOuter + pad
  }
  const dx = x - r.cx
  const dz = z - r.cz
  return dx * dx + dz * dz <= (r.radius + pad) * (r.radius + pad)
}

function focusToPos(f: Focus): Vector3 {
  const s = new Spherical(f.radius, f.phi, f.theta)
  return new Vector3()
    .setFromSpherical(s)
    .add(new Vector3(f.target.x, f.target.y, f.target.z))
}

function makeCanvasTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeat = false,
): CanvasTexture {
  const tex = new CanvasTexture(canvas)
  if (isColor) tex.colorSpace = SRGBColorSpace
  tex.anisotropy = anisotropy
  if (repeat) {
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
  }
  tex.needsUpdate = true
  return tex
}

function buildWoodCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#332012'
  g.fillRect(0, 0, 256, 256)
  for (let k = 0; k < 160; k++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '18,10,5' : '82,52,28'},${0.07 + Math.random() * 0.1})`
    g.fillRect(0, Math.random() * 256, 256, 1 + Math.random() * 3.5)
  }
  return c
}

function buildLinenCanvas(): HTMLCanvasElement {
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const cx = S / 2
  const grad = g.createRadialGradient(cx, cx, S * 0.08, cx, cx, S * 0.5)
  grad.addColorStop(0, '#f4ebd8')
  grad.addColorStop(0.84, '#e5d6b8')
  grad.addColorStop(0.91, '#c8a256')
  grad.addColorStop(0.95, '#e8dcc2')
  grad.addColorStop(1, '#d4c3a0')
  g.fillStyle = grad
  g.fillRect(0, 0, S, S)

  // Subtle woven linen cross-hatch
  g.fillStyle = 'rgba(130, 102, 62, 0.08)'
  for (let i = 0; i < S; i += 4) {
    g.fillRect(i, 0, 1, S)
    g.fillRect(0, i, S, 1)
  }
  return c
}

function buildSideCrustCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const g = c.getContext('2d')!
  const gr = g.createLinearGradient(0, 0, 0, 128)
  // v=1 (top of side) meets golden-amber top rim; v=0 (bottom) is darker toasted base
  gr.addColorStop(0, '#c28b46')
  gr.addColorStop(0.45, '#a86e30')
  gr.addColorStop(1, '#6e3f18')
  g.fillStyle = gr
  g.fillRect(0, 0, 256, 128)
  for (let k = 0; k < 1600; k++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '78,42,16' : '235,196,136'},${Math.random() * 0.18})`
    g.fillRect(
      Math.random() * 256,
      Math.random() * 128,
      1 + Math.random() * 2.5,
      1 + Math.random() * 1.8,
    )
  }
  return c
}

export function createOrbanaScene(
  container: HTMLElement,
  callbacks: OrbanaSceneCallbacks,
): OrbanaSceneApi {
  const renderer = new WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(
    Math.max(1, container.clientWidth),
    Math.max(1, container.clientHeight),
  )
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.outputColorSpace = SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap

  const canvas = renderer.domElement
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  canvas.style.display = 'block'
  canvas.style.outline = 'none'
  canvas.style.touchAction = 'none'
  container.appendChild(canvas)

  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy())

  const scene = new Scene()
  const bg = new Color(0x16110d)
  scene.background = bg
  scene.fog = new FogExp2(0x16110d, 0.055)

  const camera = new PerspectiveCamera(
    35,
    Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
    0.05,
    25,
  )
  camera.position.copy(focusToPos(FOCUS.circle))

  const controls = new OrbitControls(camera, canvas)
  controls.target.set(
    FOCUS.circle.target.x,
    FOCUS.circle.target.y,
    FOCUS.circle.target.z,
  )
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.enablePan = false
  controls.minDistance = 0.9
  controls.maxDistance = 5.5
  controls.minPolarAngle = 0.04
  controls.maxPolarAngle = Math.PI / 2 - 0.04
  controls.update()

  // Warm sanctuary lighting (no flat emissive wash!)
  const hemi = new HemisphereLight(0xfff4e2, 0x3b2615, 0.95)
  scene.add(hemi)

  const key = new DirectionalLight(0xffe9ca, 2.25)
  key.position.set(2.4, 3.8, 1.8)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.camera.near = 0.5
  key.shadow.camera.far = 10
  key.shadow.camera.left = -1.6
  key.shadow.camera.right = 1.6
  key.shadow.camera.top = 1.6
  key.shadow.camera.bottom = -1.6
  key.shadow.bias = -0.0005
  key.shadow.normalBias = 0.012
  scene.add(key)

  const rim = new DirectionalLight(0xcad9ff, 0.55)
  rim.position.set(-2.2, 1.8, -2.4)
  scene.add(rim)

  const bounce = new PointLight(0xffd7a0, 0.45, 5)
  bounce.position.set(0.6, 0.45, 1.5)
  scene.add(bounce)

  // Track resources for clean disposal
  const geometries: BufferGeometry[] = []
  const materials: MeshStandardMaterial[] = []
  const textures: CanvasTexture[] = []
  const trackGeo = <T extends BufferGeometry>(g: T) => {
    geometries.push(g)
    return g
  }
  const trackMat = (m: MeshStandardMaterial) => {
    materials.push(m)
    return m
  }
  const trackTex = (t: CanvasTexture) => {
    textures.push(t)
    return t
  }

  // Table + woven sanctuary linen mat
  const woodTex = trackTex(makeCanvasTex(buildWoodCanvas(), true, maxAniso, true))
  woodTex.repeat.set(5, 5)
  const tableGeo = trackGeo(new PlaneGeometry(18, 18))
  tableGeo.rotateX(-Math.PI / 2)
  const tableMat = trackMat(
    new MeshStandardMaterial({
      map: woodTex,
      roughness: 0.88,
      metalness: 0.0,
    }),
  )
  const table = new Mesh(tableGeo, tableMat)
  table.position.y = -0.004
  table.receiveShadow = true
  scene.add(table)

  const linenTex = trackTex(makeCanvasTex(buildLinenCanvas(), true, maxAniso))
  const linenGeo = trackGeo(new CircleGeometry(1.32, 64))
  linenGeo.rotateX(-Math.PI / 2)
  const linenMat = trackMat(
    new MeshStandardMaterial({
      map: linenTex,
      roughness: 0.94,
      metalness: 0.0,
    }),
  )
  const linen = new Mesh(linenGeo, linenMat)
  linen.position.y = -0.001
  linen.receiveShadow = true
  scene.add(linen)

  // Build procedural PBR seal & crumb maps
  const seal = buildQurbanaSeal(true)
  const {
    heightData: hd,
    colorCanvas,
    normalCanvas,
    roughnessCanvas,
    size: W,
    layout,
  } = seal
  const crumbMaps = buildCrumbMaps()

  const colTex = trackTex(makeCanvasTex(colorCanvas, true, maxAniso))
  const normTex = trackTex(makeCanvasTex(normalCanvas, false, maxAniso))
  const roughTex = trackTex(makeCanvasTex(roughnessCanvas, false, maxAniso))

  const sideTex = trackTex(makeCanvasTex(buildSideCrustCanvas(), true, maxAniso))
  const crumbColTex = trackTex(
    makeCanvasTex(crumbMaps.colorCanvas, true, maxAniso, true),
  )
  crumbColTex.repeat.set(2, 1.5)
  const crumbBumpTex = trackTex(
    makeCanvasTex(crumbMaps.bumpCanvas, false, maxAniso, true),
  )
  crumbBumpTex.repeat.set(2, 1.5)

  const topMat = trackMat(
    new MeshStandardMaterial({
      map: colTex,
      normalMap: normTex,
      normalScale: new Vector2(1.05, 1.05),
      roughnessMap: roughTex,
      roughness: 1.0,
      metalness: 0.0,
      side: DoubleSide,
    }),
  )

  const sideMat = trackMat(
    new MeshStandardMaterial({
      map: sideTex,
      bumpMap: crumbBumpTex,
      bumpScale: 0.004,
      roughness: 0.86,
      metalness: 0.0,
    }),
  )

  const crumbMat = trackMat(
    new MeshStandardMaterial({
      map: crumbColTex,
      bumpMap: crumbBumpTex,
      bumpScale: 0.009,
      roughness: 0.95,
      metalness: 0.0,
      side: DoubleSide,
    }),
  )

  const wob = (c: number, s: number) =>
    1 +
    0.022 * (vn(c * 2.2 + 5, s * 2.2 + 5) - 0.5) +
    0.008 * (vn(c * 9, s * 9) - 0.5)
  const g3 = (r: number) => Math.pow(Math.min(1, r / Rt), 3)

  const rBorderIn = 233 / 512
  const rBorderOut = 310 / 512

  const crumbY = (x: number, z: number) => {
    const r = Math.hypot(x, z)
    let y = 0.19 + 0.062 * (1 - (r / Rt) * (r / Rt))
    // Keep the Trisagion inscription band geometrically smooth (analytical border ridges only)
    // so Coptic glyphs never warp or turn wavy at shallow angles — the normal map renders crisp relief!
    if (r >= layout.trisagionInner - 0.004 && r <= layout.trisagionOuter + 0.004) {
      const dIn = (r - rBorderIn) / 0.014
      const dOut = (r - rBorderOut) / 0.016
      const borderH =
        76 + 132 * Math.max(Math.exp(-dIn * dIn), Math.exp(-dOut * dOut))
      y += ((borderH - 128) / 255) * 0.058
    } else {
      y += ((sampleHeight(hd, W, x, z) - 128) / 255) * 0.058
    }
    const lump = r > 0.66 ? 1 : 0.28
    const w = 1 - sm(Math.max(0, Math.min(1, (r - 0.8) / 0.14)))
    y +=
      ((vn(x * 2.5 + 7, z * 2.5) - 0.5) * 0.018 +
        (vn(x * 14, z * 14) - 0.5) * 0.003) *
      lump *
      w
    return y
  }

  const cuts: CutRegion[] = [
    {
      kind: 'square',
      cx: 0,
      cz: 0,
      half: layout.spadikonHalf * 0.97,
      partId: 'center',
      key: 'center',
    },
    ...layout.apostles.map(
      (a, i): CutRegion => ({
        kind: 'square',
        cx: a.x,
        cz: a.z,
        half: layout.apostleBox * 0.47,
        partId: `apostle${i}`,
        key: 'apostles',
      }),
    ),
    ...layout.holes.map(
      (h, i): CutRegion => ({
        kind: 'circle',
        cx: h.x,
        cz: h.z,
        radius: 0.036,
        partId: `hole${i}`,
        key: 'holes',
      }),
    ),
    {
      kind: 'ring',
      rInner: layout.trisagionInner,
      rOuter: layout.trisagionOuter,
      partId: 'inscription',
      key: 'inscription',
    },
  ]

  const loafRoot = new Group()
  scene.add(loafRoot)

  // Lightweight domed top mesh (80x160 = ~25.6k tris vs 168k previously)
  const nR = 80
  const nS = 160
  const topPos = new Float32Array((nR + 1) * nS * 3)
  const topUv = new Float32Array((nR + 1) * nS * 2)
  const topIdx = new Uint32Array(nR * nS * 6)
  for (let i = 0; i <= nR; i++) {
    const r = (Rt * i) / nR
    for (let j = 0; j < nS; j++) {
      const th = (j / nS) * TAU
      const c = Math.cos(th)
      const s = Math.sin(th)
      const f = 1 + (wob(c, s) - 1) * g3(r)
      const x = r * c * f
      const z = r * s * f
      const k = i * nS + j
      let y = crumbY(x, z)
      if (cuts.some((reg) => inRegion(x, z, reg))) y = Math.min(y, CAVITY_Y)
      topPos[k * 3] = x
      topPos[k * 3 + 1] = y
      topPos[k * 3 + 2] = z
      topUv[k * 2] = (x + 1) / 2
      topUv[k * 2 + 1] = (1 - z) / 2
    }
  }
  let q = 0
  for (let i = 0; i < nR; i++) {
    for (let j = 0; j < nS; j++) {
      const j2 = (j + 1) % nS
      const a = i * nS + j
      const b = (i + 1) * nS + j
      const c = i * nS + j2
      const d = (i + 1) * nS + j2
      // Winding so normals point +Y in Three.js right-handed coordinates
      topIdx[q++] = a
      topIdx[q++] = c
      topIdx[q++] = b
      topIdx[q++] = c
      topIdx[q++] = d
      topIdx[q++] = b
    }
  }
  const topGeo = trackGeo(new BufferGeometry())
  topGeo.setAttribute('position', new BufferAttribute(topPos, 3))
  topGeo.setAttribute('uv', new BufferAttribute(topUv, 2))
  topGeo.setIndex(new BufferAttribute(topIdx, 1))
  topGeo.computeVertexNormals()
  const topMesh = new Mesh(topGeo, topMat)
  topMesh.castShadow = true
  topMesh.receiveShadow = true
  loafRoot.add(topMesh)

  // Side crust lathe (96 segments = ~4.6k tris vs ~26k previously)
  const profileCurve = new CatmullRomCurve3([
    new Vector3(0.88, 0, 0),
    new Vector3(0.95, 0.012, 0),
    new Vector3(0.99, 0.04, 0),
    new Vector3(1.0, 0.09, 0),
    new Vector3(0.995, 0.14, 0),
    new Vector3(0.975, 0.175, 0),
    new Vector3(0.94, 0.19, 0),
  ])
  const prof = [new Vector3(0, 0, 0), ...profileCurve.getPoints(24)]
  const nL = 96
  const np = prof.length
  const lp = new Float32Array(np * nL * 3)
  const lu = new Float32Array(np * nL * 2)
  const li = new Uint32Array((np - 1) * nL * 6)
  for (let k = 0; k < np; k++) {
    for (let j = 0; j < nL; j++) {
      const th = (j / nL) * TAU
      const c = Math.cos(th)
      const s = Math.sin(th)
      const r = prof[k]!.x
      const f = 1 + (wob(c, s) - 1) * g3(r)
      const v = k * nL + j
      lp[v * 3] = r * c * f
      lp[v * 3 + 1] =
        prof[k]!.y +
        (r > 0.8 ? (vn(c * 8 * r + 3, s * 8 * r) - 0.5) * 0.004 : 0)
      lp[v * 3 + 2] = r * s * f
      lu[v * 2] = 1 - Math.abs(th / Math.PI - 1)
      lu[v * 2 + 1] = k / (np - 1)
    }
  }
  q = 0
  for (let k = 0; k < np - 1; k++) {
    for (let j = 0; j < nL; j++) {
      const j2 = (j + 1) % nL
      const a = k * nL + j
      const b = (k + 1) * nL + j
      const c = k * nL + j2
      const d = (k + 1) * nL + j2
      // Outward-facing normals
      li[q++] = a
      li[q++] = b
      li[q++] = c
      li[q++] = c
      li[q++] = b
      li[q++] = d
    }
  }
  const sideGeo = trackGeo(new BufferGeometry())
  sideGeo.setAttribute('position', new BufferAttribute(lp, 3))
  sideGeo.setAttribute('uv', new BufferAttribute(lu, 2))
  sideGeo.setIndex(new BufferAttribute(li, 1))
  sideGeo.computeVertexNormals()
  const sideMesh = new Mesh(sideGeo, sideMat)
  sideMesh.castShadow = true
  sideMesh.receiveShadow = true
  loafRoot.add(sideMesh)

  const pieces: LiftPiece[] = []
  const pickTargets: Mesh[] = []

  /** Solid bread plug with crust top (mat 0) + porous bread-crumb side walls & underside (mat 1) */
  const buildSquarePlug = (
    region: Extract<CutRegion, { kind: 'square' }>,
    segs: number,
  ) => {
    const { cx, cz, half, partId, key } = region
    const n = segs
    const positions: number[] = []
    const uvs: number[] = []
    const topIndices: number[] = []
    const crumbIndices: number[] = []

    const pushV = (x: number, y: number, z: number, u: number, v: number) => {
      positions.push(x, y, z)
      uvs.push(u, v)
      return positions.length / 3 - 1
    }

    // 1. Top crust grid (sealed surface UVs)
    const topGrid: number[] = []
    for (let iz = 0; iz <= n; iz++) {
      for (let ix = 0; ix <= n; ix++) {
        const x = cx + (-half + (ix / n) * 2 * half)
        const z = cz + (-half + (iz / n) * 2 * half)
        topGrid.push(pushV(x, crumbY(x, z), z, (x + 1) / 2, (1 - z) / 2))
      }
    }
    for (let iz = 0; iz < n; iz++) {
      for (let ix = 0; ix < n; ix++) {
        const a = topGrid[iz * (n + 1) + ix]!
        const b = topGrid[iz * (n + 1) + ix + 1]!
        const c = topGrid[(iz + 1) * (n + 1) + ix]!
        const d = topGrid[(iz + 1) * (n + 1) + ix + 1]!
        topIndices.push(a, c, b, b, c, d)
      }
    }

    // 2. Underside crumb floor
    const botY = CAVITY_Y - 0.002
    const b0 = pushV(cx - half, botY, cz - half, 0, 0)
    const b1 = pushV(cx + half, botY, cz - half, 1, 0)
    const b2 = pushV(cx - half, botY, cz + half, 0, 1)
    const b3 = pushV(cx + half, botY, cz + half, 1, 1)
    crumbIndices.push(b0, b1, b2, b1, b3, b2)

    // 3. Dedicated crumb side walls with clean planar wall UVs (no UV stretching!)
    const addWall = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      flip: boolean,
    ) => {
      for (let i = 0; i < n; i++) {
        const t0 = i / n
        const t1 = (i + 1) / n
        const ax = x0 + (x1 - x0) * t0
        const az = z0 + (z1 - z0) * t0
        const bx = x0 + (x1 - x0) * t1
        const bz = z0 + (z1 - z0) * t1
        const ay = crumbY(ax, az)
        const by = crumbY(bx, bz)
        const v0 = pushV(ax, ay, az, t0, 1)
        const v1 = pushV(bx, by, bz, t1, 1)
        const v2 = pushV(ax, botY, az, t0, 0)
        const v3 = pushV(bx, botY, bz, t1, 0)
        if (flip) {
          crumbIndices.push(v0, v1, v2, v1, v3, v2)
        } else {
          crumbIndices.push(v0, v2, v1, v1, v2, v3)
        }
      }
    }
    addWall(cx - half, cz - half, cx + half, cz - half, true) // -Z wall
    addWall(cx - half, cz + half, cx + half, cz + half, false) // +Z wall
    addWall(cx - half, cz - half, cx - half, cz + half, false) // -X wall
    addWall(cx + half, cz - half, cx + half, cz + half, true) // +X wall

    const allIndices = new Uint32Array(topIndices.length + crumbIndices.length)
    allIndices.set(topIndices, 0)
    allIndices.set(crumbIndices, topIndices.length)

    const geo = trackGeo(new BufferGeometry())
    geo.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(positions), 3),
    )
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
    geo.setIndex(new BufferAttribute(allIndices, 1))
    geo.addGroup(0, topIndices.length, 0)
    geo.addGroup(topIndices.length, crumbIndices.length, 1)
    geo.computeVertexNormals()

    const mesh = new Mesh(geo, [topMat, crumbMat])
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData = { part: partId }
    loafRoot.add(mesh)
    pickTargets.push(mesh)
    pieces.push({ mesh, partId, key, restY: 0, targetY: 0 })

    // Clean interior crumb floor + vertical walls inside cavity (hides polar-grid sawtooth)
    const lh = half * 1.01
    const linerGeo = trackGeo(new PlaneGeometry(lh * 2, lh * 2))
    linerGeo.rotateX(-Math.PI / 2)
    const liner = new Mesh(linerGeo, crumbMat)
    liner.position.set(cx, CAVITY_Y + 0.002, cz)
    liner.receiveShadow = true
    loafRoot.add(liner)

    const wallH = Math.max(0.06, crumbY(cx, cz) - CAVITY_Y - 0.012)
    const wallY = CAVITY_Y + wallH * 0.5
    const wallGeo = trackGeo(new PlaneGeometry(lh * 2, wallH))
    const wallDefs: [number, number, number][] = [
      [cx, cz - lh, 0],
      [cx, cz + lh, Math.PI],
      [cx - lh, cz, Math.PI / 2],
      [cx + lh, cz, -Math.PI / 2],
    ]
    for (const [wx, wz, ry] of wallDefs) {
      const wMesh = new Mesh(wallGeo, crumbMat)
      wMesh.position.set(wx, wallY, wz)
      wMesh.rotation.y = ry
      wMesh.receiveShadow = true
      loafRoot.add(wMesh)
    }
  }

  const buildCirclePlug = (
    region: Extract<CutRegion, { kind: 'circle' }>,
    segs = 16,
  ) => {
    const { cx, cz, radius, partId, key } = region
    const positions: number[] = []
    const uvs: number[] = []
    const topIndices: number[] = []
    const crumbIndices: number[] = []

    const pushV = (x: number, y: number, z: number, u: number, v: number) => {
      positions.push(x, y, z)
      uvs.push(u, v)
      return positions.length / 3 - 1
    }

    const botY = CAVITY_Y - 0.002
    const topC = pushV(cx, crumbY(cx, cz), cz, (cx + 1) / 2, (1 - cz) / 2)
    const topRing: number[] = []
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const x = cx + Math.cos(a) * radius
      const z = cz + Math.sin(a) * radius
      topRing.push(pushV(x, crumbY(x, z), z, (x + 1) / 2, (1 - z) / 2))
    }
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs
      topIndices.push(topC, topRing[j]!, topRing[i]!)
    }

    // Crumb cylinder wall + underside
    const botC = pushV(cx, botY, cz, 0.5, 0.5)
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs
      const t1 = (i + 1) / segs
      const a0 = t0 * TAU
      const a1 = t1 * TAU
      const x0 = cx + Math.cos(a0) * radius
      const z0 = cz + Math.sin(a0) * radius
      const x1 = cx + Math.cos(a1) * radius
      const z1 = cz + Math.sin(a1) * radius
      const wt0 = pushV(x0, crumbY(x0, z0), z0, t0, 1)
      const wt1 = pushV(x1, crumbY(x1, z1), z1, t1, 1)
      const wb0 = pushV(x0, botY, z0, t0, 0)
      const wb1 = pushV(x1, botY, z1, t1, 0)
      crumbIndices.push(wt0, wt1, wb0, wt1, wb1, wb0)
      crumbIndices.push(botC, wb0, wb1)
    }

    const allIndices = new Uint32Array(topIndices.length + crumbIndices.length)
    allIndices.set(topIndices, 0)
    allIndices.set(crumbIndices, topIndices.length)

    const geo = trackGeo(new BufferGeometry())
    geo.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(positions), 3),
    )
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
    geo.setIndex(new BufferAttribute(allIndices, 1))
    geo.addGroup(0, topIndices.length, 0)
    geo.addGroup(topIndices.length, crumbIndices.length, 1)
    geo.computeVertexNormals()

    const mesh = new Mesh(geo, [topMat, crumbMat])
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData = { part: partId }
    loafRoot.add(mesh)
    pickTargets.push(mesh)
    pieces.push({ mesh, partId, key, restY: 0, targetY: 0 })
  }

  const buildRingPlug = (
    region: Extract<CutRegion, { kind: 'ring' }>,
    segs = 96,
    radialSegs = 6,
  ) => {
    const { rInner, rOuter, partId, key } = region
    const positions: number[] = []
    const uvs: number[] = []
    const topIndices: number[] = []
    const crumbIndices: number[] = []

    const pushV = (x: number, y: number, z: number, u: number, v: number) => {
      positions.push(x, y, z)
      uvs.push(u, v)
      return positions.length / 3 - 1
    }

    const botY = CAVITY_Y - 0.002

    // 1. Top crust annulus (sealed Trisagion band UVs)
    const topRingGrid: number[] = []
    for (let ir = 0; ir <= radialSegs; ir++) {
      const r = rInner + ((rOuter - rInner) * ir) / radialSegs
      for (let j = 0; j < segs; j++) {
        const th = (j / segs) * TAU
        const x = Math.cos(th) * r
        const z = Math.sin(th) * r
        topRingGrid.push(pushV(x, crumbY(x, z), z, (x + 1) / 2, (1 - z) / 2))
      }
    }
    for (let ir = 0; ir < radialSegs; ir++) {
      for (let j = 0; j < segs; j++) {
        const j2 = (j + 1) % segs
        const a = ir * segs + j
        const b = (ir + 1) * segs + j
        const c = ir * segs + j2
        const d = (ir + 1) * segs + j2
        topIndices.push(
          topRingGrid[a]!,
          topRingGrid[c]!,
          topRingGrid[b]!,
          topRingGrid[c]!,
          topRingGrid[d]!,
          topRingGrid[b]!,
        )
      }
    }

    // 2. Underside crumb annulus
    const botIn: number[] = []
    const botOut: number[] = []
    for (let j = 0; j < segs; j++) {
      const th = (j / segs) * TAU
      const u = (j / segs) * 6
      botIn.push(pushV(Math.cos(th) * rInner, botY, Math.sin(th) * rInner, u, 0))
      botOut.push(pushV(Math.cos(th) * rOuter, botY, Math.sin(th) * rOuter, u, 1))
    }
    for (let j = 0; j < segs; j++) {
      const j2 = (j + 1) % segs
      crumbIndices.push(
        botIn[j]!,
        botOut[j]!,
        botIn[j2]!,
        botIn[j2]!,
        botOut[j]!,
        botOut[j2]!,
      )
    }

    // 3. Outer & inner vertical crumb walls with repeating horizontal UVs
    const addCylWall = (r: number, outward: boolean) => {
      const uScale = outward ? 8 : 6
      for (let j = 0; j < segs; j++) {
        const t0 = j / segs
        const t1 = (j + 1) / segs
        const a0 = t0 * TAU
        const a1 = t1 * TAU
        const x0 = Math.cos(a0) * r
        const z0 = Math.sin(a0) * r
        const x1 = Math.cos(a1) * r
        const z1 = Math.sin(a1) * r
        const vt0 = pushV(x0, crumbY(x0, z0), z0, t0 * uScale, 1)
        const vt1 = pushV(x1, crumbY(x1, z1), z1, t1 * uScale, 1)
        const vb0 = pushV(x0, botY, z0, t0 * uScale, 0)
        const vb1 = pushV(x1, botY, z1, t1 * uScale, 0)
        if (outward) {
          crumbIndices.push(vt0, vt1, vb0, vt1, vb1, vb0)
        } else {
          crumbIndices.push(vt0, vb0, vt1, vt1, vb0, vb1)
        }
      }
    }
    addCylWall(rOuter, true)
    addCylWall(rInner, false)

    const allIndices = new Uint32Array(topIndices.length + crumbIndices.length)
    allIndices.set(topIndices, 0)
    allIndices.set(crumbIndices, topIndices.length)

    const geo = trackGeo(new BufferGeometry())
    geo.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(positions), 3),
    )
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
    geo.setIndex(new BufferAttribute(allIndices, 1))
    geo.addGroup(0, topIndices.length, 0)
    geo.addGroup(topIndices.length, crumbIndices.length, 1)
    geo.computeVertexNormals()

    const mesh = new Mesh(geo, [topMat, crumbMat])
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData = { part: partId }
    loafRoot.add(mesh)
    pickTargets.push(mesh)
    pieces.push({ mesh, partId, key, restY: 0, targetY: 0 })

    // Clean crumb channel floor + inner/outer cavity walls inside the loaf
    const floorGeo = trackGeo(new RingGeometry(rInner * 0.995, rOuter * 1.005, segs))
    floorGeo.rotateX(-Math.PI / 2)
    const floorMesh = new Mesh(floorGeo, crumbMat)
    floorMesh.position.y = CAVITY_Y + 0.002
    floorMesh.receiveShadow = true
    loafRoot.add(floorMesh)

    const chH = Math.max(0.06, crumbY(rOuter, 0) - CAVITY_Y - 0.01)
    const chY = CAVITY_Y + chH * 0.5
    const outerWallGeo = trackGeo(
      new CylinderGeometry(rOuter * 1.004, rOuter * 1.004, chH, segs, 1, true),
    )
    const outerWall = new Mesh(outerWallGeo, crumbMat)
    outerWall.position.y = chY
    outerWall.receiveShadow = true
    loafRoot.add(outerWall)

    const innerWallGeo = trackGeo(
      new CylinderGeometry(rInner * 0.996, rInner * 0.996, chH, segs, 1, true),
    )
    const innerWall = new Mesh(innerWallGeo, crumbMat)
    innerWall.position.y = chY
    innerWall.receiveShadow = true
    loafRoot.add(innerWall)
  }

  for (const cut of cuts) {
    if (cut.kind === 'square') {
      buildSquarePlug(cut, cut.key === 'center' ? 14 : 8)
    } else if (cut.kind === 'ring') {
      buildRingPlug(cut)
    } else {
      buildCirclePlug(cut)
    }
  }

  // Camera animation & on-demand render scheduling (0% idle GPU!)
  let selected: string | null = null
  let tourTimer: number | null = null
  let rafId: number | null = null
  let disposed = false

  let camAnim: {
    fromTheta: number
    toTheta: number
    fromPhi: number
    toPhi: number
    fromR: number
    toR: number
    fromT: Vector3
    toT: Vector3
    t: number
  } | null = null

  const tmpOffset = new Vector3()
  const tmpSpherical = new Spherical()

  function scheduleRender() {
    if (disposed || rafId !== null) return
    rafId = window.requestAnimationFrame(tick)
  }

  function tick() {
    rafId = null
    if (disposed) return

    let keepGoing = false

    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + 0.045)
      const e = 1 - Math.pow(1 - camAnim.t, 3)
      const theta = camAnim.fromTheta + (camAnim.toTheta - camAnim.fromTheta) * e
      const phi = camAnim.fromPhi + (camAnim.toPhi - camAnim.fromPhi) * e
      const r = camAnim.fromR + (camAnim.toR - camAnim.fromR) * e
      controls.target.lerpVectors(camAnim.fromT, camAnim.toT, e)
      tmpSpherical.set(r, phi, theta)
      camera.position.setFromSpherical(tmpSpherical).add(controls.target)
      camera.lookAt(controls.target)
      if (camAnim.t >= 1) camAnim = null
      else keepGoing = true
    } else {
      // OrbitControls damping returns true while still settling
      if (controls.update()) keepGoing = true
    }

    for (const p of pieces) {
      const diff = p.targetY - p.mesh.position.y
      if (Math.abs(diff) > 0.0008) {
        p.mesh.position.y += diff * 0.16
        keepGoing = true
      } else if (p.mesh.position.y !== p.targetY) {
        p.mesh.position.y = p.targetY
      }
    }

    renderer.render(scene, camera)
    if (keepGoing) scheduleRender()
  }

  controls.addEventListener('change', scheduleRender)
  // Cancel programmed camera transition if the user grabs the controls
  controls.addEventListener('start', () => {
    camAnim = null
    scheduleRender()
  })

  function animateCamera(f: Focus) {
    tmpOffset.copy(camera.position).sub(controls.target)
    tmpSpherical.setFromVector3(tmpOffset)
    // Shortest angular path for theta
    let dTheta = f.theta - tmpSpherical.theta
    while (dTheta > Math.PI) dTheta -= TAU
    while (dTheta < -Math.PI) dTheta += TAU
    camAnim = {
      fromTheta: tmpSpherical.theta,
      toTheta: tmpSpherical.theta + dTheta,
      fromPhi: tmpSpherical.phi,
      toPhi: f.phi,
      fromR: tmpSpherical.radius,
      toR: f.radius,
      fromT: controls.target.clone(),
      toT: new Vector3(f.target.x, f.target.y, f.target.z),
      t: 0,
    }
    scheduleRender()
  }

  const VIEW: Record<ViewPreset, Focus> = {
    top: {
      theta: 0,
      phi: 0.08,
      radius: 3.35,
      target: { x: 0, y: 0.12, z: 0 },
    },
    angled: FOCUS.circle,
    close: {
      theta: 0.38,
      phi: 0.84,
      radius: 1.75,
      target: { x: 0, y: 0.16, z: 0 },
    },
  }

  function setView(preset: ViewPreset) {
    animateCamera(VIEW[preset])
  }

  function liftFor(id: string | null) {
    for (const p of pieces) {
      const on = pieceMatches(p, id)
      p.targetY = on ? p.restY + LIFT : p.restY
    }
    scheduleRender()
  }

  function focusKey(key: PartKey) {
    animateCamera(FOCUS[key])
    if (key === 'circle') {
      liftFor(null)
      selected = key
      return
    }
    liftFor(key)
    selected = key
  }

  function selectPart(id: string) {
    const key = resolvePartKey(id)
    if (key === 'circle') return
    selected = id
    liftFor(key)
    focusKey(key)
    callbacks.onSelect(id, key)
  }

  function flip() {
    animateCamera(FOCUS.circle)
  }

  function zoom(dir: 1 | -1) {
    tmpOffset.copy(camera.position).sub(controls.target)
    tmpSpherical.setFromVector3(tmpOffset)
    const nextR = Math.min(5.5, Math.max(0.9, tmpSpherical.radius - dir * 0.38))
    animateCamera({
      theta: tmpSpherical.theta,
      phi: tmpSpherical.phi,
      radius: nextR,
      target: {
        x: controls.target.x,
        y: controls.target.y,
        z: controls.target.z,
      },
    })
  }

  function stopTour() {
    if (tourTimer !== null) {
      window.clearTimeout(tourTimer)
      tourTimer = null
    }
  }

  function resetView() {
    stopTour()
    selected = null
    liftFor(null)
    animateCamera(FOCUS.circle)
  }

  function startTour(
    keys: PartKey[],
    onStep: (key: PartKey, index: number) => void,
    onDone: () => void,
  ) {
    stopTour()
    let i = 0
    const step = () => {
      if (i >= keys.length) {
        tourTimer = null
        onDone()
        return
      }
      const partKey = keys[i]!
      focusKey(partKey)
      onStep(partKey, i)
      i += 1
      tourTimer = window.setTimeout(step, 3000)
    }
    step()
  }

  // Pointer tap picking (ignores drags; uses radial band check for Trisagion — 0 extra meshes!)
  const raycaster = new Raycaster()
  const pointer = new Vector2()
  let downX = 0
  let downY = 0

  const onPointerDown = (e: PointerEvent) => {
    downX = e.clientX
    downY = e.clientY
  }

  const onPointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)

    const plugHits = raycaster.intersectObjects(pickTargets, false)
    if (plugHits.length > 0) {
      const part = plugHits[0]!.object.userData?.part as string | undefined
      if (part && part !== 'circle') {
        selectPart(part)
      }
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointerup', onPointerUp)

  const handleResize = () => {
    const w = Math.max(1, container.clientWidth)
    const h = Math.max(1, container.clientHeight)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    scheduleRender()
  }
  window.addEventListener('resize', handleResize)
  const ro = new ResizeObserver(handleResize)
  ro.observe(container)

  // Initial render
  renderer.render(scene, camera)
  callbacks.onReady?.()

  return {
    dispose: () => {
      disposed = true
      stopTour()
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      ro.disconnect()
      window.removeEventListener('resize', handleResize)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointerup', onPointerUp)
      controls.dispose()
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
      for (const t of textures) t.dispose()
      renderer.dispose()
      if (canvas.parentElement === container) container.removeChild(canvas)
    },
    flip,
    zoom,
    setView,
    resetView,
    selectPart,
    focusKey,
    startTour,
    stopTour,
    getState: () => ({ selected }),
  }
}
