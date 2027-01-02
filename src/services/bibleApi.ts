import { NIV_BIBLE_ID, searchTopics, type Topic } from '../data/topics'
import { ESV_BIBLE_ID } from '../data/translations'
import { scoreLinesByMeaning } from '../meaning/meaning'
import { getReadingSettings } from '../hooks/useReadingSettings'
import type { BibleSearchResponse, SearchResult, TopicMatch, Verse } from '../types'
import { getChapterPassageId, stripVerseNumbers } from '../utils/passageContext'
import { formatPassageId } from '../utils/formatPassage'
import { looksLikePassageReference, parsePassageReference } from '../utils/passageLookup'
import { rankTopics } from './themeRanking'

const API_BASE = '/api/bible'
const verseCache = new Map<string, Verse>()
const pendingPassages = new Map<string, Promise<Verse>>()

function cacheKey(bibleId: string, passageId: string) {
  return `${bibleId}:${passageId}`
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/¶/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function isChapterId(normalizedId: string): boolean {
  return normalizedId.split('.').length === 2
}

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids)]
}

/** API.Bible book codes that differ from common abbreviations. */
const BOOK_CODE_FIXES: Record<string, string> = {
  PHI: 'PHP',
  PHL: 'PHP',
  MAR: 'MRK',
  NAH: 'NAM',
  EZE: 'EZK',
  SON: 'SNG',
  SOL: 'SNG',
  JUDG: 'JDG',
}

/**
 * Normalizes a stored passage id into the exact form API.Bible expects:
 * fixes non-standard book codes and expands shorthand verse ranges
 * (e.g. `1CO.13.4-7` → `1CO.13.4-1CO.13.7`).
 */
export function normalizePassageId(id: string): string {
  const [rawBook, chapter, ...rest] = id.trim().split('.')
  const book = BOOK_CODE_FIXES[rawBook] ?? rawBook

  if (chapter === undefined) return book
  if (rest.length === 0) return `${book}.${chapter}`

  const versePart = rest.join('.')
  const hyphenIndex = versePart.indexOf('-')
  if (hyphenIndex === -1) {
    return `${book}.${chapter}.${versePart}`
  }

  const startVerse = versePart.slice(0, hyphenIndex)
  const endToken = versePart.slice(hyphenIndex + 1)

  // Already a fully-qualified range end (e.g. "PHP.4.7"): normalize it recursively.
  if (endToken.includes('.')) {
    return `${book}.${chapter}.${startVerse}-${normalizePassageId(endToken)}`
  }

  return `${book}.${chapter}.${startVerse}-${book}.${chapter}.${endToken}`
}

async function bibleFetch<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`)

  if (response.status === 503) {
    throw new Error('API_UNAVAILABLE')
  }

  if (response.status === 404 || response.status === 400) {
    throw new Error('PASSAGE_NOT_FOUND')
  }

  if (!response.ok) {
    throw new Error(`BIBLE_API_ERROR_${response.status}`)
  }

  return response.json() as Promise<T>
}

async function fetchPassageFromBible(bibleId: string, passageId: string): Promise<Verse> {
  const normalizedId = normalizePassageId(passageId)
  const key = cacheKey(bibleId, normalizedId)
  const cached = verseCache.get(key)
  if (cached) return cached

  // Several cards can ask for the same passage at once; share one request.
  const pending = pendingPassages.get(key)
  if (pending) return pending

  const request = loadPassage(bibleId, normalizedId, key).finally(() => pendingPassages.delete(key))
  pendingPassages.set(key, request)
  return request
}

async function loadPassage(bibleId: string, normalizedId: string, key: string): Promise<Verse> {
  const data = await bibleFetch<{
    data?: { id?: string; reference?: string; content?: string; text?: string }
  }>(
    `/bibles/${bibleId}/passages/${encodeURIComponent(normalizedId)}?content-type=text&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=true`,
  )

  const text = stripHtml(data.data?.content ?? data.data?.text ?? '')
  const verse: Verse = {
    id: data.data?.id ?? normalizedId,
    reference: data.data?.reference ?? formatPassageId(normalizedId),
    // Chapters keep their "[16]" markers so readers can find a verse; short
    // passages read, copy and speak better without them.
    text: isChapterId(normalizedId) ? text : stripVerseNumbers(text),
  }

  verseCache.set(key, verse)
  return verse
}

async function attachEsvIfEnabled(verse: Verse, passageId: string): Promise<Verse> {
  if (!getReadingSettings().showEsv) return verse
  try {
    const esv = await fetchPassageFromBible(ESV_BIBLE_ID, passageId)
    return {
      ...verse,
      secondaryText: esv.text,
      secondaryReference: `${esv.reference} (ESV)`,
    }
  } catch {
    return verse
  }
}

export async function fetchPassage(passageId: string): Promise<Verse> {
  const niv = await fetchPassageFromBible(NIV_BIBLE_ID, passageId)
  return attachEsvIfEnabled(niv, passageId)
}

/**
 * Loads passages keyed by the id that was asked for. API.Bible answers with its
 * own canonical id ("1CO.13.4-7" comes back as "1CO.13.4-1CO.13.7"), so looking
 * results up by the returned id silently loses every range.
 *
 * Throws API_UNAVAILABLE when nothing at all could be loaded.
 */
export async function fetchPassageMap(passageIds: string[]): Promise<Map<string, Verse>> {
  const ids = uniqueIds(passageIds)
  const results = await Promise.allSettled(ids.map((id) => fetchPassage(id)))
  const verses = new Map<string, Verse>()
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') verses.set(ids[i], result.value)
  })

  if (ids.length > 0 && verses.size === 0) throw new Error('API_UNAVAILABLE')
  return verses
}

export async function fetchPassages(passageIds: string[]): Promise<Verse[]> {
  return [...(await fetchPassageMap(passageIds)).values()]
}

export async function searchBibleText(query: string, limit = 20): Promise<Verse[]> {
  const data = await bibleFetch<BibleSearchResponse>(
    `/bibles/${NIV_BIBLE_ID}/search?query=${encodeURIComponent(query)}&limit=${limit}&sort=relevance`,
  )

  const verses = (data.data?.verses ?? []).map((verse) => ({
    id: verse.id,
    reference: verse.reference ?? verse.id,
    text: stripVerseNumbers(stripHtml(verse.content ?? verse.text ?? '')),
    source: 'api' as const,
  }))

  return Promise.all(verses.map(async (v) => attachEsvIfEnabled(v, v.id)))
}

function buildTopicMatches(topics: Topic[]): TopicMatch[] {
  return topics.map((topic) => ({
    topicId: topic.id,
    topicName: topic.name,
    description: topic.description,
    score: 0,
    verseIds: topic.verseIds,
  }))
}

export async function searchByReference(reference: string): Promise<SearchResult> {
  const passageId = parsePassageReference(reference)
  if (!passageId) {
    return { verses: [], matchedTopics: [], query: reference, source: 'topics' }
  }

  try {
    const verse = await fetchPassage(passageId)
    return {
      verses: [{ ...verse, source: 'reference' }],
      matchedTopics: [],
      query: reference,
      source: 'api',
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'PASSAGE_NOT_FOUND') {
      throw new Error(`We couldn’t find ${reference.trim()}. Check the chapter and verse numbers.`)
    }
    return {
      verses: [],
      matchedTopics: [],
      query: reference,
      source: 'topics',
      apiUnavailable: true,
      unavailableIds: [passageId],
    }
  }
}

/** Themes for a search. A phrase or sentence is also read for its meaning when that is on. */
async function findTopics(query: string): Promise<Topic[]> {
  const byWords = searchTopics(query)
  if (query.split(/\s+/).length < 3) return byWords
  const meaning = await scoreLinesByMeaning([query])
  if (!meaning) return byWords
  const closest = rankTopics(query, [query], meaning)
    .slice(0, 4)
    .map(({ topic }) => topic)
  return [...new Set([...closest, ...byWords])]
}

export async function searchBySubject(query: string): Promise<SearchResult> {
  const trimmed = query.trim()
  if (!trimmed) {
    return { verses: [], matchedTopics: [], query: trimmed, source: 'topics' }
  }

  if (looksLikePassageReference(trimmed)) {
    return searchByReference(trimmed)
  }

  const matchedTopics = await findTopics(trimmed)
  const topicVerseIds = uniqueIds(matchedTopics.flatMap((topic) => topic.verseIds))

  let apiVerses: Verse[] = []
  let topicVerses: Verse[] = []

  const [topicResults, apiResults] = await Promise.allSettled([
    fetchPassages(topicVerseIds.slice(0, 24)),
    searchBibleText(trimmed, 15),
  ])

  if (topicResults.status === 'fulfilled') {
    topicVerses = topicResults.value.map((v) => ({ ...v, source: 'topics' as const }))
  }
  if (apiResults.status === 'fulfilled') apiVerses = apiResults.value

  // An empty answer is only "no results" if the service actually answered.
  const searchFailed =
    apiResults.status === 'rejected' &&
    !(apiResults.reason instanceof Error && apiResults.reason.message === 'PASSAGE_NOT_FOUND')
  const apiUnavailable =
    topicVerses.length === 0 &&
    apiVerses.length === 0 &&
    (topicResults.status === 'rejected' || searchFailed)

  const seen = new Set<string>()
  const verses: Verse[] = []

  for (const verse of [...topicVerses, ...apiVerses]) {
    if (seen.has(verse.id)) continue
    seen.add(verse.id)
    verses.push(verse)
  }

  const source: SearchResult['source'] =
    topicVerses.length > 0 && apiVerses.length > 0
      ? 'both'
      : apiVerses.length > 0
        ? 'api'
        : 'topics'

  return {
    verses,
    matchedTopics: buildTopicMatches(matchedTopics),
    query: trimmed,
    source,
    apiUnavailable,
  }
}

export async function fetchChapterContext(verseId: string): Promise<Verse> {
  const chapterId = getChapterPassageId(verseId)
  return fetchPassage(chapterId)
}

export async function getTopicVerses(topicId: string): Promise<SearchResult> {
  const topic = searchTopics(topicId)[0]
  if (!topic) {
    return { verses: [], matchedTopics: [], query: topicId, source: 'topics' }
  }

  try {
    const verses = await fetchPassages(topic.verseIds)
    return {
      verses: verses.map((v) => ({ ...v, source: 'topics' as const })),
      matchedTopics: buildTopicMatches([topic]),
      query: topic.name,
      source: 'topics',
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'API_UNAVAILABLE') {
      return {
        verses: [],
        matchedTopics: buildTopicMatches([topic]),
        query: topic.name,
        source: 'topics',
        apiUnavailable: true,
      }
    }
    throw err
  }
}
