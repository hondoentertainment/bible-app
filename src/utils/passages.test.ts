import { describe, expect, it } from 'vitest'
import { BIBLE_CACHE_CONTROL, isAllowedBiblePath } from '../../api/lib/bibleProxy'
import { ESV_BIBLE_ID, NIV_BIBLE_ID } from '../data/translations'
import { getCrossReferences } from './crossReferences'
import { formatPassageId } from './formatPassage'
import { getChapterPassageId, getVerseRange, splitVerses, stripVerseNumbers } from './passageContext'
import { isOldTestament, parsePassageReference } from './passageLookup'
import { getVerseOfDay } from './verseOfDay'

describe('parsePassageReference, as people type', () => {
  it.each([
    ['Psalm 23', 'PSA.23'],
    ['1 Cor 13:4–7', '1CO.13.4-7'],
    ['1cor 13:4', '1CO.13.4'],
    ['II Tim 1:7', '2TI.1.7'],
    ['First John 4:8', '1JN.4.8'],
    ['Gen. 1:1', 'GEN.1.1'],
    ['Jn 3.16', 'JHN.3.16'],
    ['Song of Solomon 2:1', 'SNG.2.1'],
    ['Jude 5', 'JUD.1.5'],
    ['John 3:16-3', 'JHN.3.16'],
  ])('%s', (input, id) => expect(parsePassageReference(input)).toBe(id))

  it('leaves ordinary searches alone', () => {
    expect(parsePassageReference('job')).toBeNull()
    expect(parsePassageReference('top 10')).toBeNull()
  })
})

describe('passage helpers', () => {
  it('names passages in every id style', () => {
    expect(formatPassageId('1CO.13.4-1CO.13.7')).toBe('1 Corinthians 13:4-7')
    expect(formatPassageId('PHI.4.6-7')).toBe('Philippians 4:6-7')
    expect(formatPassageId('PSA.23')).toBe('Psalm 23')
    expect(formatPassageId('NAM.1.7')).toBe('Nahum 1:7')
  })

  it('reads chapter and verses from ranges', () => {
    expect(getChapterPassageId('1CO.13.4-1CO.13.7')).toBe('1CO.13')
    expect(getVerseRange('1CO.13.4-1CO.13.7')).toEqual([4, 7])
    expect(getVerseRange('JHN.3.16')).toEqual([16, 16])
    expect(getVerseRange('PSA.23')).toBeNull()
  })

  it('separates verse numbers from text', () => {
    expect(stripVerseNumbers('[16] For God [17] For')).toBe('For God For')
    expect(splitVerses('[1] One [2] Two')).toEqual([
      { number: 1, text: 'One' },
      { number: 2, text: 'Two' },
    ])
  })

  it('files Nahum under the Old Testament by its API code', () => {
    expect(isOldTestament('NAM.1.7')).toBe(true)
  })

  it('relates a verse to others on its topic, never to itself', () => {
    const refs = getCrossReferences('PHP.4.6-PHP.4.7')
    expect(refs.length).toBeGreaterThan(0)
    expect(refs).not.toContain('PHI.4.6-7')
  })
})

describe('verse of the day', () => {
  it('holds all day and changes at local midnight, including on daylight-saving days', () => {
    for (const [month, day] of [[2, 14], [6, 1], [10, 1]]) {
      const start = getVerseOfDay(new Date(2026, month, day, 0, 1))
      const end = getVerseOfDay(new Date(2026, month, day, 23, 59))
      const next = getVerseOfDay(new Date(2026, month, day + 1, 0, 1))
      expect(end).toEqual(start)
      expect(next.dateKey).not.toBe(start.dateKey)
      expect(next.topicId).not.toBe(start.topicId)
    }
  })
})

describe('Bible proxy', () => {
  it('allows the calls the app makes, for both translations', () => {
    expect(isAllowedBiblePath(`/bibles/${NIV_BIBLE_ID}/search`)).toBe(true)
    expect(isAllowedBiblePath(`/bibles/${ESV_BIBLE_ID}/passages/1CO.13.4-1CO.13.7`)).toBe(true)
    expect(BIBLE_CACHE_CONTROL).toContain('s-maxage')
  })

  it('refuses anything else on the site’s key', () => {
    expect(isAllowedBiblePath('/bibles')).toBe(false)
    expect(isAllowedBiblePath('/bibles/other-bible/search')).toBe(false)
    expect(isAllowedBiblePath(`/bibles/${NIV_BIBLE_ID}/passages/../../x`)).toBe(false)
  })
})
