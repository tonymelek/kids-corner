/**
 * Procedural Coptic Orbana seal maps (albedo, tangent-space normal, roughness)
 * plus a porous white bread-crumb texture for lifted plug walls & cavities.
 */

const TAU = Math.PI * 2

const h2 = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

const sm = (t: number) => t * t * (3 - 2 * t)

export function vn(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = sm(x - xi)
  const v = sm(y - yi)
  const a = h2(xi, yi)
  const b = h2(xi + 1, yi)
  const c = h2(xi, yi + 1)
  const d = h2(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function cv(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

export type SealLayout = {
  spadikonHalf: number
  apostleBox: number
  trisagionInner: number
  trisagionOuter: number
  holes: { x: number; z: number }[]
  apostles: { x: number; z: number }[]
}

export type SealMaps = {
  heightData: Uint8ClampedArray
  colorCanvas: HTMLCanvasElement
  normalCanvas: HTMLCanvasElement
  roughnessCanvas: HTMLCanvasElement
  size: number
  layout: SealLayout
}

export function sampleHeight(
  hd: Uint8ClampedArray,
  size: number,
  x: number,
  z: number,
): number {
  const W = size
  const fx = Math.max(0, Math.min(W - 1, ((x + 1) / 2) * (W - 1)))
  const fy = Math.max(0, Math.min(W - 1, ((z + 1) / 2) * (W - 1)))
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const x1 = Math.min(W - 1, x0 + 1)
  const y1 = Math.min(W - 1, y0 + 1)
  const u = fx - x0
  const v = fy - y0
  const h00 = hd[(y0 * W + x0) * 4]!
  const h10 = hd[(y0 * W + x1) * 4]!
  const h01 = hd[(y1 * W + x0) * 4]!
  const h11 = hd[(y1 * W + x1) * 4]!
  return (
    h00 * (1 - u) * (1 - v) +
    h10 * u * (1 - v) +
    h01 * (1 - u) * v +
    h11 * u * v
  )
}

function toLocal(px: number, py: number, C: number) {
  return {
    x: (px - C) / C,
    z: (py - C) / C,
  }
}

export function buildQurbanaSeal(baked = true): SealMaps {
  // 768x768 gives crisp Coptic lettering & normal relief with ~44% fewer pixels than 1024^2
  const W = 768
  const C = W / 2
  const S = W / 1024 // scale factor from 1024 reference coords

  const hRaw = cv(W, W)
  const hg = hRaw.getContext('2d')!

  // Base loaf height + stamped circular depression
  hg.fillStyle = 'rgb(128,128,128)'
  hg.fillRect(0, 0, W, W)
  hg.fillStyle = 'rgb(76,76,76)'
  hg.beginPath()
  hg.arc(C, C, 322 * S, 0, TAU)
  hg.fill()

  const RAISE = 'rgb(218,218,218)'
  hg.strokeStyle = RAISE
  hg.fillStyle = RAISE
  hg.lineWidth = 9 * S
  hg.beginPath()
  hg.arc(C, C, 310 * S, 0, TAU)
  hg.stroke()
  hg.lineWidth = 6 * S
  hg.beginPath()
  hg.arc(C, C, 233 * S, 0, TAU)
  hg.stroke()

  const paintCross = (
    x: number,
    y: number,
    L: number,
    w: number,
    f: number,
  ) => {
    const cap = 8 * S
    hg.fillRect(x - w / 2, y - L, w, 2 * L)
    hg.fillRect(x - L, y - w / 2, 2 * L, w)
    hg.fillRect(x - f, y - L, 2 * f, cap)
    hg.fillRect(x - f, y + L - cap, 2 * f, cap)
    hg.fillRect(x - L, y - f, cap, 2 * f)
    hg.fillRect(x + L - cap, y - f, cap, 2 * f)
  }

  // Trisagion inscription in traditional Coptic font
  const txt = 'ⲀⲄⲒⲞⲤ ⲞⲐⲈⲞⲤ ⲀⲄⲒⲞⲤ ⲒⲤⲬⲨⲢⲞⲤ ⲀⲄⲒⲞⲤ ⲀⲐⲀⲚⲀⲦⲞⲤ '
  hg.font = `${Math.round(48 * S)}px "CopticLiturgical","Noto Sans Coptic","Antinoou",serif`
  hg.lineWidth = 2.0 * S
  hg.textAlign = 'center'
  hg.textBaseline = 'middle'
  for (let i = 0; i < txt.length; i++) {
    hg.save()
    hg.translate(C, C)
    hg.rotate((i * TAU) / txt.length)
    hg.translate(0, -268 * S)
    hg.fillText(txt[i]!, 0, 0)
    hg.strokeText(txt[i]!, 0, 0)
    hg.restore()
  }

  // Rounded square apostle cell with inset cross
  const cell = (x: number, y: number, s: number) => {
    const r = 10 * S
    const h = s / 2
    hg.beginPath()
    hg.moveTo(x - h + r, y - h)
    hg.arcTo(x + h, y - h, x + h, y + h, r)
    hg.arcTo(x + h, y + h, x - h, y + h, r)
    hg.arcTo(x - h, y + h, x - h, y - h, r)
    hg.arcTo(x - h, y - h, x + h, y - h, r)
    hg.closePath()
    hg.fillStyle = RAISE
    hg.fill()
    hg.fillStyle = 'rgb(92,92,92)'
    const arm = 19 * S
    const thick = 7 * S
    hg.fillRect(x - thick / 2, y - arm, thick, arm * 2)
    hg.fillRect(x - arm, y - thick / 2, arm * 2, thick)
    hg.fillStyle = RAISE
  }

  // Twelve apostle cells in a square ring (4 per side, corners shared)
  const ra = 129 * S
  const cellSize = 58 * S
  const apostles: { x: number; z: number }[] = []
  for (let i = 0; i < 4; i++) {
    hg.save()
    hg.translate(C, C)
    hg.rotate((i * Math.PI) / 2)
    for (const t of [-ra, -ra / 3, ra / 3]) {
      cell(t, -ra, cellSize)
      const lx = t
      const ly = -ra
      const c = Math.cos((i * Math.PI) / 2)
      const s = Math.sin((i * Math.PI) / 2)
      const wx = C + lx * c - ly * s
      const wy = C + lx * s + ly * c
      apostles.push(toLocal(wx, wy, C))
    }
    hg.restore()
  }

  // Central Spadikon
  const spadHalf = 70 * S
  hg.fillStyle = 'rgb(176,176,176)'
  hg.fillRect(C - spadHalf, C - spadHalf, spadHalf * 2, spadHalf * 2)
  hg.lineWidth = 8 * S
  hg.strokeStyle = RAISE
  hg.strokeRect(C - spadHalf, C - spadHalf, spadHalf * 2, spadHalf * 2)
  hg.fillStyle = 'rgb(236,236,236)'
  paintCross(C, C, 48 * S, 24 * S, 17 * S)

  // Five wounds — soft-beveled pierced holes (3 right, 2 left of Spadikon)
  const holePx: [number, number, number][] = [
    [87 * S, -36 * S, 9.5 * S],
    [87 * S, 0, 9.5 * S],
    [87 * S, 36 * S, 9.5 * S],
    [-87 * S, -18 * S, 9.5 * S],
    [-87 * S, 18 * S, 9.5 * S],
  ]
  const holes: { x: number; z: number }[] = []
  for (const [dx, dy, rr] of holePx) {
    const cx = C + dx
    const cy = C + dy
    const grad = hg.createRadialGradient(cx, cy, rr * 0.25, cx, cy, rr * 1.35)
    grad.addColorStop(0, 'rgb(18,18,18)')
    grad.addColorStop(0.65, 'rgb(34,34,34)')
    grad.addColorStop(1, 'rgba(76,76,76,0)')
    hg.fillStyle = grad
    hg.beginPath()
    hg.arc(cx, cy, rr * 1.35, 0, TAU)
    hg.fill()
    holes.push(toLocal(cx, cy, C))
  }

  // Smooth bevel blur for organic baked dough relief
  const hBlur = cv(W, W)
  const bg = hBlur.getContext('2d')!
  try {
    bg.filter = `blur(${(2.0 * S).toFixed(2)}px)`
  } catch {
    /* ignore */
  }
  bg.drawImage(hRaw, 0, 0)
  const hd = bg.getImageData(0, 0, W, W).data

  // Build Albedo, Tangent-Space Normal, and Roughness maps in a single pass
  const colC = cv(W, W)
  const cg = colC.getContext('2d')!
  const colImg = cg.createImageData(W, W)
  const colOut = colImg.data

  const normC = cv(W, W)
  const ng = normC.getContext('2d')!
  const normImg = ng.createImageData(W, W)
  const normOut = normImg.data

  const roughC = cv(W, W)
  const rg = roughC.getContext('2d')!
  const roughImg = rg.createImageData(W, W)
  const roughOut = roughImg.data

  // Warm artisan baked bread palette
  const cream = baked ? [234, 206, 152] : [242, 224, 178]
  const gold = baked ? [180, 118, 52] : [206, 156, 84]
  const grooveTint = [138, 92, 46]
  const normalStrength = 3.2
  const invW = 1 / W

  for (let py = 0; py < W; py++) {
    const ym1 = py > 0 ? py - 1 : 0
    const yp1 = py < W - 1 ? py + 1 : W - 1
    const row = py * W
    const z = py * invW * 2 - 1

    for (let px = 0; px < W; px++) {
      const i = (row + px) * 4
      const x = px * invW * 2 - 1
      const r = Math.hypot(x, z)

      // Multi-octave organic crust mottling
      const n1 = vn(px * 0.028, py * 0.028)
      const n2 = vn(px * 0.11, py * 0.11)
      const n3 = vn(px * 0.36, py * 0.36)
      const grain = n1 * 0.5 + n2 * 0.3 + n3 * 0.2

      const rNorm = r < 0.94 ? r / 0.94 : 1
      const r3 = rNorm * rNorm * rNorm
      let toast = r3 * 0.72 + (grain - 0.5) * 0.28 + (vn(px * 0.0065 + 9, py * 0.0065) - 0.5) * 0.22
      if (toast < 0) toast = 0
      else if (toast > 1) toast = 1

      const hv = hd[i]! / 255

      // Sobel gradient for tangent-space normal map + local groove AO
      const xm1 = px > 0 ? px - 1 : 0
      const xp1 = px < W - 1 ? px + 1 : W - 1
      const tl = hd[(ym1 * W + xm1) * 4]! / 255
      const tc = hd[(ym1 * W + px) * 4]! / 255
      const tr = hd[(ym1 * W + xp1) * 4]! / 255
      const ml = hd[(row + xm1) * 4]! / 255
      const mr = hd[(row + xp1) * 4]! / 255
      const bl = hd[(yp1 * W + xm1) * 4]! / 255
      const bc = hd[(yp1 * W + px) * 4]! / 255
      const br = hd[(yp1 * W + xp1) * 4]! / 255

      // Add subtle micro-grain to normal so crust isn't plastic-smooth
      const microX = (n3 - 0.5) * 0.18
      const microY = (h2(px * 0.5, py * 0.5) - 0.5) * 0.14
      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * normalStrength + microX
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * normalStrength + microY
      const invLen = 1 / Math.hypot(dx, dy, 1)

      normOut[i] = ((-dx * invLen) * 0.5 + 0.5) * 255
      normOut[i + 1] = ((dy * invLen) * 0.5 + 0.5) * 255
      normOut[i + 2] = (invLen * 0.5 + 0.5) * 255
      normOut[i + 3] = 255

      // Cavity ambient occlusion + warm toasted ridge highlights
      const avgNb = (tl + tc + tr + ml + mr + bl + bc + br) * 0.125
      const concavity = Math.max(0, avgNb - hv)
      const ao = Math.max(0.55, 1 - concavity * 2.2)

      // Darken deeply recessed stamped seal grooves & pierced holes warmly (never pure black)
      const holeFactor = hv < 0.2 ? 0.48 + hv * 2.6 : 1
      const ridgeLift = hv > 0.7 ? (hv - 0.7) * 0.22 : 0
      const shade = (0.86 + 0.18 * hv + ridgeLift + (h2(px, py) - 0.5) * 0.035) * ao * holeFactor

      // Subtle warm brown tint in stamped valleys
      const valleyMix = Math.min(0.32, concavity * 2.6)
      for (let k = 0; k < 3; k++) {
        const base = cream[k]! + (gold[k]! - cream[k]!) * toast
        const mixed = base * (1 - valleyMix) + grooveTint[k]! * valleyMix
        colOut[i + k] = Math.max(0, Math.min(255, mixed * shade))
      }
      colOut[i + 3] = 255

      // Matte floury roughness (0.82-0.96), slightly smoother on toasted outer crust
      const roughVal = Math.max(
        0.72,
        Math.min(0.97, 0.91 - toast * 0.09 + (grain - 0.5) * 0.08 + concavity * 0.15),
      )
      const rv = roughVal * 255
      roughOut[i] = rv
      roughOut[i + 1] = rv
      roughOut[i + 2] = rv
      roughOut[i + 3] = 255
    }
  }

  cg.putImageData(colImg, 0, 0)
  ng.putImageData(normImg, 0, 0)
  rg.putImageData(roughImg, 0, 0)

  // Light artisan flour dusting & baked pores on albedo
  for (let k = 0; k < 550; k++) {
    const a = Math.random() * TAU
    const rr = Math.sqrt(Math.random()) * 0.92 * C
    cg.fillStyle =
      Math.random() < 0.55 ? 'rgba(135,84,36,0.18)' : 'rgba(255,248,232,0.16)'
    cg.beginPath()
    cg.arc(
      C + Math.cos(a) * rr,
      C + Math.sin(a) * rr,
      (0.8 + Math.random() * 1.9) * S,
      0,
      TAU,
    )
    cg.fill()
  }

  return {
    heightData: hd,
    colorCanvas: colC,
    normalCanvas: normC,
    roughnessCanvas: roughC,
    size: W,
    layout: {
      spadikonHalf: spadHalf / C,
      apostleBox: cellSize / C,
      trisagionInner: (228 * S) / C,
      trisagionOuter: (316 * S) / C,
      holes,
      apostles,
    },
  }
}

/** Soft porous white interior bread-crumb maps for lifted plug sides & cavities */
export function buildCrumbMaps(): {
  colorCanvas: HTMLCanvasElement
  bumpCanvas: HTMLCanvasElement
} {
  const S = 256
  const col = cv(S, S)
  const bump = cv(S, S)
  const cg = col.getContext('2d')!
  const bg = bump.getContext('2d')!

  const cImg = cg.createImageData(S, S)
  const bImg = bg.createImageData(S, S)
  const cd = cImg.data
  const bd = bImg.data

  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const i = (py * S + px) * 4
      const n1 = vn(px * 0.08, py * 0.08)
      const n2 = vn(px * 0.24 + 11, py * 0.24 + 5)
      const n3 = vn(px * 0.55 + 3, py * 0.55 + 17)
      // Cellular bread-pore look
      const pore = n2 * 0.55 + n3 * 0.45
      const cavity = pore < 0.38 ? (0.38 - pore) * 2.1 : 0
      const shade = Math.max(0.68, 0.96 + (n1 - 0.5) * 0.08 - cavity * 0.32)

      // Warm creamy off-white leavened crumb
      cd[i] = Math.min(255, 242 * shade)
      cd[i + 1] = Math.min(255, 226 * shade)
      cd[i + 2] = Math.min(255, 192 * shade)
      cd[i + 3] = 255

      const bv = Math.max(0, Math.min(255, (1 - cavity * 0.95) * 220 + (n3 - 0.5) * 40))
      bd[i] = bv
      bd[i + 1] = bv
      bd[i + 2] = bv
      bd[i + 3] = 255
    }
  }

  cg.putImageData(cImg, 0, 0)
  bg.putImageData(bImg, 0, 0)
  return { colorCanvas: col, bumpCanvas: bump }
}
