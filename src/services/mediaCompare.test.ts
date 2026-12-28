import { afterEach, describe, expect, it, vi } from 'vitest'
import { MEDIA_COMPARISONS } from '../data/media-comparisons'
import { loadMediaComparison } from './mediaCompare'

vi.mock('../hooks/useReadingSettings', () => ({ getReadingSettings: () => ({ showEsv: false }) }))

afterEach(() => vi.unstubAllGlobals())

describe('loadMediaComparison', () => {
  it('shows every listed passage, including ranges the API renames', async () => {
    // Like API.Bible, answer with the id that was requested over the wire.
    vi.stubGlobal('fetch', async (url: string) => {
      const id = decodeURIComponent(url.split('/passages/')[1].split('?')[0])
      return { ok: true, status: 200, json: async () => ({ data: { id, reference: id, content: '[1] Text' } }) }
    })

    for (const comparison of MEDIA_COMPARISONS) {
      const loaded = await loadMediaComparison(comparison)
      for (const parallel of loaded.parallels) {
        expect(parallel.verses.length, `${comparison.id} / ${parallel.id}`).toBe(parallel.verseIds.length)
        expect(parallel.verses.every((v) => v.text === 'Text')).toBe(true)
      }
    }
  })

  it('says so when no passage could be loaded', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 503 }))
    const uncached = {
      ...MEDIA_COMPARISONS[0],
      parallels: [{ ...MEDIA_COMPARISONS[0].parallels[0], verseIds: ['OBA.1.4'] }],
    }
    const loaded = await loadMediaComparison(uncached)
    expect(loaded.apiUnavailable).toBe(true)
  })
})
