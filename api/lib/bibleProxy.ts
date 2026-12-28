const NIV_BIBLE_ID = 'de4e12af7f28f599-02'
const ESV_BIBLE_ID = 'f421fe272da76204-01'

const ALLOWED_PATH = new RegExp(
  `^/bibles/(?:${NIV_BIBLE_ID}|${ESV_BIBLE_ID})/(?:search|passages/[A-Z0-9.-]+)$`,
)

/**
 * The proxy spends the site's own API.Bible key, so it only forwards the two
 * calls the app makes rather than anything a visitor asks for.
 */
export function isAllowedBiblePath(path: string): boolean {
  return ALLOWED_PATH.test(path)
}

/**
 * Lets Vercel's edge answer repeat requests. One subject search needs about 25
 * passages, which would otherwise eat into the daily API.Bible quota each time.
 */
export const BIBLE_CACHE_CONTROL = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400'
