import { getTopicById, TOPICS, type Topic } from '../data/topics'
import type { ThemeScores } from '../meaning/themeVectors'
import { rankThemes } from '../utils/themeMatch'

/** Each line's closeness to every theme. */
export type LineScores = Map<string, ThemeScores>

/** Tuned on scripts/meaning-eval.json: ordinary sentences rarely reach it. */
export const MEANING_THRESHOLD = 0.38
/** A theme much further off than the best one is usually noise. */
const MEANING_SPREAD = 0.12
export const WORD_BONUS = 0.04
const MAX_WORD_SCORE = 6
/** Below this a shared word is a coincidence: “nobody calls” is not about a calling. */
const UNRELATED = 0.2

interface RankedTopic {
  topic: Topic
  score: number
  stems: string[]
  byMeaning: boolean
}

/** Themes in the text, strongest first, by its words and, when available, its meaning. */
export function rankTopics(text: string, lines: string[], meaning: LineScores | null): RankedTopic[] {
  const byWords = new Map(rankThemes(text, TOPICS).map(({ theme, match }) => [theme.id, match]))
  if (!meaning) {
    return [...byWords].map(([id, match]) => ({
      topic: getTopicById(id)!,
      score: match.score,
      stems: match.stems,
      byMeaning: false,
    }))
  }

  const ranked = TOPICS.map((topic) => {
    const closeness = Math.max(0, ...lines.map((line) => meaning.get(line)?.[topic.id] ?? 0))
    const match = byWords.get(topic.id)
    return {
      topic,
      score: closeness + WORD_BONUS * Math.min(match?.score ?? 0, MAX_WORD_SCORE),
      stems: closeness >= UNRELATED ? (match?.stems ?? []) : [],
      byMeaning: closeness >= MEANING_THRESHOLD,
    }
  })
    .filter(({ byMeaning, stems }) => byMeaning || stems.length > 0)
    .sort((a, b) => b.score - a.score)

  return ranked.filter(
    ({ score, stems }) => stems.length > 0 || score >= ranked[0].score - MEANING_SPREAD,
  )
}
