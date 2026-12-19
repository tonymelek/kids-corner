import game from '@data/games/guess-the-word.json'

type BibleEntry = (typeof game.bibleNames)[number]
type RoundOutcome = 'win' | 'lose'

const root = document.getElementById('guess-game')
if (!root) throw new Error('Missing #guess-game')

const dialog = document.getElementById('guess-result-dialog') as HTMLDialogElement | null

let current: BibleEntry | null = null
let deck: BibleEntry[] = []
let deckIndex = 0

function shuffleDeck(skipSameAs?: string) {
  const a = [...game.bibleNames]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  if (skipSameAs && a.length > 1 && a[0].word === skipSameAs) {
    ;[a[0], a[1]] = [a[1], a[0]]
  }
  deck = a
  deckIndex = 0
}

let target = ''
let clue = ''
let guesses: string[] = []
let roundSettled = false
const maxWrong = 6

const LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const CONFETTI_COLORS = ['#FFC83D', '#6A4BD1', '#2FB39A', '#FF6F91', '#1d63c2']
const CONFETTI_CHARS = ['★', '✝', '♥', '✨']

const candlesEl = root.querySelector<HTMLElement>('[data-candles]')
const clueEl = root.querySelector<HTMLElement>('[data-clue]')
const wordEl = root.querySelector<HTMLElement>('[data-word]')
const keyboardEl = root.querySelector<HTMLElement>('[data-keyboard]')
const statusEl = root.querySelector<HTMLElement>('[data-status]')

const resultPanel = dialog?.querySelector<HTMLElement>('[data-guess-result-panel]')
const resultBadge = dialog?.querySelector<HTMLElement>('[data-guess-result-badge]')
const resultTitle = dialog?.querySelector<HTMLElement>('[data-guess-result-title]')
const resultAnswer = dialog?.querySelector<HTMLElement>('[data-guess-result-answer]')
const resultClue = dialog?.querySelector<HTMLElement>('[data-guess-result-clue]')
const resultAbout = dialog?.querySelector<HTMLElement>('[data-guess-result-about]')
const resultImage = dialog?.querySelector<HTMLImageElement>('[data-guess-result-image]')
const resultNextBtn = dialog?.querySelector<HTMLButtonElement>('[data-guess-result-next]')

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

let savedScrollY = 0

function lockPageScroll() {
  savedScrollY = window.scrollY
  document.body.style.position = 'fixed'
  document.body.style.top = `-${savedScrollY}px`
  document.body.style.left = '0'
  document.body.style.right = '0'
  document.body.style.width = '100%'
  document.body.style.overflow = 'hidden'
}

function unlockPageScroll() {
  document.body.style.position = ''
  document.body.style.top = ''
  document.body.style.left = ''
  document.body.style.right = ''
  document.body.style.width = ''
  document.body.style.overflow = ''
  window.scrollTo(0, savedScrollY)
}

function celebrateFly() {
  if (reducedMotion) return

  for (let i = 0; i < 36; i++) {
    const el = document.createElement('span')
    el.className = 'confetti-fly'
    el.style.left = `${Math.random() * 100}%`
    el.style.top = `${20 + Math.random() * 40}%`
    el.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length]
    const tx = (Math.random() - 0.5) * 280
    const ty = 60 + Math.random() * 120
    el.style.setProperty('--cf-tx', `${tx}px`)
    el.style.setProperty('--cf-ty', `${ty}vh`)
    document.body.append(el)
    window.setTimeout(() => el.remove(), 2000)
  }

  for (let i = 0; i < 14; i++) {
    const el = document.createElement('span')
    el.className = 'confetti-star'
    el.textContent = CONFETTI_CHARS[i % CONFETTI_CHARS.length]
    el.style.left = `${5 + Math.random() * 90}%`
    el.style.top = `${10 + Math.random() * 30}%`
    const tx = (Math.random() - 0.5) * 320
    const ty = 50 + Math.random() * 100
    el.style.setProperty('--cf-tx', `${tx}px`)
    el.style.setProperty('--cf-ty', `${ty}vh`)
    document.body.append(el)
    window.setTimeout(() => el.remove(), 2200)
  }

  for (let i = 0; i < 20; i++) {
    const el = document.createElement('span')
    el.className = 'confetti-bit'
    el.style.left = `${10 + Math.random() * 80}%`
    el.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length]
    document.body.append(el)
    window.setTimeout(() => el.remove(), 1200)
  }
}

function closeResultDialog() {
  if (!dialog?.open) return
  dialog.close()
  unlockPageScroll()
}

function openResultDialog(entry: BibleEntry, outcome: RoundOutcome) {
  if (!dialog) return

  resultPanel?.classList.toggle('is-loss', outcome === 'lose')

  if (outcome === 'win') {
    if (resultBadge) resultBadge.textContent = 'Congratulations!'
    if (resultTitle) resultTitle.textContent = `You found ${entry.name}!`
    if (resultAnswer) resultAnswer.hidden = true
    if (resultNextBtn) resultNextBtn.textContent = 'Play another word'
  } else {
    if (resultBadge) resultBadge.textContent = '☹️ You missed it this time'
    if (resultTitle) resultTitle.textContent = `Let's learn about ${entry.name}`
    if (resultAnswer) {
      resultAnswer.hidden = false
      resultAnswer.textContent = `The word was ${entry.word}.`
    }
    if (resultNextBtn) resultNextBtn.textContent = 'Try another word'
  }

  if (resultClue) resultClue.textContent = entry.clue
  if (resultAbout) resultAbout.textContent = entry.about
  if (resultImage) {
    resultImage.src = entry.image
    resultImage.alt = `${entry.name} — Bible character illustration`
  }

  lockPageScroll()
  dialog.showModal()
}

function onWin(entry: BibleEntry) {
  if (roundSettled) return
  roundSettled = true
  root.classList.remove('is-loss')
  celebrateFly()
  window.setTimeout(() => openResultDialog(entry, 'win'), reducedMotion ? 0 : 350)
}

function onLoss(entry: BibleEntry) {
  if (roundSettled) return
  roundSettled = true
  root.classList.add('is-loss')
  window.setTimeout(() => openResultDialog(entry, 'lose'), reducedMotion ? 0 : 450)
}

function pickRound() {
  if (deckIndex >= deck.length) {
    shuffleDeck(current?.word)
  }
  const item = deck[deckIndex]
  deckIndex += 1
  current = item
  target = item.word.toUpperCase()
  clue = item.clue
  guesses = []
  roundSettled = false
  root.classList.remove('is-loss')
  closeResultDialog()
  renderCandles()
  render()
}

function renderCandles() {
  if (!candlesEl) return
  const wrong = guesses.filter((g) => !target.includes(g)).length
  candlesEl.innerHTML = ''
  for (let i = 0; i < maxWrong; i++) {
    const c = document.createElement('div')
    c.className = `candle ${i < wrong ? 'out' : 'lit'}`
    c.innerHTML = '<span class="flame"></span><span class="stick"></span>'
    candlesEl.append(c)
  }
}

function displayWord() {
  if (lost() || (won() && roundSettled)) {
    return target.split('').join(' ')
  }
  return target
    .split('')
    .map((ch) => (guesses.includes(ch) || ch === ' ' ? ch : '•'))
    .join(' ')
}

function won() {
  return target.split('').every((ch) => ch === ' ' || guesses.includes(ch))
}

function lost() {
  return guesses.filter((g) => !target.includes(g)).length >= maxWrong
}

function render() {
  if (clueEl) clueEl.textContent = clue
  if (wordEl) wordEl.textContent = displayWord()
  if (keyboardEl) {
    keyboardEl.innerHTML = ''
    LATIN.forEach((key) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'game-key'
      btn.textContent = key
      const used = guesses.includes(key)
      btn.disabled = used || lost() || won()
      if (used) {
        btn.classList.add(target.includes(key) ? 'hit' : 'miss')
      }
      btn.addEventListener('click', () => guess(key))
      keyboardEl.append(btn)
    })
    const again = document.createElement('button')
    again.type = 'button'
    again.className = 'btn btn-ghost btn-sm'
    again.textContent = 'New word'
    again.addEventListener('click', () => pickRound())
    keyboardEl.append(again)
  }
  if (statusEl) {
    if (won()) statusEl.textContent = roundSettled ? 'Wonderful!' : '…'
    else if (lost()) {
      statusEl.textContent = roundSettled
        ? ''
        : 'All the candles went out… ☹️ You missed it this time.'
    } else statusEl.textContent = 'Pick a letter.'
  }
  renderCandles()
}

function guess(key: string) {
  if (guesses.includes(key) || won() || lost()) return
  guesses.push(key)
  const didWin = won()
  const didLose = lost()
  render()
  if (didWin && current) onWin(current)
  else if (didLose && current) onLoss(current)
}

dialog?.querySelector('[data-guess-result-close]')?.addEventListener('click', closeResultDialog)
dialog?.querySelector('[data-guess-result-next]')?.addEventListener('click', () => pickRound())
dialog?.querySelector('[data-guess-result-backdrop]')?.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeResultDialog()
})
dialog?.addEventListener('cancel', () => unlockPageScroll())
dialog?.addEventListener('close', () => unlockPageScroll())

window.addEventListener('keydown', (e) => {
  if (dialog?.open) return
  const k = e.key.toUpperCase()
  if (LATIN.includes(k)) {
    e.preventDefault()
    guess(k)
  }
})

shuffleDeck()
pickRound()