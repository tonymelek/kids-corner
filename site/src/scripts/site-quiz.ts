import quizData from '@data/quiz.json'

const root = document.getElementById('site-quiz')
if (!root) throw new Error('Missing #site-quiz')

const questions = quizData.questions
let index = 0
let picked: number | null = null
let score = 0
let stars = 0

const progress = root.querySelector<HTMLElement>('[data-progress]')
const progressBar = root.querySelector<HTMLElement>('[data-progress-bar]')
const promptEl = root.querySelector<HTMLElement>('[data-prompt]')
const choicesEl = root.querySelector<HTMLElement>('[data-choices]')
const feedbackEl = root.querySelector<HTMLElement>('[data-feedback]')
const feedbackText = root.querySelector<HTMLElement>('[data-feedback-text]')
const nextBtn = root.querySelector<HTMLButtonElement>('[data-next]')
const doneEl = root.querySelector<HTMLElement>('[data-done]')
const starsEl = root.querySelector<HTMLElement>('[data-stars]')
const lumiMsg = root.querySelector<HTMLElement>('[data-lumi-msg]')

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

function gentleConfetti() {
  if (reducedMotion) return
  const n = 24
  for (let i = 0; i < n; i++) {
    const el = document.createElement('span')
    el.className = 'confetti-bit'
    el.style.left = `${10 + Math.random() * 80}%`
    el.style.background = ['#FFC83D', '#6A4BD1', '#2FB39A', '#FF6F91'][i % 4]
    document.body.append(el)
    window.setTimeout(() => el.remove(), 1200)
  }
}

function render() {
  const q = questions[index]
  if (progress) progress.textContent = `Question ${index + 1} of ${questions.length}`
  if (progressBar) progressBar.style.width = `${((index + (picked !== null ? 1 : 0)) / questions.length) * 100}%`
  if (promptEl) promptEl.textContent = q.prompt
  if (choicesEl) {
    choicesEl.innerHTML = ''
    q.choices.forEach((choice, i) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'quiz-choice'
      btn.textContent = choice
      if (picked !== null) {
        if (i === q.answerIndex) btn.classList.add('correct')
        else if (i === picked) btn.classList.add('wrong')
        btn.disabled = true
      } else {
        btn.addEventListener('click', () => {
          picked = i
          if (i === q.answerIndex) {
            score += 1
            stars += 1
            if (lumiMsg) lumiMsg.textContent = 'You did it!'
          } else if (lumiMsg) lumiMsg.textContent = 'Good try!'
          render()
        })
      }
      choicesEl.append(btn)
    })
  }
  feedbackEl?.toggleAttribute('hidden', picked === null)
  if (picked !== null && feedbackText) feedbackText.textContent = q.explain
  nextBtn?.toggleAttribute('hidden', picked === null)
  if (nextBtn) nextBtn.textContent = index + 1 >= questions.length ? 'See results' : 'Next question'
}

nextBtn?.addEventListener('click', () => {
  if (picked === null) return
  if (index + 1 >= questions.length) {
    root.querySelector<HTMLElement>('[data-quiz-active]')?.setAttribute('hidden', '')
    doneEl?.removeAttribute('hidden')
    if (starsEl) starsEl.textContent = '★'.repeat(score) + '☆'.repeat(questions.length - score)
    if (score === questions.length) {
      gentleConfetti()
      if (lumiMsg) lumiMsg.textContent = 'Wonderful!'
    }
    return
  }
  index += 1
  picked = null
  if (lumiMsg) lumiMsg.textContent = 'Keep going!'
  render()
})

render()