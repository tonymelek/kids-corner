import { pronounce } from 'coptic-pronounce'

/** Strip combining marks that can break coptic-pronounce. */
export function normalizeCopticForPronounce(text: string): string {
  return text.replace(/[\u0300-\u036f\uFE20-\uFE2F]/g, '').trim()
}

/** Bohairic → English phonetic transliteration; empty string on failure. */
export function transliterateCoptic(text: string): string {
  const normalized = normalizeCopticForPronounce(text)
  if (!normalized) return ''
  try {
    const out = pronounce(normalized, 'en')
    return typeof out === 'string' ? out.trim() : ''
  } catch {
    return ''
  }
}