import censerData from '@data/lessons/censer.json'

export type CenserPartKey =
  | 'all'
  | 'bowl'
  | 'dome'
  | 'coal'
  | 'smoke'
  | 'chains'
  | 'bells'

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
      type: 'part'
      focusKey: CenserPartKey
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

export const partInfo = censerData.partInfo as Record<CenserPartKey, PartInfo>
export const sacredFeatures = censerData.sacredFeatures as {
  key: CenserPartKey
  label: string
}[]
export const journey = censerData.journey as JourneySlide[]
export const quizQuestions = censerData.quizQuestions

export function resolvePartKey(id: string): CenserPartKey {
  if (id in partInfo) return id as CenserPartKey
  return 'all'
}

export default censerData
