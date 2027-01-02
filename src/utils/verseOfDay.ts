import { TOPICS } from '../data/topics'
import {
  getFallbackVerseById,
  getFallbackVerseForDay,
  type FallbackVerse,
} from '../data/fallbackVerses'

export interface VerseOfDaySelection {
  verseId: string
  topicId: string
  topicName: string
  dateKey: string
}

/** The reader's own calendar day. UTC would switch the verse mid-evening in the Americas. */
export function dateKeyFor(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Day of the year, counted in calendar days so daylight saving cannot repeat one. */
function dayIndex(date: Date = new Date()): number {
  const oneDay = 1000 * 60 * 60 * 24
  return (
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
      Date.UTC(date.getFullYear(), 0, 0)) /
    oneDay
  )
}

/** Deterministic daily verse from curated topic pools. */
export function getVerseOfDay(date: Date = new Date()): VerseOfDaySelection {
  const day = dayIndex(date)
  const topic = TOPICS[day % TOPICS.length]
  const verseId = topic.verseIds[day % topic.verseIds.length]

  return {
    verseId,
    topicId: topic.id,
    topicName: topic.name,
    dateKey: dateKeyFor(date),
  }
}

/**
 * Resolves a bundled fallback verse to display when the live API is
 * unavailable. Prefers bundled text for the selected verse; otherwise picks a
 * deterministic curated verse for the day.
 */
export function getFallbackVerseOfDay(date: Date = new Date()): FallbackVerse {
  const selection = getVerseOfDay(date)
  return getFallbackVerseById(selection.verseId) ?? getFallbackVerseForDay(dayIndex(date))
}
