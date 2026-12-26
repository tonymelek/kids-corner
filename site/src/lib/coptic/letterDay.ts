import { transliterateCoptic } from './pronounce.ts'

export type CopticWord = { word: string; meaning: string; translit?: string }

export type CopticLetter = {
  letter: string
  lowercase: string
  name: string
  sound: string[]
  words: CopticWord[]
}

const VOWEL_NAMES = new Set([
  'Alpha',
  'Epsilon',
  'Eta',
  'Iota',
  'Omicron',
  'Upsilon',
  'Omega',
])

const SOUND_HINT_WORDS: Record<string, string> = {
  a: 'father',
  v: 'vine',
  b: 'boy',
  g: 'go',
  d: 'David',
  e: 'egg',
  z: 'zoo',
  ee: 'see',
  i: 'it',
  th: 'think',
  y: 'yes',
  k: 'kite',
  l: 'love',
  m: 'Mary',
  n: 'no',
  x: 'box',
  ks: 'books',
  o: 'go',
  p: 'pray',
  r: 'rain',
  s: 'sun',
  t: 'top',
  u: 'you',
  f: 'faith',
  ph: 'phone',
  kh: 'Khmer',
  ps: 'psalm',
  sh: 'shoe',
  h: 'hello',
  j: 'joy',
  ch: 'church',
  ti: 'tea',
}

export function letterCategory(name: string): 'Vowel' | 'Consonant' {
  return VOWEL_NAMES.has(name) ? 'Vowel' : 'Consonant'
}

export function formatLetterSound(sounds: string[]): string {
  if (sounds.length === 1) return sounds[0]
  return `${sounds.slice(0, -1).join(', ')} or ${sounds.at(-1)}`
}

export function letterSoundHint(sounds: string[]): string {
  const primary = sounds[0]
  const sample = SOUND_HINT_WORDS[primary] ?? primary
  return sample
}

export function letterSpeakText(letter: CopticLetter): string {
  const sound = formatLetterSound(letter.sound)
  const hint = letterSoundHint(letter.sound)
  return `${letter.name}. Sounds like ${sound}, ${hint}.`
}

export function wordTranslit(entry: CopticWord): string {
  const saved = entry.translit?.trim()
  if (saved) return saved
  return transliterateCoptic(entry.word)
}

export function wordSpeakText(entry: CopticWord): string {
  const translit = wordTranslit(entry)
  return translit || entry.meaning.replace(/\s*\([^)]*\)/, '').split(',')[0].trim()
}

export type LetterDayWordView = {
  word: string
  meaning: string
  translit: string
  speak: string
}

export type LetterDayView = {
  letter: string
  lowercase: string
  name: string
  category: 'Vowel' | 'Consonant'
  sound: string
  hint: string
  speakText: string
  words: LetterDayWordView[]
}

export function toLetterDayView(letter: CopticLetter): LetterDayView {
  return {
    letter: letter.letter,
    lowercase: letter.lowercase,
    name: letter.name,
    category: letterCategory(letter.name),
    sound: formatLetterSound(letter.sound),
    hint: letterSoundHint(letter.sound),
    speakText: letterSpeakText(letter),
    words: letter.words.map((entry) => {
      const translit = wordTranslit(entry)
      return {
        word: entry.word,
        meaning: entry.meaning,
        translit,
        speak: translit || wordSpeakText(entry),
      }
    }),
  }
}

export function letterOfDayIndex(date = new Date(), total = 31): number {
  if (total <= 0) return 0
  return (date.getDate() - 1) % total
}
