#!/usr/bin/env node
/**
 * Add English transliteration (coptic-pronounce) to each word in data/coptic/letters.json.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const lettersPath = path.resolve(__dirname, '../data/coptic/letters.json')
const pronounceMjs = path.resolve(
  __dirname,
  '../site/node_modules/coptic-pronounce/dist/index.mjs',
)
const { pronounce } = await import(pathToFileURL(pronounceMjs).href)

function normalize(text) {
  return String(text || '')
    .replace(/[\u0300-\u036f\uFE20-\uFE2F]/g, '')
    .trim()
}

function translit(word) {
  const text = normalize(word)
  if (!text) return ''
  try {
    return pronounce(text, 'en').trim()
  } catch {
    return ''
  }
}

const letters = JSON.parse(fs.readFileSync(lettersPath, 'utf8'))
let updated = 0

for (const entry of letters) {
  for (const w of entry.words) {
    const next = translit(w.word)
    if (w.translit !== next) {
      w.translit = next
      updated += 1
    }
  }
}

fs.writeFileSync(lettersPath, `${JSON.stringify(letters, null, 2)}\n`)
console.log(`letters.json: ${updated} transliteration(s) updated`)