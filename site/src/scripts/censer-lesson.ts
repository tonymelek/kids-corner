import type { CenserSceneApi } from '../lib/censer/createCenserScene'
import {
  journey,
  partInfo,
  quizQuestions,
  sacredFeatures,
  type CenserPartKey,
  type JourneySlide,
} from '../lib/censer/content'

const root = document.getElementById('censer-lesson')
if (!root) throw new Error('Missing #censer-lesson')

let slideIndex = 0
let api: CenserSceneApi | null = null
const stage = root.querySelector<HTMLElement>('[data-censer-stage]')
const loading = root.querySelector<HTMLElement>('[data-loading]')
const panelMain = root.querySelector<HTMLElement>('[data-panel-main]')
const slideNav = root.querySelector<HTMLElement>('[data-slide-nav]')
const slideDots = root.querySelector<HTMLElement>('[data-slide-dots]')
const progressLabel = root.querySelector<HTMLElement>('[data-progress-label]')
const viewBtns = root.querySelectorAll<HTMLButtonElement>('[data-view-action]')
const swingBtn = root.querySelector<HTMLButtonElement>('[data-view-action="swing"]')
const soundBtn = root.querySelector<HTMLButtonElement>('[data-view-action="sound"]')

const JOURNEY_LEN = journey.length

function slideFocusKey(slide: JourneySlide): CenserPartKey | null {
  if (slide.type === 'welcome' || slide.type === 'practice' || slide.type === 'revision') {
    return null
  }
  return slide.focusKey
}

function applySlideFocus(slide: JourneySlide) {
  if (!api) return
  const key = slideFocusKey(slide)
  if (key) {
    api.focusKey(key)
  } else {
    api.resetView()
  }
}

function journeyIndexForPart(key: CenserPartKey): number {
  const idx = journey.findIndex(
    (s) => s.type === 'part' && s.focusKey === key,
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

function formatCoptic(s: string) {
  return escapeHtml(s).replace(
    /Ϯϣⲟⲩⲣⲏ/g,
    '<span class="coptic-inline">Ϯϣⲟⲩⲣⲏ</span>',
  )
}

function renderPartBlock(key: CenserPartKey, label?: string) {
  const info = partInfo[key]
  return `
    <section class="meaning-block">
      <p class="eyebrow gold">${escapeHtml(label ?? info.category)}</p>
      <h3 class="slide-title">${escapeHtml(info.title)}</h3>
      <p>${formatCoptic(info.description)}</p>
      <p class="slide-hint muted">${escapeHtml(info.hint)}</p>
    </section>`
}

function renderJourneySlide(slide: JourneySlide) {
  const n = slideIndex + 1
  if (slide.type === 'welcome') {
    return `
      <article class="slide-card">
        <p class="eyebrow gold">Step ${n} of ${JOURNEY_LEN}</p>
        <h2 class="slide-title">${formatCoptic(slide.title)}</h2>
        <p>${formatCoptic(slide.text)}</p>
        <p class="muted">Use <strong>Next</strong> to explore every part of the censer in 3D, or drag the censer to swing it!</p>
      </article>`
  }

  if (slide.type === 'part') {
    const feat = sacredFeatures.find((f) => f.key === slide.focusKey)
    return `
      <article class="slide-card">
        <p class="eyebrow gold">Sacred part · ${n} / ${JOURNEY_LEN}</p>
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
        <ol class="revision-list" aria-label="Tap to highlight on the 3D censer">${rows}</ol>
      </article>`
  }

  return `
    <article class="slide-card">
      <p class="eyebrow gold">Practice · ${n} / ${JOURNEY_LEN}</p>
      <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
      <p>${escapeHtml(slide.text)}</p>
    </article>`
}

type QuizState = {
  index: number
  picked: number | null
  score: number
  finished: boolean
}

let quizState: QuizState | null = null

function renderPractice(host: HTMLElement) {
  if (!quizState) {
    quizState = {
      index: 0,
      picked: null,
      score: 0,
      finished: false,
    }
  }
  renderQuiz(host, quizState)
}

function renderQuiz(host: HTMLElement, state: QuizState) {
  api?.resetView()
  const pool = quizQuestions
  const q = pool[state.index]

  if (state.finished) {
    host.innerHTML = `
      <div class="quiz-panel">
        <p class="eyebrow">Complete</p>
        <h3>You scored ${state.score} of ${pool.length}</h3>
        <p class="muted">${state.score === pool.length ? 'Wonderful!' : 'Good try — go back through the lesson anytime.'}</p>
        <div class="quiz-actions-row">
          <button type="button" class="btn btn-sun btn-sm" data-retry-quiz>Try again</button>
          <button type="button" class="btn btn-ghost btn-sm" data-back-revision>← Back to revision</button>
        </div>
      </div>`
    host.querySelector('[data-retry-quiz]')?.addEventListener('click', () => {
      quizState = { index: 0, picked: null, score: 0, finished: false }
      render()
    })
    host.querySelector('[data-back-revision]')?.addEventListener('click', () => {
      slideIndex = Math.max(0, JOURNEY_LEN - 2)
      applySlideFocus(journey[slideIndex])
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
      <p class="eyebrow">Quiz · ${state.index + 1} / ${pool.length}</p>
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

function wireRevisionButtons(container: ParentNode) {
  const setRevisionActive = (key: CenserPartKey | null) => {
    container.querySelectorAll<HTMLElement>('[data-revision-key]').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.revisionKey === key)
    })
  }
  container.querySelectorAll<HTMLButtonElement>('[data-revision-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.revisionKey as CenserPartKey
      api?.focusKey(key)
      setRevisionActive(key)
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

function setLoadingVisible(show: boolean) {
  if (!loading) return
  if (show) {
    loading.removeAttribute('hidden')
    loading.classList.remove('is-done')
  } else {
    loading.setAttribute('hidden', '')
    loading.classList.add('is-done')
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
  let localApi: CenserSceneApi | null = null
  setLoadingVisible(true)

  void import('../lib/censer/createCenserScene')
    .then(({ createCenserScene }) => {
      if (disposed || !stage) return
      const next = createCenserScene(stage, {
        onSelect: (key) => {
          slideIndex = journeyIndexForPart(key)
          applySlideFocus(journey[slideIndex])
          render()
        },
        onSwingChange: (isSwinging) => {
          swingBtn?.setAttribute('aria-pressed', String(isSwinging))
        },
        onSoundChange: (isSoundOn) => {
          soundBtn?.setAttribute('aria-pressed', String(isSoundOn))
        },
      })
      if (disposed) {
        next.dispose()
        return
      }
      localApi = next
      api = next
      setLoadingVisible(false)
      viewBtns.forEach((b) => (b.disabled = false))
      applySlideFocus(journey[slideIndex])
      render()
    })
    .catch((err) => {
      console.error(err)
      setLoadingVisible(true)
      if (loading) {
        loading.textContent = 'Could not load the 3D censer. Refresh to try again.'
        loading.classList.remove('is-done')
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
    else if (action === 'swing') {
      const active = api?.toggleSwing() ?? false
      swingBtn?.setAttribute('aria-pressed', String(active))
    } else if (action === 'still') {
      api?.stopSwing()
      swingBtn?.setAttribute('aria-pressed', 'false')
    } else if (action === 'sound') {
      const active = api?.toggleSound() ?? false
      soundBtn?.setAttribute('aria-pressed', String(active))
    } else if (action === 'reset') {
      api?.resetView()
    }
  })
})
