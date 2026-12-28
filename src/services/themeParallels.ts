import { TOPICS, type Topic } from '../data/topics'
import type { TopicMatch, Verse } from '../types'
import { matchTheme, rankThemes } from '../utils/themeMatch'
import { fetchPassageMap } from './bibleApi'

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
): { parallels: ThemeParallel[]; topics: Topic[] } {
  const parallels: ThemeParallel[] = []
  const usedLines = new Set<string>()
  const usedStems = new Set<string>()
  const topics: Topic[] = []

  for (const { theme: topic, match } of rankThemes(text, TOPICS)) {
    if (topics.length >= maxTopics || parallels.length >= maxParallels) break
    // Neighbouring topics share keywords; skip one that adds nothing new.
    if (match.stems.every((s) => usedStems.has(s))) continue

    const best = lines
      .filter((line) => allowSharedLine || !usedLines.has(line))
      .map((line) => ({ line, match: matchTheme(line, topic) }))
      .filter((candidate) => candidate.match.score > 0)
      .reduce<{ line: string; match: typeof match } | null>(
        (top, candidate) => (!top || candidate.match.score > top.match.score ? candidate : top),
        null,
      )
    if (!best) continue

    topics.push(topic)
    usedLines.add(best.line)
    match.stems.forEach((s) => usedStems.add(s))
    parallels.push({
      id: `${topic.id}-${parallels.length}`,
      topic,
      line: best.line,
      connection: explain(topic, best.match.words),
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
