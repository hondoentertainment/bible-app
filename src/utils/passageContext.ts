/** Derive API.Bible chapter passage id from a verse or range id (e.g. JHN.3.16 → JHN.3). */
export function getChapterPassageId(verseId: string): string {
  const parts = verseId.split('.')
  if (parts.length >= 2) return `${parts[0]}.${parts[1].split('-')[0]}`
  return verseId
}

export function isChapterPassage(passageId: string): boolean {
  return /^\w+\.\d+$/.test(passageId)
}

/** First and last verse of a passage id, or null for a whole chapter. */
export function getVerseRange(passageId: string): [number, number] | null {
  const [start, end = start] = passageId.split('-')
  const first = Number(start.split('.')[2])
  const last = Number(end.split('.').at(-1))
  return first && last ? [first, last] : null
}

export function stripVerseNumbers(text: string): string {
  return text.replace(/\[\d+\]\s*/g, '').trim()
}

/** Splits "[1] In the… [2] Now the…" into numbered verses. */
export function splitVerses(text: string): Array<{ number: number | null; text: string }> {
  return text
    .split(/(?=\[\d+\])/)
    .map((part) => {
      const match = part.match(/^\[(\d+)\]\s*([\s\S]*)$/)
      return match
        ? { number: Number(match[1]), text: match[2].trim() }
        : { number: null, text: part.trim() }
    })
    .filter((v) => v.text)
}
