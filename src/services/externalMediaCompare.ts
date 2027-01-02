import { scoreLinesByMeaning } from '../meaning/meaning'
import { extractCompareLines } from './textCompare'
import { attachVerses, findThemeParallels, toTopicMatches } from './themeParallels'
import type {
  BookSearchResult,
  ExternalMediaCompareOptions,
  ExternalMediaComparisonResult,
  MovieSearchResult,
  QuoteComparisonResult,
  TvSearchResult,
} from '../types/externalMedia'
import { DEFAULT_EXTERNAL_COMPARE_OPTIONS } from '../types/externalMedia'
import type { TopicMatch } from '../types'
import type { LoadedParallel } from '../types/media'

async function compareTextToScripture(
  text: string,
  kind: 'book' | 'movie' | 'tv' | 'generic',
  options: ExternalMediaCompareOptions,
): Promise<{
  parallels: LoadedParallel[]
  matchedTopics: TopicMatch[]
  apiUnavailable: boolean
}> {
  const { maxParallels, versesPerParallel, maxTopics } = {
    ...DEFAULT_EXTERNAL_COMPARE_OPTIONS,
    ...options,
  }

  const lines = extractCompareLines(text, kind)
  const { parallels, topics } = findThemeParallels(
    text,
    lines,
    {
      maxParallels: maxParallels!,
      versesPerParallel: versesPerParallel!,
      maxTopics: maxTopics!,
      allowSharedLine: kind === 'generic',
    },
    await scoreLinesByMeaning(lines),
  )

  const loaded = await attachVerses(
    parallels.map(({ id, topic, line, connection, verseIds }) => ({
      id,
      theme: topic.name,
      mediaLine: { text: line },
      connection,
      verseIds,
    })),
  )

  return { ...loaded, matchedTopics: toTopicMatches(topics) }
}

export async function compareQuoteToScripture(
  quoteText: string,
  title: string,
  options: ExternalMediaCompareOptions = {},
): Promise<QuoteComparisonResult> {
  const trimmed = quoteText.trim()
  const displayTitle = title.trim() || 'Your quote'

  const { parallels, matchedTopics, apiUnavailable } = await compareTextToScripture(
    trimmed,
    'generic',
    options,
  )

  return {
    title: displayTitle,
    quoteText: trimmed,
    parallels,
    matchedTopics,
    apiUnavailable,
  }
}

export async function searchBooks(query: string): Promise<BookSearchResult[]> {
  const response = await fetch(`/api/books/search?q=${encodeURIComponent(query)}`)
  if (!response.ok) throw new Error('Book search failed')
  const data = (await response.json()) as { books: BookSearchResult[] }
  return data.books
}

export async function searchMovies(query: string): Promise<MovieSearchResult[]> {
  const response = await fetch(`/api/movies/search?q=${encodeURIComponent(query)}`)

  if (response.status === 503) {
    const data = (await response.json()) as { code?: string }
    if (data.code === 'TMDB_NOT_CONFIGURED') {
      throw new Error('TMDB_NOT_CONFIGURED')
    }
  }

  if (!response.ok) throw new Error('Movie search failed')
  const data = (await response.json()) as { movies: MovieSearchResult[] }
  return data.movies
}

async function fetchBookDetailsClient(id: string): Promise<{
  description: string
  firstSentence: string
  title: string
}> {
  const response = await fetch(`/api/books/details?id=${encodeURIComponent(id)}`)
  if (response.status === 404) throw new Error('DESCRIPTION_NOT_FOUND')
  if (!response.ok) throw new Error('Book details lookup failed')
  return (await response.json()) as { description: string; firstSentence: string; title: string }
}

export async function fetchMovieDetails(id: string): Promise<MovieSearchResult> {
  const response = await fetch(`/api/movies/details?id=${encodeURIComponent(id)}`)
  if (response.status === 404) throw new Error('MOVIE_NOT_FOUND')
  if (!response.ok) throw new Error('Movie details lookup failed')
  const data = (await response.json()) as { movie: MovieSearchResult }
  return data.movie
}

export async function searchTv(query: string): Promise<TvSearchResult[]> {
  const response = await fetch(`/api/tv/search?q=${encodeURIComponent(query)}`)

  if (response.status === 503) {
    const data = (await response.json()) as { code?: string }
    if (data.code === 'TMDB_NOT_CONFIGURED') {
      throw new Error('TMDB_NOT_CONFIGURED')
    }
  }

  if (!response.ok) throw new Error('TV search failed')
  const data = (await response.json()) as { shows: TvSearchResult[] }
  return data.shows
}

export async function fetchTvDetails(id: string): Promise<TvSearchResult> {
  const response = await fetch(`/api/tv/details?id=${encodeURIComponent(id)}`)
  if (response.status === 404) throw new Error('TV_NOT_FOUND')
  if (!response.ok) throw new Error('TV details lookup failed')
  const data = (await response.json()) as { show: TvSearchResult }
  return data.show
}

function buildMovieCompareText(movie: MovieSearchResult | TvSearchResult): string {
  const parts = [movie.tagline, movie.overview].filter((p) => p && p.trim())
  return parts.join('\n\n')
}

export async function compareBookToScripture(
  book: BookSearchResult,
  options: ExternalMediaCompareOptions = {},
): Promise<ExternalMediaComparisonResult> {
  let description = ''
  let firstSentence = ''
  let descriptionUnavailable = false

  try {
    const details = await fetchBookDetailsClient(book.id)
    description = details.description
    firstSentence = details.firstSentence
  } catch (err) {
    if (err instanceof Error && err.message === 'DESCRIPTION_NOT_FOUND') {
      descriptionUnavailable = true
    } else {
      throw err
    }
  }

  const creator = book.authors.join(', ') || 'Unknown author'
  const compareText =
    [firstSentence, description].filter(Boolean).join('\n\n') || `${book.title} by ${creator}`

  const { parallels, matchedTopics, apiUnavailable } = await compareTextToScripture(
    compareText,
    'book',
    options,
  )

  return {
    type: 'book',
    title: book.title,
    creator,
    year: book.year,
    summary: (description || firstSentence).slice(0, 280) || `Compare themes in ${book.title} with Scripture.`,
    coverUrl: book.coverUrl,
    externalUrl: book.goodreadsUrl,
    externalLabel: 'Goodreads',
    parallels,
    matchedTopics,
    apiUnavailable,
    descriptionUnavailable,
  }
}

export async function compareMovieToScripture(
  movie: MovieSearchResult,
  options: ExternalMediaCompareOptions = {},
): Promise<ExternalMediaComparisonResult> {
  let resolved = movie
  try {
    resolved = await fetchMovieDetails(movie.id)
  } catch {
    // use search result if details fail
  }

  const creator = resolved.year ? `Released ${resolved.year}` : ''
  const compareText = buildMovieCompareText(resolved)

  if (!compareText.trim()) {
    return {
      type: 'movie',
      title: resolved.title,
      creator,
      year: resolved.year,
      summary: `Compare themes in ${resolved.title} with Scripture.`,
      coverUrl: resolved.posterUrl,
      externalUrl: resolved.letterboxdUrl,
      externalLabel: 'Letterboxd',
      parallels: [],
      matchedTopics: [],
      descriptionUnavailable: true,
    }
  }

  const { parallels, matchedTopics, apiUnavailable } = await compareTextToScripture(
    compareText,
    'movie',
    options,
  )

  return {
    type: 'movie',
    title: resolved.title,
    creator,
    year: resolved.year,
    summary: compareText.slice(0, 280),
    coverUrl: resolved.posterUrl,
    externalUrl: resolved.letterboxdUrl,
    externalLabel: 'Letterboxd',
    parallels,
    matchedTopics,
    apiUnavailable,
  }
}

export async function compareTvToScripture(
  show: TvSearchResult,
  options: ExternalMediaCompareOptions = {},
): Promise<ExternalMediaComparisonResult> {
  let resolved = show
  try {
    resolved = await fetchTvDetails(show.id)
  } catch {
    // use search result if details fail
  }

  const creator = resolved.year ? `First aired ${resolved.year}` : ''
  const compareText = buildMovieCompareText(resolved)

  if (!compareText.trim()) {
    return {
      type: 'tv',
      title: resolved.title,
      creator,
      year: resolved.year,
      summary: `Compare themes in ${resolved.title} with Scripture.`,
      coverUrl: resolved.posterUrl,
      externalUrl: resolved.tmdbUrl,
      externalLabel: 'TMDB',
      parallels: [],
      matchedTopics: [],
      descriptionUnavailable: true,
    }
  }

  const { parallels, matchedTopics, apiUnavailable } = await compareTextToScripture(
    compareText,
    'tv',
    options,
  )

  return {
    type: 'tv',
    title: resolved.title,
    creator,
    year: resolved.year,
    summary: compareText.slice(0, 280),
    coverUrl: resolved.posterUrl,
    externalUrl: resolved.tmdbUrl,
    externalLabel: 'TMDB',
    parallels,
    matchedTopics,
    apiUnavailable,
  }
}
