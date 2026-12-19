import watch from '@data/watch.json'

export type WatchVideo = {
  youtubeId: string
  title: string
  ref?: string
  duration?: string
  category: string
}

const YOUTUBE_ID = /^[\w-]{6,32}$/

export function isYoutubeId(value: string): boolean {
  return YOUTUBE_ID.test(value)
}

export function getWatchVideos(): WatchVideo[] {
  return watch.rows.flatMap((row) =>
    row.items
      .filter((item): item is typeof item & { youtubeId: string } => 'youtubeId' in item && !!item.youtubeId)
      .map((item) => ({
        youtubeId: item.youtubeId,
        title: item.title,
        ref: 'ref' in item ? item.ref : undefined,
        duration: 'duration' in item ? item.duration : undefined,
        category: row.title,
      })),
  )
}

export function getWatchVideo(id: string): WatchVideo | undefined {
  if (!isYoutubeId(id)) return undefined
  return getWatchVideos().find((v) => v.youtubeId === id)
}