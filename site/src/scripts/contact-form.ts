import { contactFormUrl } from '../lib/contact.ts'

function showThanks(
  form: HTMLFormElement,
  thanks: HTMLElement,
  errorEl: HTMLElement | null,
) {
  errorEl?.setAttribute('hidden', '')
  thanks.removeAttribute('hidden')
  form.reset()
}

function showError(errorEl: HTMLElement | null, message: string) {
  if (!errorEl) return
  errorEl.textContent = message
  errorEl.removeAttribute('hidden')
}

function buildBody(data: FormData): URLSearchParams {
  const params = new URLSearchParams()
  params.set('name', String(data.get('name') ?? ''))
  params.set('email', String(data.get('email') ?? ''))
  params.set('role', String(data.get('role') ?? ''))
  params.set('message', String(data.get('message') ?? ''))
  params.set(
    'subject',
    String(data.get('subject') ?? 'Coptic World Kids — contact form'),
  )
  return params
}

export function initContactForm() {
  const form = document.getElementById('contact-form') as HTMLFormElement | null
  const thanks = document.getElementById('contact-thanks')
  const panel = document.getElementById('contact-form-panel')
  const errorEl = document.getElementById('contact-form-error')

  if (!form || !thanks || !panel) return

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    errorEl?.setAttribute('hidden', '')

    if (!form.reportValidity()) {
      showError(errorEl, 'Please fill in all fields, including “I am a…”.')
      return
    }

    const data = new FormData(form)
    if (data.get('bot-field')) return

    const body = buildBody(data)
    const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')
    const defaultLabel = submit?.textContent ?? 'Send Message'

    if (submit) {
      submit.disabled = true
      submit.textContent = 'Sending…'
    }

    try {
      await fetch(contactFormUrl, {
        method: 'POST',
        mode: 'no-cors',
        body,
      })
      showThanks(form, thanks, errorEl)
    } catch {
      showError(
        errorEl,
        'We could not send your message. Please try again in a moment.',
      )
    } finally {
      if (submit && thanks.hasAttribute('hidden')) {
        submit.disabled = false
        submit.textContent = defaultLabel
      }
    }
  })
}

function boot() {
  initContactForm()
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot)
} else {
  boot()
}