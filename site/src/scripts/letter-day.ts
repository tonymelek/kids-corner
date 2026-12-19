type Payload = {
  name: string
  speakText: string
  words: { speak: string }[]
}

function speak(text: string, trigger?: HTMLElement | null) {
  if (trigger) {
    trigger.classList.remove('letter-day-speaking')
    void trigger.offsetWidth
    trigger.classList.add('letter-day-speaking')
  }
  if (!('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-AU'
    utterance.rate = 0.9
    window.speechSynthesis.speak(utterance)
  } catch {
    /* ignore */
  }
}

let root: HTMLElement
let payload: Payload
let padOpen = false
let strokes: { x: number; y: number }[][] = []
let currentStroke: { x: number; y: number }[] = []
let drawing = false

function getCanvas() {
  return root.querySelector<HTMLCanvasElement>('[data-trace-canvas]')
}

function getCanvasPoint(
  canvas: HTMLCanvasElement,
  e: MouseEvent | TouchEvent,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect()
  const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
  const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
  return { x: clientX - rect.left, y: clientY - rect.top }
}

function redrawStrokes() {
  const canvas = getCanvas()
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const rect = canvas.getBoundingClientRect()
  ctx.clearRect(0, 0, rect.width, rect.height)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = getComputedStyle(root).getPropertyValue('--sun').trim() || '#ffc83d'
  ctx.lineWidth = 5
  for (const stroke of strokes) {
    if (stroke.length < 2) continue
    ctx.beginPath()
    ctx.moveTo(stroke[0].x, stroke[0].y)
    for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i].x, stroke[i].y)
    ctx.stroke()
  }
}

function resizeCanvas() {
  const canvas = getCanvas()
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const dpr = window.devicePixelRatio || 1
  canvas.width = rect.width * dpr
  canvas.height = rect.height * dpr
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  redrawStrokes()
}

function clearCanvas() {
  strokes = []
  currentStroke = []
  const canvas = getCanvas()
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const rect = canvas.getBoundingClientRect()
  ctx.clearRect(0, 0, rect.width, rect.height)
}

function bindCanvas() {
  const canvas = getCanvas()
  if (!canvas) return

  const onStart = (e: MouseEvent | TouchEvent) => {
    e.preventDefault()
    drawing = true
    currentStroke = [getCanvasPoint(canvas, e)]
    strokes.push(currentStroke)
  }
  const onMove = (e: MouseEvent | TouchEvent) => {
    if (!drawing) return
    e.preventDefault()
    currentStroke.push(getCanvasPoint(canvas, e))
    redrawStrokes()
  }
  const onEnd = () => {
    drawing = false
    currentStroke = []
  }

  canvas.addEventListener('mousedown', onStart)
  canvas.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onEnd)
  canvas.addEventListener('touchstart', onStart, { passive: false })
  canvas.addEventListener('touchmove', onMove, { passive: false })
  window.addEventListener('touchend', onEnd)
}

function setPadOpen(open: boolean) {
  padOpen = open
  const section = root.querySelector<HTMLElement>('[data-writing-pad]')
  const toggleLabel = root.querySelector<HTMLElement>('[data-pad-toggle-label]')
  if (section) section.classList.toggle('is-open', open)
  if (toggleLabel) toggleLabel.textContent = open ? 'Hide writing pad' : 'Practice writing'
  if (open) window.setTimeout(resizeCanvas, 60)
  else clearCanvas()
}

export function bootLetterDay(el: HTMLElement | null) {
  if (!el) return
  root = el
  const raw = el.getAttribute('data-payload')
  if (!raw) return
  try {
    payload = JSON.parse(raw) as Payload
  } catch {
    return
  }

  root.querySelector('[data-speak-letter]')?.addEventListener('click', (e) => {
    speak(payload.speakText, e.currentTarget as HTMLElement)
  })
  root.querySelector('[data-speak-sound]')?.addEventListener('click', (e) => {
    speak(payload.speakText, e.currentTarget as HTMLElement)
  })

  root.querySelectorAll<HTMLButtonElement>('[data-speak-word]').forEach((btn) => {
    btn.addEventListener('click', () => {
      speak(btn.dataset.speak ?? '', btn)
    })
  })

  root.querySelector('[data-pad-toggle]')?.addEventListener('click', () => setPadOpen(!padOpen))
  root.querySelector('[data-undo-stroke]')?.addEventListener('click', () => {
    strokes.pop()
    redrawStrokes()
  })
  root.querySelector('[data-clear-canvas]')?.addEventListener('click', clearCanvas)

  bindCanvas()
  window.addEventListener('resize', () => {
    if (padOpen) resizeCanvas()
  })
}