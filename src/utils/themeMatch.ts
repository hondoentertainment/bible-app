/**
 * Whole-word theme matching.
 *
 * Plain substring checks made "forest" match "rest" and "gloves" match "love".
 * Here text and keywords are compared word by word after light stemming, and
 * everyday words ("one", "home", "good") cannot establish a theme on their own.
 */

const MATCH_THRESHOLD = 2
const STRONG = 2
const WEAK = 1
const PHRASE = 4

/** Keywords too common in ordinary prose to mean much by themselves. */
const WEAK_KEYWORDS = new Set([
  'agree', 'authority', 'battle', 'beginning', 'body', 'bought', 'bread', 'bright', 'brother',
  'call', 'called', 'change', 'child', 'children', 'coming', 'command', 'consider', 'content',
  'control', 'cup', 'daughter', 'daughters', 'depend', 'desire', 'direction', 'earth', 'enough',
  'escape', 'fair', 'family', 'fast', 'favor', 'fight', 'filled', 'follow', 'free', 'future',
  'gather', 'gift', 'gifts', 'give', 'good', 'grow', 'guard', 'guest', 'health', 'help', 'helper',
  'home', 'honor', 'host', 'invite', 'job', 'judge', 'kind', 'knowledge', 'lead', 'leader', 'learn',
  'life', 'light', 'made', 'mission', 'money', 'near', 'needs', 'one', 'parent', 'path', 'poor',
  'power', 'provide', 'questions', 'read', 'reflect', 'released', 'rest', 'return', 'rich', 'rules',
  'safe', 'save', 'saved', 'service', 'son', 'sons', 'spirit', 'stranger', 'strong', 'study',
  'supply', 'tell', 'together', 'train', 'trial', 'trouble', 'true', 'turn', 'wait', 'water',
  'welcome', 'win', 'wonder', 'work', 'worth',
])

export interface ThemeKeywords {
  name: string
  keywords: string[]
}

export interface ThemeMatch {
  score: number
  /** The words as they appear in the text, for explaining the match. */
  words: string[]
  /** Stemmed keywords that matched, for spotting overlapping themes. */
  stems: string[]
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/'s\b/g, '')
    .replace(/[^\p{L}\p{N}']+/gu, ' ')
    .split(' ')
    .map((w) => w.replace(/^'+|'+$/g, ''))
    .filter(Boolean)
}

/** Reduces an inflected word to a comparable stem ("loved", "loving", "loves" → "lov"). */
export function stem(word: string): string {
  let w = word
  if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`
  else {
    const suffix = ['ing', 'ed', 'es', 'ly', 's'].find(
      (s) => w.endsWith(s) && w.length - s.length >= 3 && !(s === 's' && w.endsWith('ss')),
    )
    if (suffix) w = w.slice(0, -suffix.length)
  }
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1)
  if (w.length > 3 && w.at(-1) === w.at(-2) && !w.endsWith('ss')) w = w.slice(0, -1)
  return w
}

/** A word in the text also counts as its root: "hopeful" speaks to "hope". */
function wordForms(word: string): string[] {
  const forms = [stem(word)]
  const root = word.replace(/(fully|ful|fulness)$/, '')
  if (root !== word && root.length >= 3) forms.push(stem(root))
  return forms
}

interface PreparedText {
  words: string[]
  forms: string[][]
}

function prepare(text: string): PreparedText {
  const words = tokenize(text)
  return { words, forms: words.map(wordForms) }
}

function findPhrase(text: PreparedText, phrase: string[]): number {
  for (let i = 0; i + phrase.length <= text.words.length; i++) {
    if (phrase.every((part, j) => text.forms[i + j].includes(part))) return i
  }
  return -1
}

export function matchTheme(text: string | PreparedText, theme: ThemeKeywords): ThemeMatch {
  const prepared = typeof text === 'string' ? prepare(text) : text
  const match: ThemeMatch = { score: 0, words: [], stems: [] }

  for (const keyword of [...theme.keywords, theme.name]) {
    const parts = tokenize(keyword).map(stem)
    const key = parts.join(' ')
    if (parts.length === 0 || match.stems.includes(key)) continue

    const index = findPhrase(prepared, parts)
    if (index === -1) continue

    match.stems.push(key)
    const found = prepared.words.slice(index, index + parts.length).join(' ')
    if (!match.words.includes(found)) match.words.push(found)
    match.score +=
      parts.length > 1 ? PHRASE : WEAK_KEYWORDS.has(keyword.toLowerCase()) ? WEAK : STRONG
  }

  return match
}

/** Themes genuinely present in the text, strongest first. */
export function rankThemes<T extends ThemeKeywords>(
  text: string,
  themes: T[],
): Array<{ theme: T; match: ThemeMatch }> {
  const prepared = prepare(text)
  return themes
    .map((theme) => ({ theme, match: matchTheme(prepared, theme) }))
    .filter(({ match }) => match.score >= MATCH_THRESHOLD)
    .sort((a, b) => b.match.score - a.match.score)
}
