import type { Page } from '@playwright/test'

/**
 * Stands in for API.Bible with its real response shape. It matters that the
 * returned id is the canonical one ("1CO.13.4-1CO.13.7"), not the shorthand the
 * app stores ("1CO.13.4-7"), and that verse numbers arrive inline as "[4]".
 */
export async function mockBibleApi(page: Page) {
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const passage = url.pathname.match(/\/passages\/(.+)$/)
    if (passage) {
      const id = decodeURIComponent(passage[1])
      const verse = id.match(/^\w+\.\d+\.(\d+)/)?.[1]
      const content = verse
        ? `     [${verse}] Text of ${id}. \n`
        : `     [1] Opening of ${id}. [2] Second verse. [16] Sixteenth verse. \n`
      return route.fulfill({ json: { data: { id, reference: `Ref ${id}`, content } } })
    }
    if (url.pathname.endsWith('/search') && url.pathname.includes('/bibles/')) {
      return route.fulfill({ json: { data: { verses: [] } } })
    }
    if (url.pathname.endsWith('/status')) return route.fulfill({ json: { configured: true } })
    if (url.pathname === '/api/lyrics') {
      return route.fulfill({ json: { plainLyrics: 'I hold on to hope\nYour mercy finds me here' } })
    }
    return route.fulfill({ status: 404, json: { error: 'not mocked' } })
  })
}
