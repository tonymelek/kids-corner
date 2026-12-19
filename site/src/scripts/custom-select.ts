const OPEN = 'is-open'
const INVALID = 'is-invalid'

function closeSelect(root: HTMLElement) {
  root.classList.remove(OPEN)
  const trigger = root.querySelector<HTMLButtonElement>('.custom-select-trigger')
  const menu = root.querySelector<HTMLElement>('.custom-select-menu')
  trigger?.setAttribute('aria-expanded', 'false')
  menu?.setAttribute('hidden', '')
}

function setValue(root: HTMLElement, value: string, label: string) {
  const hidden = root.querySelector<HTMLInputElement>('input[type="hidden"]')
  const valueEl = root.querySelector<HTMLElement>('.custom-select-value')
  if (!hidden || !valueEl) return

  hidden.value = value
  valueEl.textContent = label
  valueEl.classList.remove('is-placeholder')
  root.classList.remove(INVALID)

  root.querySelectorAll<HTMLButtonElement>('.custom-select-option').forEach((opt) => {
    const selected = opt.dataset.value === value
    opt.setAttribute('aria-selected', selected ? 'true' : 'false')
  })
}

export function resetCustomSelect(root: HTMLElement, placeholder: string) {
  const hidden = root.querySelector<HTMLInputElement>('input[type="hidden"]')
  const valueEl = root.querySelector<HTMLElement>('.custom-select-value')
  if (hidden) hidden.value = ''
  if (valueEl) {
    valueEl.textContent = placeholder
    valueEl.classList.add('is-placeholder')
  }
  root.querySelectorAll('.custom-select-option').forEach((opt) => {
    opt.setAttribute('aria-selected', 'false')
  })
  closeSelect(root)
}

export function initCustomSelects(scope: ParentNode = document) {
  const roots = scope.querySelectorAll<HTMLElement>('[data-custom-select]')

  roots.forEach((root) => {
    if (root.dataset.selectReady === '1') return
    root.dataset.selectReady = '1'

    const trigger = root.querySelector<HTMLButtonElement>('.custom-select-trigger')
    const menu = root.querySelector<HTMLElement>('.custom-select-menu')
    const options = [...root.querySelectorAll<HTMLButtonElement>('.custom-select-option')]
    const placeholder =
      root.querySelector<HTMLElement>('.custom-select-value')?.textContent?.trim() || 'Select one'

    if (!trigger || !menu || options.length === 0) return

    trigger.addEventListener('click', () => {
      const opening = !root.classList.contains(OPEN)
      document.querySelectorAll<HTMLElement>('[data-custom-select].is-open').forEach((other) => {
        if (other !== root) closeSelect(other)
      })
      if (opening) {
        root.classList.add(OPEN)
        trigger.setAttribute('aria-expanded', 'true')
        menu.removeAttribute('hidden')
        options.find((o) => o.getAttribute('aria-selected') === 'true')?.focus()
      } else {
        closeSelect(root)
      }
    })

    options.forEach((option, index) => {
      option.addEventListener('click', () => {
        const value = option.dataset.value ?? ''
        const label = option.textContent?.trim() ?? value
        setValue(root, value, label)
        closeSelect(root)
        trigger.focus()
      })

      option.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          options[Math.min(index + 1, options.length - 1)]?.focus()
        } else if (event.key === 'ArrowUp') {
          event.preventDefault()
          options[Math.max(index - 1, 0)]?.focus()
        } else if (event.key === 'Escape') {
          closeSelect(root)
          trigger.focus()
        }
      })
    })

    root.dataset.placeholder = placeholder
  })

  if (!(document as Document & { _customSelectDocBound?: boolean })._customSelectDocBound) {
    ;(document as Document & { _customSelectDocBound?: boolean })._customSelectDocBound = true

    document.addEventListener('click', (event) => {
      const target = event.target as Node
      document.querySelectorAll<HTMLElement>('[data-custom-select].is-open').forEach((root) => {
        if (!root.contains(target)) closeSelect(root)
      })
    })

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return
      document.querySelectorAll<HTMLElement>('[data-custom-select].is-open').forEach(closeSelect)
    })
  }
}

export function validateCustomSelects(form: HTMLFormElement): boolean {
  let ok = true
  form.querySelectorAll<HTMLElement>('[data-custom-select][data-required]').forEach((root) => {
    const hidden = root.querySelector<HTMLInputElement>('input[type="hidden"]')
    if (!hidden?.value) {
      root.classList.add(INVALID)
      ok = false
    }
  })
  return ok
}

export function resetCustomSelectsInForm(form: HTMLFormElement) {
  form.querySelectorAll<HTMLElement>('[data-custom-select]').forEach((root) => {
    resetCustomSelect(root, root.dataset.placeholder || 'Select one')
  })
}