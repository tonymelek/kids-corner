import puzzle from '@data/games/crossword.json'

const root = document.getElementById('crossword-game')
if (!root) throw new Error('Missing #crossword-game')

const size = puzzle.size
const blocks = new Set(puzzle.blocks.map(([r, c]) => `${r},${c}`))
const clues = puzzle.clues

type Dir = 'across' | 'down'

let activeClue = clues[0]
let direction: Dir = 'across'
const entries = new Map<string, string>()

const gridEl = root.querySelector<HTMLElement>('[data-grid]')
const clueList = root.querySelector<HTMLElement>('[data-clues]')
const clueText = root.querySelector<HTMLElement>('[data-active-clue]')
const dirBtn = root.querySelector<HTMLButtonElement>('[data-toggle-dir]')

function cellKey(r: number, c: number) {
  return `${r},${c}`
}

function clueCells(clue: (typeof clues)[0]): string[] {
  const cells: string[] = []
  let r = clue.row
  let c = clue.col
  for (let i = 0; i < clue.answer.length; i++) {
    cells.push(cellKey(r, c))
    if (clue.direction === 'across') c += 1
    else r += 1
  }
  return cells
}

function renderClues() {
  if (!clueList) return
  clueList.innerHTML = ''
  clues.forEach((clue) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'cw-clue-btn'
    if (clue.id === activeClue.id) btn.classList.add('active')
    btn.textContent = `${clue.number} ${clue.direction}: ${clue.text}`
    btn.addEventListener('click', () => {
      activeClue = clue
      direction = clue.direction
      render()
    })
    clueList.append(btn)
  })
}

function renderGrid() {
  if (!gridEl) return
  gridEl.style.setProperty('--cw-size', String(size))
  gridEl.innerHTML = ''
  const activeCells = new Set(clueCells(activeClue))

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const key = cellKey(r, c)
      if (blocks.has(key)) {
        const block = document.createElement('div')
        block.className = 'cw-cell block'
        gridEl.append(block)
        continue
      }
      const cell = document.createElement('div')
      cell.className = 'cw-cell'
      cell.dataset.r = String(r)
      cell.dataset.c = String(c)
      if (activeCells.has(key)) cell.classList.add('active')
      const num = clues.find((cl) => cl.row === r && cl.col === c)?.number
      if (num) {
        const n = document.createElement('span')
        n.className = 'cw-num'
        n.textContent = String(num)
        cell.append(n)
      }
      const input = document.createElement('input')
      input.type = 'text'
      input.maxLength = 1
      input.className = 'cw-input'
      input.value = entries.get(key) ?? ''
      input.setAttribute('aria-label', `Row ${r + 1} column ${c + 1}`)
      input.addEventListener('focus', () => {
        const hit = clues.find((cl) => clueCells(cl).includes(key))
        if (hit) {
          activeClue = hit
          direction = hit.direction
          render()
        }
      })
      input.addEventListener('input', () => {
        const v = input.value.toUpperCase().slice(-1)
        input.value = v
        if (v) entries.set(key, v)
        else entries.delete(key)
      })
      input.addEventListener('keydown', (e) => {
        const dr = direction === 'across' ? [0, 1] : [1, 0]
        if (e.key === 'ArrowRight') moveFocus(r, c, 0, 1)
        else if (e.key === 'ArrowLeft') moveFocus(r, c, 0, -1)
        else if (e.key === 'ArrowDown') moveFocus(r, c, 1, 0)
        else if (e.key === 'ArrowUp') moveFocus(r, c, -1, 0)
        else if (e.key === 'Backspace' && !input.value) moveFocus(r, c, -dr[0], -dr[1])
      })
      cell.append(input)
      gridEl.append(cell)
    }
  }
}

function moveFocus(r: number, c: number, dr: number, dc: number) {
  let nr = r + dr
  let nc = c + dc
  while (nr >= 0 && nc >= 0 && nr < size && nc < size) {
    const key = cellKey(nr, nc)
    if (!blocks.has(key)) {
      const input = gridEl?.querySelector<HTMLInputElement>(
        `.cw-cell[data-r="${nr}"][data-c="${nc}"] .cw-input`,
      )
      input?.focus()
      return
    }
    nr += dr
    nc += dc
  }
}

function checkAnswers() {
  let ok = true
  clues.forEach((clue) => {
    const letters = clueCells(clue).map((k) => entries.get(k) ?? '')
    const word = letters.join('')
    if (word !== clue.answer) ok = false
  })
  const status = root.querySelector<HTMLElement>('[data-cw-status]')
  if (status) status.textContent = ok ? 'You did it! Every name fits.' : 'Some letters need another look.'
}

function hint() {
  const cells = clueCells(activeClue)
  const idx = cells.findIndex((k) => !entries.get(k))
  const key = idx >= 0 ? cells[idx] : cells[0]
  const letter = activeClue.answer[idx >= 0 ? idx : 0]
  entries.set(key, letter)
  render()
}

function reset() {
  entries.clear()
  render()
}

dirBtn?.addEventListener('click', () => {
  direction = direction === 'across' ? 'down' : 'across'
  if (dirBtn) dirBtn.textContent = direction === 'across' ? 'Across' : 'Down'
})

root.querySelector('[data-check]')?.addEventListener('click', checkAnswers)
root.querySelector('[data-hint]')?.addEventListener('click', hint)
root.querySelector('[data-reset]')?.addEventListener('click', reset)

function render() {
  if (clueText) clueText.textContent = `${activeClue.number} ${activeClue.direction}: ${activeClue.text}`
  renderClues()
  renderGrid()
}

render()