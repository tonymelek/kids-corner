import {
  ACESFilmicToneMapping,
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Clock,
  Color,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Quaternion,
  Raycaster,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { resolvePartKey, type CenserPartKey } from './content'

export type CenserSceneApi = {
  dispose: () => void
  focusKey: (key: CenserPartKey) => void
  zoom: (dir: 1 | -1) => void
  resetView: () => void
  applyHeroPose: () => void
  toggleSwing: () => boolean
  stopSwing: () => void
  toggleSound: () => boolean
  getState: () => { swinging: boolean; sound: boolean; focus: CenserPartKey }
}

export type CenserSceneCallbacks = {
  onSelect: (key: CenserPartKey) => void
  onSwingChange?: (swinging: boolean) => void
  onSoundChange?: (sound: boolean) => void
}

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)

const FOCUS_DIST: Record<CenserPartKey, number> = {
  all: 12.6,
  chains: 4.7,
  bells: 1.45,
  dome: 3.9,
  bowl: 3.9,
  coal: 2.6,
  smoke: 5.5,
}

export function createCenserScene(
  container: HTMLElement,
  callbacks: CenserSceneCallbacks,
): CenserSceneApi {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  container.appendChild(renderer.domElement)

  const scene = new Scene()
  const cam = new PerspectiveCamera(40, 1, 0.05, 100)

  const disposables: Array<{ dispose: () => void }> = []
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item)
    return item
  }

  // Procedural reflections for warm gleaming brass against our Nile sanctuary backdrop
  const envScene = new Scene()
  envScene.background = new Color(0x28385c)
  const envLights: Array<[number, number, number, number]> = [
    [5, 4, 3, 0xfff2cf],
    [-6, 1, 2, 0xc89a66],
    [0, 7, -4, 0xffffff],
    [2, -5, 4, 0x775533],
    [-3, 3, -6, 0x8fb4f0],
  ]
  const envGeo = new SphereGeometry(1.8)
  const envMats: MeshBasicMaterial[] = []
  envLights.forEach(([x, y, z, color]) => {
    const mat = new MeshBasicMaterial({ color })
    envMats.push(mat)
    const m = new Mesh(envGeo, mat)
    m.position.set(x, y, z)
    envScene.add(m)
  })
  const pmrem = new PMREMGenerator(renderer)
  const envRT = track(pmrem.fromScene(envScene, 0.04))
  scene.environment = envRT.texture
  pmrem.dispose()
  envGeo.dispose()
  envMats.forEach((m) => m.dispose())

  const sun = new DirectionalLight(0xffe6ba, 2.4)
  sun.position.set(3, 5, 4)
  const rim = new DirectionalLight(0x9ec5ff, 0.9)
  rim.position.set(-4, 2, -4)
  scene.add(sun, rim, new AmbientLight(0x6d7fa8, 1.15))

  const brass = track(
    new MeshStandardMaterial({
      color: 0xe0b04e,
      metalness: 0.96,
      roughness: 0.24,
      side: DoubleSide,
    }),
  )

  const pivot = new Group()
  pivot.position.y = 3
  scene.add(pivot)

  function addMesh(
    g: BufferGeometry,
    m: Material,
    part: CenserPartKey,
    parent: Group = pivot,
  ) {
    const o = new Mesh(g, m)
    o.userData.part = part
    parent.add(o)
    return o
  }

  const lathe = (pts: Array<[number, number]>) =>
    track(
      new LatheGeometry(
        pts.map((a) => new Vector2(a[0], a[1])),
        48,
      ),
    )

  const ring = (
    r: number,
    t: number,
    y: number,
    part: CenserPartKey,
    parent: Group = pivot,
  ) => {
    const o = addMesh(track(new TorusGeometry(r, t, 10, 48)), brass, part, parent)
    o.rotation.x = Math.PI / 2
    o.position.y = y
    return o
  }

  const makeCanvasTex = (
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    if (ctx) draw(ctx)
    return track(new CanvasTexture(c))
  }

  // Lower bowl (womb of Saint Mary)
  const BY = -5.4
  const bowl = new Group()
  bowl.position.y = BY
  pivot.add(bowl)
  addMesh(
    lathe([
      [0, -1.35],
      [0.62, -1.35],
      [0.55, -1.25],
      [0.2, -1.1],
      [0.17, -0.92],
      [0.55, -0.82],
      [0.92, -0.5],
      [1.05, 0],
    ]),
    brass,
    'bowl',
    bowl,
  )
  ring(1.06, 0.06, 0, 'bowl', bowl)
  ring(0.84, 0.025, -0.6, 'bowl', bowl)
  ring(0.2, 0.05, -1, 'bowl', bowl)

  // Upper dome with cross-shaped openings (Heaven)
  const domeAlpha = makeCanvasTex(1024, 256, (ctx) => {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 1024, 256)
    ctx.fillStyle = '#000'
    for (let i = 0; i < 10; i++) {
      const u = i * 102.4 + 51
      ctx.fillRect(u - 7, 85, 14, 80)
      ctx.fillRect(u - 26, 105, 52, 14)
    }
  })
  const cutBrass = track(brass.clone())
  cutBrass.alphaMap = domeAlpha
  cutBrass.alphaTest = 0.5

  const lid = new Group()
  pivot.add(lid)
  addMesh(
    lathe([
      [1.04, 0],
      [1, 0.3],
      [0.85, 0.62],
      [0.55, 0.86],
      [0.22, 0.98],
      [0, 1],
    ]),
    cutBrass,
    'dome',
    lid,
  )
  ring(1.06, 0.055, 0.02, 'dome', lid)
  ring(0.99, 0.025, 0.32, 'dome', lid)

  const addBar = (w: number, h: number, y: number) => {
    const o = addMesh(track(new BoxGeometry(w, h, 0.07)), brass, 'dome', lid)
    o.position.y = y
  }
  addBar(0.08, 0.55, 1.25)
  addBar(0.34, 0.08, 1.34)

  // Top hanger where the chains join as one
  ring(0.3, 0.07, 0.05, 'chains').rotation.x = 0
  addMesh(
    lathe([
      [0, 0],
      [0.34, -0.34],
      [0.28, -0.4],
      [0, -0.26],
    ]),
    brass,
    'chains',
  ).position.y = -0.1

  // Coal, fire, and golden incense grains
  const emberTex = makeCanvasTex(256, 256, (g) => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 70; i++) {
      let x = Math.random() * 256
      let y = Math.random() * 256
      g.strokeStyle = i % 3 ? '#d81500' : '#ff4d00'
      g.lineWidth = 1 + Math.random() * 7
      g.beginPath()
      g.moveTo(x, y)
      for (let k = 0; k < 4; k++) {
        x += Math.random() * 60 - 30
        y += Math.random() * 60 - 30
        g.lineTo(x, y)
      }
      g.stroke()
    }
  })

  const coals: Array<Mesh<DodecahedronGeometry, MeshStandardMaterial>> = []
  const coalGroup = new Group()
  bowl.add(coalGroup)
  for (let i = 0; i < 14; i++) {
    const m = track(
      new MeshStandardMaterial({
        color: 0x0b0808,
        roughness: 1,
        emissive: 0xffffff,
        emissiveMap: emberTex,
        envMapIntensity: 0.12,
        flatShading: true,
      }),
    )
    const g = track(new DodecahedronGeometry(0.17 + Math.random() * 0.1))
    const o = addMesh(g, m, 'coal', coalGroup) as Mesh<
      DodecahedronGeometry,
      MeshStandardMaterial
    >
    const a = i * 2.4
    const r = 0.18 * Math.sqrt(i)
    o.position.set(Math.cos(a) * r, -0.34 + Math.random() * 0.16, Math.sin(a) * r)
    o.rotation.set(i, i * 2, i * 3)
    coals.push(o)
  }

  const incenseGeo = track(new OctahedronGeometry(0.036))
  const incenseMat = track(
    new MeshStandardMaterial({
      color: 0xf4cb7c,
      roughness: 0.38,
      emissive: 0x4d2600,
    }),
  )
  for (let i = 0; i < 35; i++) {
    const o = addMesh(incenseGeo, incenseMat, 'coal', coalGroup)
    o.position.set(
      (Math.random() - 0.5) * 0.8,
      -0.1 + Math.random() * 0.08,
      (Math.random() - 0.5) * 0.8,
    )
  }

  const fire = new PointLight(0xff2b00, 3.2, 4, 1.4)
  fire.position.y = 0.12
  bowl.add(fire)

  // Chains and 12 slotted bells
  const slotAlpha = makeCanvasTex(256, 128, (g) => {
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 256, 128)
    g.fillStyle = '#000'
    for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 12, 72, 40, 34)
  })
  const slotBrass = track(brass.clone())
  slotBrass.alphaMap = slotAlpha
  slotBrass.alphaTest = 0.5

  const bellGeo = track(new SphereGeometry(0.16, 32, 20))
  const peaGeo = track(new SphereGeometry(0.065, 16, 12))
  const peaMat = track(
    new MeshStandardMaterial({
      color: 0xfff1c0,
      metalness: 0.8,
      roughness: 0.3,
    }),
  )
  const peas: Mesh[] = []

  const linkGeo = track(new TorusGeometry(0.075, 0.019, 6, 14))
  linkGeo.scale(0.75, 1.2, 1)

  const chains = [0, 1, 2, 3].map((i) => ({
    i,
    links: Array.from({ length: i < 3 ? 52 : 36 }, () =>
      addMesh(linkGeo, brass, 'chains'),
    ),
    bells: [0.24, 0.47, 0.7].map((f) => {
      const g = new Group()
      pivot.add(g)
      addMesh(bellGeo, slotBrass, 'bells', g).position.y = -0.2
      ring(0.17, 0.012, -0.2, 'bells', g)
      ring(0.045, 0.015, -0.01, 'bells', g).rotation.x = 0
      const b = addMesh(peaGeo, peaMat, 'bells', g)
      b.position.y = -0.29
      peas.push(b)
      g.userData.f = f + (i % 3) * 0.04
      return g
    }),
  }))

  const UP = V(0, 1, 0)
  const q = new Quaternion()
  function layChains() {
    lid.position.y = BY + 1
    chains.forEach((ch) => {
      const a = (ch.i * Math.PI * 2) / 3 + 0.5
      const at = (r: number, y: number) => V(Math.cos(a) * r, y, Math.sin(a) * r)
      const pts =
        ch.i < 3
          ? [at(0.16, -0.45), at(1.14, lid.position.y + 0.04), at(1.1, BY)]
          : [V(0, -0.4), V(0, lid.position.y + 1.55)]
      const lens = pts.slice(1).map((p, k) => p.distanceTo(pts[k]))
      const total = lens.reduce((s, l) => s + l, 0)
      const point = (f: number) => {
        let d = f * total
        let k = 0
        while (d > lens[k] && k < lens.length - 1) d -= lens[k++]
        return {
          p: pts[k].clone().lerp(pts[k + 1], d / lens[k]),
          dir: pts[k + 1].clone().sub(pts[k]).normalize(),
        }
      }
      ch.links.forEach((o, n) => {
        const s = point((n + 0.5) / ch.links.length)
        o.position.copy(s.p)
        o.quaternion
          .setFromUnitVectors(UP, s.dir)
          .multiply(q.setFromAxisAngle(UP, (n % 2) * (Math.PI / 2)))
      })
      ch.bells.forEach((b) => {
        const p = point(b.userData.f as number).p
        b.position.copy(p)
        if (ch.i < 3) b.position.add(at(0.17, 0))
      })
    })
  }
  layChains()

  // Rising incense smoke
  const smokeTex = makeCanvasTex(64, 64, (s) => {
    const gr = s.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(255, 252, 245, 0.62)')
    gr.addColorStop(1, 'rgba(255, 252, 245, 0)')
    s.fillStyle = gr
    s.fillRect(0, 0, 64, 64)
  })
  const smoke = Array.from({ length: 70 }, (_, i) => {
    const mat = track(
      new SpriteMaterial({
        map: smokeTex,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    )
    const p = new Sprite(mat)
    p.userData.age = (i / 70) * 4
    scene.add(p)
    return p
  })

  // Camera & swing state
  let swinging = false
  let focus: CenserPartKey = 'all'
  let yaw = 0.5
  let pitch = 0.12
  let dist = 12.6
  let distTo = 12.6
  const look = V(0, 0, 0)

  let held = false
  let ax = 0
  let az = 0
  let vx = 0
  let vz = 0
  let audio: AudioContext | null = null
  let sound = false
  let lastVz = 0

  function setSwinging(next: boolean) {
    if (swinging === next) return
    swinging = next
    callbacks.onSwingChange?.(swinging)
  }

  function stopSwingInternal() {
    setSwinging(false)
    ax = 0
    az = 0
    vx = 0
    vz = 0
  }

  function chime(v: number) {
    if (!sound || !audio) return
    const t = audio.currentTime
    for (let i = 0; i < 7; i++) {
      const o = audio.createOscillator()
      const g = audio.createGain()
      const s = t + Math.random() * 0.2
      o.frequency.value = 2100 + Math.random() * 2200
      g.gain.setValueAtTime(0.03 * v, s)
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.5)
      o.connect(g).connect(audio.destination)
      o.start(s)
      o.stop(s + 0.55)
    }
  }

  function focusKey(key: CenserPartKey) {
    focus = key
    distTo = FOCUS_DIST[key]
    if (key === 'coal') pitch = 0.52
    else if (pitch > 0.4) pitch = 0.15
    if (key !== 'all' && key !== 'smoke') stopSwingInternal()
  }

  function wideView() {
    focus = 'all'
    pitch = 0.12
    distTo = 12.6
  }

  function target(): Vector3 {
    if (focus === 'all') return V(0, -0.38, 0)
    if (focus === 'chains') return pivot.localToWorld(V(0, -1.9, 0))
    if (focus === 'bells') {
      return chains[0].bells[1].getWorldPosition(V()).add(V(0, -0.2, 0))
    }
    if (focus === 'dome') return lid.localToWorld(V(0, 0.58, 0))
    if (focus === 'smoke') return bowl.localToWorld(V(0, 1.4, 0))
    if (focus === 'coal') return bowl.localToWorld(V(0, -0.18, 0))
    return bowl.localToWorld(V(0, -0.45, 0))
  }

  function zoomFactor(f: number) {
    distTo = MathUtils.clamp(distTo * f, 0.9, 16)
  }

  // Pointer & wheel interaction
  const ptr = new Map<number, PointerEvent>()
  const ray = new Raycaster()
  const ndc = new Vector2()
  let start: { x: number; y: number; part: CenserPartKey | null } | null = null
  let pinch = 0

  function hitPart(e: PointerEvent): CenserPartKey | null {
    const r = renderer.domElement.getBoundingClientRect()
    ndc.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      1 - ((e.clientY - r.top) / r.height) * 2,
    )
    ray.setFromCamera(ndc, cam)
    const h = ray.intersectObject(pivot, true)[0]
    const raw = h?.object?.userData?.part
    return typeof raw === 'string' ? resolvePartKey(raw) : null
  }

  const onPointerDown = (e: PointerEvent) => {
    try {
      container.setPointerCapture(e.pointerId)
    } catch {
      // ignore if capture is unavailable
    }
    ptr.set(e.pointerId, e)
    if (ptr.size === 1) {
      start = { x: e.clientX, y: e.clientY, part: hitPart(e) }
      held = !!start.part
    } else {
      held = false
      pinch = 0
    }
  }

  const onPointerMove = (e: PointerEvent) => {
    const prev = ptr.get(e.pointerId)
    if (!prev) return
    ptr.set(e.pointerId, e)
    if (ptr.size > 1) {
      const [a, b] = [...ptr.values()]
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      if (pinch) zoomFactor(pinch / d)
      pinch = d
      return
    }
    const dx = e.clientX - prev.clientX
    const dy = e.clientY - prev.clientY
    if (held && start) {
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return
      if (focus !== 'all' || distTo < 12.2) wideView()
      const c = Math.cos(yaw)
      const n = Math.sin(yaw)
      const k = 0.005
      az = MathUtils.clamp(az + (c * dx + n * dy) * k, -1, 1)
      ax = MathUtils.clamp(ax + (n * dx - c * dy) * k, -1, 1)
      vx = 0
      vz = 0
    } else {
      yaw -= dx * 0.008
      pitch = MathUtils.clamp(pitch + dy * 0.006, -0.5, 1.3)
    }
  }

  const onPointerUp = (e: PointerEvent) => {
    ptr.delete(e.pointerId)
    if (
      start &&
      start.part &&
      Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6
    ) {
      focusKey(start.part)
      callbacks.onSelect(start.part)
    }
    held = false
    pinch = 0
  }

  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    zoomFactor(Math.exp(e.deltaY * 0.0012))
  }

  container.addEventListener('pointerdown', onPointerDown)
  container.addEventListener('pointermove', onPointerMove)
  container.addEventListener('pointerup', onPointerUp)
  container.addEventListener('pointercancel', onPointerUp)
  container.addEventListener('wheel', onWheel, { passive: false })

  const resize = () => {
    const w = Math.max(1, container.clientWidth)
    const h = Math.max(1, container.clientHeight)
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(container)
  resize()

  const clock = new Clock()
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.04)
    const t = clock.elapsedTime
    const ease = 1 - Math.exp(-5 * dt)

    if (!held) {
      const w = 5
      const d = swinging ? 0.05 : 0.25
      vx += (-w * Math.sin(ax) - d * vx) * dt
      vz += (-w * Math.sin(az) - d * vz) * dt
      if (swinging && Math.hypot(az, vz / 2.2) < 0.6) {
        vz += Math.sign(vz || 1) * 0.6 * dt
      }
      ax += vx * dt
      az += vz * dt
    }

    pivot.rotation.set(ax, 0, az)
    peas.forEach((b, i) => {
      b.position.x = Math.max(-0.07, Math.min(0.07, Math.sin(t * 13 + i) * vz * 0.07))
    })
    if (lastVz * vz < 0 && Math.abs(az) > 0.08) {
      chime(Math.min(1, Math.abs(az) * 2))
    }
    lastVz = vz
    pivot.updateMatrixWorld(true)

    coals.forEach((o, i) => {
      o.material.emissiveIntensity =
        0.95 + 0.45 * Math.sin(t * 3 + i * 1.7) * Math.sin(t * 1.3 + i)
    })
    fire.intensity = 3.1 + Math.sin(t * 9) * 0.7

    const src = bowl.localToWorld(V(0, 0, 0))
    const smokeStrength =
      focus === 'coal' ? 0.2 : focus === 'smoke' ? 0.52 : 0.38
    smoke.forEach((p) => {
      const u = p.userData as { age: number; o?: Vector3 }
      u.age += dt
      if (u.age > 4 || !u.o) {
        u.age %= 4
        u.o = src
          .clone()
          .add(V((Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 0.8))
      }
      const a = u.age
      p.position.set(
        u.o.x + Math.sin(a * 2 + u.o.x * 9) * a * 0.14,
        u.o.y + a * 0.9,
        u.o.z + Math.cos(a * 1.7 + u.o.z * 9) * a * 0.14,
      )
      p.scale.setScalar(0.22 + a * 0.42)
      p.material.opacity = Math.min(a * 2, 1) * (1 - a / 4) * smokeStrength
    })

    look.lerp(target(), ease)
    dist += (distTo - dist) * ease

    // Keep the whole censer comfortably framed on narrow viewports
    const d = dist * (focus === 'all' ? Math.max(1, 0.82 / cam.aspect) : 1)
    cam.position
      .set(
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      )
      .multiplyScalar(d)
      .add(look)
    cam.lookAt(look)
    renderer.render(scene, cam)
  })

  return {
    dispose() {
      renderer.setAnimationLoop(null)
      ro.disconnect()
      container.removeEventListener('pointerdown', onPointerDown)
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerup', onPointerUp)
      container.removeEventListener('pointercancel', onPointerUp)
      container.removeEventListener('wheel', onWheel)
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
      renderer.domElement.remove()
      if (audio) {
        void audio.close().catch(() => undefined)
        audio = null
      }
    },
    focusKey,
    zoom(dir) {
      zoomFactor(dir > 0 ? 0.82 : 1.22)
    },
    resetView() {
      focus = 'all'
      yaw = 0.5
      pitch = 0.12
      distTo = FOCUS_DIST.all
    },
    applyHeroPose() {
      stopSwingInternal()
      focus = 'all'
      yaw = 0.44
      pitch = 0.13
      dist = distTo = 13.1
      look.set(0, -0.38, 0)
      ax = 0.09
      az = 0.04
      vx = 0
      vz = 0
    },
    toggleSwing() {
      if (!swinging) wideView()
      setSwinging(!swinging)
      if (swinging && Math.abs(vz) < 0.1) vz = 0.7
      return swinging
    },
    stopSwing: stopSwingInternal,
    toggleSound() {
      sound = !sound
      if (sound) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext
        audio = audio || new AudioCtor()
        void audio.resume()
        chime(0.6)
      }
      callbacks.onSoundChange?.(sound)
      return sound
    },
    getState() {
      return { swinging, sound, focus }
    },
  }
}
