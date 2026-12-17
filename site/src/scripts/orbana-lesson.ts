import type { OrbanaSceneApi } from '../lib/orbana/createOrbanaScene'
import {
  journey,
  partInfo,
  quizQuestions,
  matchPairs,
  sacredFeatures,
  type JourneySlide,
  type PartKey,
} from '../lib/orbana/content'

type PracticeKind = 'numbers' | 'questions' | 'match'

const root = document.getElementById('orbana-lesson')
if (!root) throw new Error('Missing #orbana-lesson')

let slideIndex = 0
let practiceKind: PracticeKind = 'numbers'
let api: OrbanaSceneApi | null = null
const stage = root.querySelector<HTMLElement>('[data-orbana-stage]')
const baking = root.querySelector<HTMLElement>('[data-baking]')
const panelMain = root.querySelector<HTMLElement>('[data-panel-main]')
const slideNav = root.querySelector<HTMLElement>('[data-slide-nav]')
const slideDots = root.querySelector<HTMLElement>('[data-slide-dots]')
const progressLabel = root.querySelector<HTMLElement>('[data-progress-label]')
const viewBtns = root.querySelectorAll<HTMLButtonElement>('[data-view-action]')

const JOURNEY_LEN = journey.length

function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function slideFocusKey(slide: JourneySlide): PartKey | null {
  if (slide.type === 'welcome' || slide.type === 'practice' || slide.type === 'revision')
    return null
  if (slide.type === 'part') return slide.focusKey
  if (slide.type === 'blend') return slide.focusKey
  return slide.focusKey ?? null
}

function applySlideFocus(slide: JourneySlide) {
  if (!api) return
  const key = slideFocusKey(slide)
  if (key) api.focusKey(key)
  else if (
    slide.type === 'welcome' ||
    slide.type === 'revision' ||
    (slide.type === 'making' && !slide.focusKey)
  ) {
    api.resetView()
  }
}

function journeyIndexForPart(key: PartKey): number {
  const idx = journey.findIndex(
    (s) =>
      (s.type === 'part' || s.type === 'blend') &&
      'focusKey' in s &&
      s.focusKey === key,
  )
  return idx >= 0 ? idx : slideIndex
}

function goSlide(delta: number) {
  const next = Math.max(0, Math.min(JOURNEY_LEN - 1, slideIndex + delta))
  slideIndex = next
  applySlideFocus(journey[slideIndex])
  render()
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function renderMakingImage(slide: { image: string; imageAlt: string; credit: string }) {
  return `
    <figure class="making-figure">
      <img src="${escapeHtml(slide.image)}" alt="${escapeHtml(slide.imageAlt)}" loading="lazy" decoding="async" width="640" height="480" />
      <figcaption class="making-credit">${escapeHtml(slide.credit)}</figcaption>
    </figure>`
}

function renderPartBlock(key: PartKey, label?: string) {
  const info = partInfo[key]
  return `
    <section class="meaning-block">
      ${label ? `<p class="eyebrow gold">${escapeHtml(label)}</p>` : `<p class="eyebrow gold">${escapeHtml(info.category)}</p>`}
      <h3 class="slide-title">${escapeHtml(info.title)}</h3>
      <p>${escapeHtml(info.description)}</p>
      <p class="slide-hint muted">${escapeHtml(info.hint)}</p>
    </section>`
}

function renderJourneySlide(slide: JourneySlide) {
  const n = slideIndex + 1
  if (slide.type === 'welcome') {
    return `
      <article class="slide-card">
        <p class="eyebrow gold">Step ${n} of ${JOURNEY_LEN}</p>
        <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
        <p>${escapeHtml(slide.text)}</p>
        <p class="muted">Use <strong>Next</strong> to follow how the Orbana is made and what each part means.</p>
      </article>`
  }

  if (slide.type === 'making') {
    return `
      <article class="slide-card">
        <p class="eyebrow gold">Making the Orbana · ${n} / ${JOURNEY_LEN}</p>
        <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
        ${renderMakingImage(slide)}
        <p>${escapeHtml(slide.text)}</p>
      </article>`
  }

  if (slide.type === 'blend') {
    return `
      <article class="slide-card slide-card-blend">
        <p class="eyebrow gold">Making &amp; meaning · ${n} / ${JOURNEY_LEN}</p>
        <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
        ${renderMakingImage(slide)}
        <p>${escapeHtml(slide.text)}</p>
        ${renderPartBlock(slide.focusKey, 'What this shows on the Orbana')}
      </article>`
  }

  if (slide.type === 'part') {
    const feat = sacredFeatures.find((f) => f.key === slide.focusKey)
    return `
      <article class="slide-card">
        <p class="eyebrow gold">Sacred detail · ${n} / ${JOURNEY_LEN}</p>
        ${renderPartBlock(slide.focusKey, feat?.label ?? partInfo[slide.focusKey].category)}
      </article>`
  }

  if (slide.type === 'revision') {
    const rows = sacredFeatures
      .map((f, i) => {
        const info = partInfo[f.key]
        return `<li>
          <button type="button" class="revision-item" data-revision-key="${f.key}">
            <span class="sacred-num">${i + 1}</span>
            <span>
              <strong>${escapeHtml(f.label)}</strong>
              <span class="revision-blurb">${escapeHtml(info.hint)}</span>
            </span>
          </button>
        </li>`
      })
      .join('')
    return `
      <article class="slide-card">
        <p class="eyebrow gold">Revision · ${n} / ${JOURNEY_LEN}</p>
        <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
        <p>${escapeHtml(slide.text)}</p>
        <ol class="revision-list" aria-label="Sacred parts">${rows}</ol>
      </article>`
  }

  return `
    <article class="slide-card">
      <p class="eyebrow gold">Practice · ${n} / ${JOURNEY_LEN}</p>
      <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
      <p>${escapeHtml(slide.text)}</p>
    </article>`
}

function buildNumberQuestions() {
  return sacredFeatures.map((f, i) => {
    const wrong = shuffle(sacredFeatures.filter((_, j) => j !== i))
      .slice(0, 3)
      .map((x) => x.label)
    const choices = shuffle([f.label, ...wrong])
    return {
      partNumber: i + 1,
      key: f.key,
      prompt: `In our tour, what is part ${i + 1}?`,
      choices,
      answerIndex: choices.indexOf(f.label),
      explain: partInfo[f.key].hint,
    }
  })
}

const numberQuestions = buildNumberQuestions()

type QuizState = {
  kind: 'numbers' | 'questions'
  index: number
  picked: number | null
  score: number
  finished: boolean
}

const MATCH_FOCUS: Record<string, PartKey> = {
  m1: 'center',
  m2: 'apostles',
  m3: 'holes',
  m4: 'circle',
  m5: 'inscription',
}

let quizState: QuizState | null = null
let matchSelected: string | null = null
let matchMatched = new Set<string>()
let matchMeanings = shuffle(matchPairs.map((p) => ({ id: p.id, text: p.meaning })))

function quizFocusKey(
  q: (typeof numberQuestions)[0] | (typeof quizQuestions)[0],
  kind: PracticeKind,
): PartKey | null {
  if (kind === 'numbers' && 'key' in q) return q.key
  if (kind === 'questions' && 'focusKey' in q && q.focusKey) return q.focusKey as PartKey
  return null
}

function renderPractice(host: HTMLElement) {
  host.innerHTML = `
    <div class="practice-kind" role="tablist" aria-label="Practice type">
      <button type="button" class="practice-kind-btn ${practiceKind === 'numbers' ? 'active' : ''}" data-practice="numbers">Number parts</button>
      <button type="button" class="practice-kind-btn ${practiceKind === 'questions' ? 'active' : ''}" data-practice="questions">Quiz</button>
      <button type="button" class="practice-kind-btn ${practiceKind === 'match' ? 'active' : ''}" data-practice="match">Match</button>
    </div>
    <div data-practice-body></div>`

  host.querySelectorAll<HTMLButtonElement>('[data-practice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      practiceKind = btn.dataset.practice as PracticeKind
      quizState = null
      if (practiceKind === 'match') {
        matchSelected = null
        matchMatched = new Set()
        matchMeanings = shuffle(matchPairs.map((p) => ({ id: p.id, text: p.meaning })))
      }
      render()
    })
  })

  const body = host.querySelector<HTMLElement>('[data-practice-body]')
  if (!body) return

  if (practiceKind === 'match') {
    renderMatch(body)
    return
  }

  if (!quizState || quizState.kind !== practiceKind) {
    quizState = {
      kind: practiceKind,
      index: 0,
      picked: null,
      score: 0,
      finished: false,
    }
  }
  renderQuiz(body, quizState)
}

function renderQuiz(host: HTMLElement, state: QuizState) {
  const pool = practiceKind === 'numbers' ? numberQuestions : quizQuestions
  const q = pool[state.index]
  const focusKey = !state.finished ? quizFocusKey(q, practiceKind) : null
  if (focusKey) api?.focusKey(focusKey)
  const lookAt = focusKey ? partInfo[focusKey].title : null

  if (state.finished) {
    host.innerHTML = `
      <div class="quiz-panel">
        <p class="eyebrow">Complete</p>
        <h3>You scored ${state.score} of ${pool.length}</h3>
        <p class="muted">${state.score === pool.length ? 'Wonderful!' : 'Good try — go back through the lesson anytime.'}</p>
        <button type="button" class="btn btn-sun btn-sm" data-retry-quiz>Try again</button>
      </div>`
    host.querySelector('[data-retry-quiz]')?.addEventListener('click', () => {
      quizState = { kind: practiceKind, index: 0, picked: null, score: 0, finished: false }
      render()
    })
    return
  }

  const choices = q.choices
    .map((choice, i) => {
      let cls = 'quiz-choice quiz-choice-compact'
      if (state.picked !== null) {
        if (i === q.answerIndex) cls += ' correct'
        else if (i === state.picked) cls += ' wrong'
      }
      return `<button type="button" class="${cls}" data-pick="${i}" ${state.picked !== null ? 'disabled' : ''}>${escapeHtml(choice)}</button>`
    })
    .join('')

  host.innerHTML = `
    <div class="quiz-panel">
      <p class="eyebrow">${practiceKind === 'numbers' ? 'Number parts' : 'Quiz'} · ${state.index + 1} / ${pool.length}</p>
      ${lookAt ? `<p class="quiz-look-at">On the loaf: <strong>${escapeHtml(lookAt)}</strong></p>` : ''}
      <h3 class="slide-title">${escapeHtml(q.prompt)}</h3>
      <div class="quiz-choices">${choices}</div>
      <div class="quiz-feedback" ${state.picked === null ? 'hidden' : ''}>
        <p>${escapeHtml(q.explain)}</p>
        <button type="button" class="btn btn-sun btn-sm" data-quiz-next>${state.index + 1 >= pool.length ? 'Finish' : 'Next'}</button>
      </div>
    </div>`

  host.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.picked !== null) return
      state.picked = Number(btn.dataset.pick)
      render()
    })
  })

  host.querySelector('[data-quiz-next]')?.addEventListener('click', () => {
    if (state.picked === null) return
    if (state.picked === q.answerIndex) state.score += 1
    if (state.index + 1 >= pool.length) {
      state.finished = true
      render()
      return
    }
    state.index += 1
    state.picked = null
    render()
  })
}

function renderMatch(host: HTMLElement) {
  const paint = () => {
    const done = matchMatched.size === matchPairs.length
    host.innerHTML = `
      <div class="match-panel">
        <p class="eyebrow">Match</p>
        <h3 class="slide-title">Symbol → meaning</h3>
        <p class="muted">Tap a symbol, then its meaning.</p>
        <div class="match-grid match-grid-panel">
          <div class="match-col">
            <p class="match-col-title">Symbols</p>
            ${matchPairs
              .map(
                (p) => `<button type="button" class="match-chip match-chip-compact ${matchMatched.has(p.id) ? 'matched' : ''} ${matchSelected === p.id ? 'selected' : ''}" data-symbol="${p.id}" ${matchMatched.has(p.id) ? 'disabled' : ''}>${escapeHtml(p.symbol)}</button>`,
              )
              .join('')}
          </div>
          <div class="match-col">
            <p class="match-col-title">Meanings</p>
            ${matchMeanings
              .map(
                (m) => `<button type="button" class="match-chip match-chip-compact ${matchMatched.has(m.id) ? 'matched' : ''}" data-meaning="${m.id}" ${matchMatched.has(m.id) ? 'disabled' : ''}>${escapeHtml(m.text)}</button>`,
              )
              .join('')}
          </div>
        </div>
        ${done ? '<p class="match-win" role="status">Every symbol found its home!</p>' : ''}
      </div>`

    host.querySelectorAll<HTMLButtonElement>('[data-symbol]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.symbol!
        if (matchMatched.has(id)) return
        matchSelected = id
        const key = MATCH_FOCUS[id]
        if (key) api?.focusKey(key)
        paint()
      })
    })

    host.querySelectorAll<HTMLButtonElement>('[data-meaning]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.meaning!
        if (!matchSelected || matchMatched.has(id)) return
        if (matchSelected === id) {
          matchMatched.add(id)
          matchSelected = null
        } else {
          btn.classList.add('wrong')
          window.setTimeout(() => btn.classList.remove('wrong'), 600)
        }
        paint()
      })
    })
  }
  paint()
}

function wireRevisionButtons(container: ParentNode) {
  container.querySelectorAll<HTMLButtonElement>('[data-revision-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.revisionKey as PartKey
      slideIndex = journeyIndexForPart(key)
      applySlideFocus(journey[slideIndex])
      render()
    })
  })
}

function renderDots() {
  if (!slideDots) return
  slideDots.innerHTML = ''
  for (let i = 0; i < JOURNEY_LEN; i++) {
    const dot = document.createElement('button')
    dot.type = 'button'
    dot.className = `slide-dot ${i === slideIndex ? 'active' : ''}`
    dot.setAttribute('aria-label', `Go to step ${i + 1}`)
    dot.addEventListener('click', () => {
      slideIndex = i
      applySlideFocus(journey[slideIndex])
      render()
    })
    slideDots.append(dot)
  }
}

function setBakingVisible(show: boolean) {
  if (!baking) return
  if (show) {
    baking.removeAttribute('hidden')
    baking.classList.remove('is-done')
  } else {
    baking.setAttribute('hidden', '')
    baking.classList.add('is-done')
  }
}

function render() {
  const slide = journey[slideIndex]
  const isPractice = slide.type === 'practice'

  slideNav?.toggleAttribute('hidden', isPractice)
  slideNav?.classList.toggle('is-hidden', isPractice)

  if (progressLabel) {
    progressLabel.textContent = isPractice
      ? 'Practice — model stays visible'
      : `Lesson step ${slideIndex + 1} of ${JOURNEY_LEN}`
  }

  if (!panelMain) return

  if (isPractice) {
    panelMain.innerHTML = ''
    const intro = document.createElement('div')
    intro.innerHTML = renderJourneySlide(slide)
    panelMain.append(intro.firstElementChild!)
    const practiceHost = document.createElement('div')
    practiceHost.className = 'practice-host'
    panelMain.append(practiceHost)
    renderPractice(practiceHost)
  } else {
    panelMain.innerHTML = renderJourneySlide(slide)
    if (slide.type === 'revision') wireRevisionButtons(panelMain)
  }

  renderDots()

  const prev = root.querySelector<HTMLButtonElement>('[data-slide-prev]')
  const next = root.querySelector<HTMLButtonElement>('[data-slide-next]')
  if (prev && next) {
    prev.disabled = slideIndex <= 0
    next.disabled = slideIndex >= JOURNEY_LEN - 1
    next.textContent = slideIndex >= JOURNEY_LEN - 1 ? 'Finish' : 'Next →'
  }
}

function mountViewer() {
  if (!stage) return
  let disposed = false
  let localApi: OrbanaSceneApi | null = null
  setBakingVisible(true)

  const waitFont = Promise.race([
    document.fonts?.load('36px "CopticLiturgical"', 'ⲀⲄⲒⲞⲤ').catch(() => undefined) ??
      Promise.resolve(),
    new Promise<void>((resolve) => window.setTimeout(resolve, 1000)),
  ])

  void Promise.all([import('../lib/orbana/createOrbanaScene'), waitFont])
    .then(([{ createOrbanaScene }]) => {
      if (disposed || !stage) return
      const next = createOrbanaScene(stage, {
        onSelect: (_id, key) => {
          slideIndex = journeyIndexForPart(key)
          applySlideFocus(journey[slideIndex])
          render()
        },
      })
      if (disposed) {
        next.dispose()
        return
      }
      localApi = next
      api = next
      setBakingVisible(false)
      viewBtns.forEach((b) => (b.disabled = false))
      applySlideFocus(journey[slideIndex])
      render()
    })
    .catch((err) => {
      console.error(err)
      setBakingVisible(true)
      if (baking) {
        baking.textContent = 'Could not load the 3D loaf. Refresh to try again.'
        baking.classList.remove('is-done')
      }
    })

  return () => {
    disposed = true
    localApi?.dispose()
    api = null
  }
}

mountViewer()
render()

root.querySelector('[data-back]')?.addEventListener('click', () => {
  window.location.href = '/lessons'
})

root.querySelector('[data-slide-prev]')?.addEventListener('click', () => goSlide(-1))
root.querySelector('[data-slide-next]')?.addEventListener('click', () => goSlide(1))

viewBtns.forEach((btn) => {
  btn.disabled = true
  btn.addEventListener('click', () => {
    const action = btn.dataset.viewAction
    if (action === 'zoom-out') api?.zoom(-1)
    else if (action === 'zoom-in') api?.zoom(1)
    else if (action === 'top') api?.setView('top')
    else if (action === 'angled') api?.setView('angled')
    else if (action === 'close') api?.setView('close')
    else if (action === 'reset') api?.resetView()
  })
})
