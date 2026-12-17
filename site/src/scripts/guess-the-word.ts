import game from '@data/games/guess-the-word.json'

type Mode = 'bible' | 'coptic'

const root = document.getElementById('guess-game')
if (!root) throw new Error('Missing #guess-game')

let mode: Mode = 'bible'
let round = 0
let target = ''
let clue = ''
let guesses: string[] = []
const maxWrong = 6

const LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const COPTIC =
  'ⲀⲂⲄⲆⲈⲌⲎⲐⲒⲔⲖⲘⲚⲜⲞⲠⲢⲤⲦⲨⲪⲬⲮⲰⲲⲴⲶⲸ'.split('')

const candlesEl = root.querySelector<HTMLElement>('[data-candles]')
const clueEl = root.querySelector<HTMLElement>('[data-clue]')
const wordEl = root.querySelector<HTMLElement>('[data-word]')
const keyboardEl = root.querySelector<HTMLElement>('[data-keyboard]')
const statusEl = root.querySelector<HTMLElement>('[data-status]')
const revealEl = root.querySelector<HTMLElement>('[data-reveal]')
const modeBtns = root.querySelectorAll<HTMLButtonElement>('[data-mode]')

function pickRound() {
  if (mode === 'bible') {
    const pool = game.bibleNames
    const item = pool[round % pool.length]
    target = item.word.toUpperCase()
    clue = item.clue
    revealEl?.setAttribute('hidden', '')
  } else {
    const pool = game.copticWords
    const item = pool[round % pool.length]
    target = item.word
    clue = item.hint
    if (revealEl) {
      revealEl.removeAttribute('hidden')
      revealEl.innerHTML = `<strong>Pronunciation:</strong> ${item.pronunciation} · <strong>Meaning:</strong> ${item.meaning}`
    }
  }
  guesses = []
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

function maskedWord() {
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
  if (wordEl) wordEl.textContent = maskedWord()
  const keys = mode === 'bible' ? LATIN : COPTIC
  if (keyboardEl) {
    keyboardEl.innerHTML = ''
    keys.forEach((key) => {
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
    again.addEventListener('click', () => {
      round += 1
      pickRound()
    })
    keyboardEl.append(again)
  }
  if (statusEl) {
    if (won()) statusEl.textContent = 'You did it!'
    else if (lost()) statusEl.textContent = `Keep going! The word was ${target}.`
    else statusEl.textContent = 'Pick a letter.'
  }
  renderCandles()
}

function guess(key: string) {
  if (guesses.includes(key) || won() || lost()) return
  guesses.push(key)
  render()
}

modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    mode = btn.dataset.mode as Mode
    modeBtns.forEach((b) => b.classList.toggle('btn-active', b === btn))
    round = 0
    pickRound()
  })
})

window.addEventListener('keydown', (e) => {
  if (mode !== 'bible') return
  const k = e.key.toUpperCase()
  if (LATIN.includes(k)) {
    e.preventDefault()
    guess(k)
  }
})

pickRound()