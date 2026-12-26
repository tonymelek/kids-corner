import { letterOfDayIndex, type LetterDayView } from '../lib/coptic/letterDay.ts'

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

function setText(selector: string, value: string) {
  const el = root.querySelector(selector)
  if (el) el.textContent = value
}

function renderExamples(letter: LetterDayView) {
  const wrap = root.querySelector<HTMLElement>('[data-letter-examples]')
  const list = root.querySelector<HTMLElement>('[data-letter-example-list]')
  if (!wrap || !list) return

  wrap.hidden = letter.words.length === 0
  list.replaceChildren()

  const marks = new Set([letter.letter, letter.lowercase])
  for (const entry of letter.words) {
    const item = document.createElement('li')
    item.className = 'letter-day-example-item'

    const line = document.createElement('div')
    line.className = 'letter-day-example-line'

    const word = document.createElement('span')
    word.className = 'letter-day-example-word'
    word.lang = 'cop'
    for (const ch of entry.word) {
      if (marks.has(ch)) {
        const mark = document.createElement('span')
        mark.className = 'letter-day-word-mark'
        mark.textContent = ch
        word.appendChild(mark)
      } else {
        word.appendChild(document.createTextNode(ch))
      }
    }
    line.appendChild(word)

    if (entry.translit) {
      const translit = document.createElement('span')
      translit.className = 'letter-day-example-translit'
      translit.textContent = `(${entry.translit})`
      line.appendChild(translit)
    }

    const arrow = document.createElement('span')
    arrow.className = 'letter-day-example-arrow'
    arrow.setAttribute('aria-hidden', 'true')
    arrow.textContent = '-->'
    line.appendChild(arrow)

    const meaning = document.createElement('span')
    meaning.className = 'letter-day-example-meaning'
    meaning.textContent = entry.meaning
    line.appendChild(meaning)

    item.appendChild(line)
    list.appendChild(item)
  }
}

function applyLetter(letter: LetterDayView) {
  payload = {
    name: letter.name,
    speakText: letter.speakText,
    words: letter.words.map((entry) => ({ speak: entry.speak })),
  }

  setText('[data-letter-watermark]', letter.letter)
  setText('[data-letter-glyph]', letter.letter)
  setText('[data-letter-lower]', letter.lowercase)
  setText('[data-letter-name]', letter.name)
  setText('[data-letter-category]', letter.category)
  setText('[data-letter-sound]', `“${letter.sound}”`)
  setText('[data-letter-hint]', letter.hint)
  setText('[data-letter-pad-name]', letter.name)
  setText('[data-canvas-guide]', letter.letter)

  const speakBtn = root.querySelector('[data-speak-letter]')
  if (speakBtn) speakBtn.setAttribute('aria-label', `Listen to ${letter.name}`)

  const canvas = root.querySelector('[data-trace-canvas]')
  if (canvas) canvas.setAttribute('aria-label', `Trace the letter ${letter.name}`)

  renderExamples(letter)
}

function applyLetterOfDay() {
  const raw = root.getAttribute('data-catalog')
  if (!raw) return false
  try {
    const catalog = JSON.parse(raw) as LetterDayView[]
    const letter = catalog[letterOfDayIndex(new Date(), catalog.length)]
    if (!letter) return false
    applyLetter(letter)
    return true
  } catch {
    return false
  }
}

export function bootLetterDay(el: HTMLElement | null) {
  if (!el) return
  root = el
  if (!applyLetterOfDay()) return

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