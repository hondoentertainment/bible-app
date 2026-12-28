import { TOPICS } from '../data/topics'
import { normalizePassageId } from '../services/bibleApi'
import { getChapterPassageId } from './passageContext'

/** Up to `limit` passages listed under the same topics as this verse (or its chapter). */
export function getCrossReferences(verseId: string, limit = 3): string[] {
  const id = normalizePassageId(verseId)
  const chapter = getChapterPassageId(id)

  const exact = TOPICS.filter((t) => t.verseIds.some((v) => normalizePassageId(v) === id))
  const related =
    exact.length > 0
      ? exact
      : TOPICS.filter((t) =>
          t.verseIds.some((v) => getChapterPassageId(normalizePassageId(v)) === chapter),
        )

  const refs = related
    .flatMap((t) => t.verseIds)
    .filter((v) => normalizePassageId(v) !== id)
  return [...new Set(refs)].slice(0, limit)
}
