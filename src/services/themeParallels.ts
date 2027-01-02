import type { Topic } from '../data/topics'
import type { TopicMatch, Verse } from '../types'
import { matchTheme } from '../utils/themeMatch'
import { fetchPassageMap } from './bibleApi'
import { MEANING_THRESHOLD, rankTopics, WORD_BONUS, type LineScores } from './themeRanking'

export interface ThemeParallel {
  id: string
  topic: Topic
  line: string
  connection: string
  verseIds: string[]
}

interface ThemeParallelOptions {
  maxParallels: number
  versesPerParallel: number
  maxTopics: number
  /** A short quote may be a single sentence that speaks to several themes. */
  allowSharedLine?: boolean
}

export function toTopicMatches(topics: Topic[]): TopicMatch[] {
  return topics.map((topic) => ({
    topicId: topic.id,
    topicName: topic.name,
    description: topic.description,
    score: 0,
    verseIds: topic.verseIds,
  }))
}

function explain(topic: Topic, words: string[]): string {
  if (words.length === 0) return `${topic.description}. Close in meaning to this line.`
  const quoted = words.slice(0, 3).map((w) => `“${w}”`)
  const list =
    quoted.length > 1 ? `${quoted.slice(0, -1).join(', ')} and ${quoted.at(-1)}` : quoted[0]
  return `${topic.description}. Matched on ${list} in this line.`
}

/**
 * Pairs lines of a text with the themes they speak to. Returns nothing when
 * the text has no recognisable theme, so the UI can say so.
 */
export function findThemeParallels(
  text: string,
  lines: string[],
  { maxParallels, versesPerParallel, maxTopics, allowSharedLine = false }: ThemeParallelOptions,
  meaning: LineScores | null = null,
): { parallels: ThemeParallel[]; topics: Topic[] } {
  const parallels: ThemeParallel[] = []
  const usedLines = new Set<string>()
  const usedStems = new Set<string>()
  const topics: Topic[] = []

  for (const { topic, stems, byMeaning } of rankTopics(text, lines, meaning)) {
    if (topics.length >= maxTopics || parallels.length >= maxParallels) break
    // Neighbouring topics share keywords; skip one that adds nothing new.
    if (!byMeaning && stems.every((s) => usedStems.has(s))) continue

    let best: { line: string; words: string[]; score: number } | null = null
    for (const line of lines) {
      if (!allowSharedLine && usedLines.has(line)) continue
      const match = matchTheme(line, topic)
      const closeness = meaning?.get(line)?.[topic.id] ?? 0
      if (match.score === 0 && closeness < MEANING_THRESHOLD) continue
      const score = closeness + WORD_BONUS * match.score
      if (!best || score > best.score) best = { line, words: match.words, score }
    }
    if (!best) continue

    topics.push(topic)
    usedLines.add(best.line)
    stems.forEach((s) => usedStems.add(s))
    parallels.push({
      id: `${topic.id}-${parallels.length}`,
      topic,
      line: best.line,
      connection: explain(topic, best.words),
      verseIds: topic.verseIds.slice(0, versesPerParallel),
    })
  }

  return { parallels, topics }
}

/** Fills in verse text for each parallel, keeping the order its ids are listed in. */
export async function attachVerses<T extends { verseIds: string[] }>(
  parallels: T[],
): Promise<{ parallels: Array<T & { verses: Verse[] }>; apiUnavailable: boolean }> {
  let verses = new Map<string, Verse>()
  let apiUnavailable = false

  try {
    verses = await fetchPassageMap(parallels.flatMap((p) => p.verseIds))
  } catch (err) {
    if (!(err instanceof Error && err.message === 'API_UNAVAILABLE')) throw err
    apiUnavailable = true
  }

  return {
    parallels: parallels.map((p) => ({
      ...p,
      verses: p.verseIds.map((id) => verses.get(id)).filter((v): v is Verse => v !== undefined),
    })),
    apiUnavailable,
  }
}
