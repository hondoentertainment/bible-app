import { splitVerses } from '../utils/passageContext'

interface NumberedTextProps {
  text: string
  /** Inclusive verse range to pick out within a chapter. */
  highlight?: [number, number] | null
}

/** Renders "[16] For God…" as a superscript verse number followed by its text. */
export function NumberedText({ text, highlight }: NumberedTextProps) {
  return splitVerses(text).map((verse, i) => {
    const isTarget =
      highlight && verse.number !== null && verse.number >= highlight[0] && verse.number <= highlight[1]
    const body = (
      <>
        {verse.number !== null && (
          <sup className="mr-1 font-sans text-[0.65em] font-semibold text-gold">{verse.number}</sup>
        )}
        {verse.text}{' '}
      </>
    )
    return isTarget ? (
      <mark key={i} className="rounded bg-gold/20 text-ink">
        {body}
      </mark>
    ) : (
      <span key={i}>{body}</span>
    )
  })
}
