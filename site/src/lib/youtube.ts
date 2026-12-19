/** Privacy-enhanced embeds (youtube-nocookie.com). Cookies apply only after the user plays. */
export function youtubeNocookieEmbedUrl(
  videoId: string,
  options?: { autoplay?: boolean },
): string {
  const params = new URLSearchParams({
    rel: '0',
  })
  if (options?.autoplay) params.set('autoplay', '1')
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params}`
}