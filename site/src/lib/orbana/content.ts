import orbanaData from '@data/lessons/orbana.json'

export type PartKey =
  | 'center'
  | 'apostles'
  | 'holes'
  | 'inscription'
  | 'circle'

export type PartInfo = {
  category: string
  title: string
  description: string
  hint: string
}

export type JourneySlide =
  | {
      id: string
      type: 'welcome'
      title: string
      text: string
    }
  | {
      id: string
      type: 'making'
      title: string
      text: string
      image: string
      thumbnail?: string
      imageAlt: string
      focusKey?: PartKey
    }
  | {
      id: string
      type: 'blend'
      title: string
      text: string
      image: string
      thumbnail?: string
      imageAlt: string
      focusKey: PartKey
    }
  | {
      id: string
      type: 'part'
      focusKey: PartKey
    }
  | {
      id: string
      type: 'revision'
      title: string
      text: string
    }
  | {
      id: string
      type: 'practice'
      title: string
      text: string
    }

export const partInfo = orbanaData.partInfo as Record<PartKey, PartInfo>
export const sacredFeatures = orbanaData.sacredFeatures as {
  key: PartKey
  label: string
  listOnly?: boolean
}[]
export const journey = orbanaData.journey as JourneySlide[]
export const quizQuestions = orbanaData.quizQuestions
export const matchPairs = orbanaData.matchPairs

export function resolvePartKey(id: string): PartKey {
  if (id.startsWith('apostle')) return 'apostles'
  if (id.startsWith('hole')) return 'holes'
  if (id in partInfo) return id as PartKey
  return 'center'
}

export default orbanaData