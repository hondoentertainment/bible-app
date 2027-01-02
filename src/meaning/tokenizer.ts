/** WordPiece tokenizer matching the lower-cased vocabulary the model was trained with. */
const CLS = 101
const SEP = 102
const UNKNOWN = 100
const MAX_TOKENS = 128

export type Vocab = Map<string, number>

export function parseVocab(file: string): Vocab {
  return new Map(file.split('\n').filter(Boolean).map((piece, i) => [piece.trimEnd(), i]))
}

function wordPieces(word: string, vocab: Vocab): number[] {
  const ids: number[] = []
  let start = 0
  while (start < word.length) {
    const prefix = start > 0 ? '##' : ''
    let end = word.length
    while (end > start && !vocab.has(prefix + word.slice(start, end))) end--
    if (end === start) return [UNKNOWN]
    ids.push(vocab.get(prefix + word.slice(start, end))!)
    start = end
  }
  return ids
}

export function encode(text: string, vocab: Vocab): number[] {
  const plain = text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
  const words = plain.match(/[\p{L}\p{N}]+|[^\p{L}\p{N}\s]/gu) ?? []
  const ids = words.flatMap((word) => wordPieces(word, vocab))
  return [CLS, ...ids.slice(0, MAX_TOKENS - 2), SEP]
}
