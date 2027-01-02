import { scoreLinesByMeaning } from '../meaning/meaning'
import { extractCompareLines } from './textCompare'
import { attachVerses, findThemeParallels, toTopicMatches } from './themeParallels'
import type { SpotifyTrackResult } from '../types/lyrics'
import type { LyricsComparisonResult, ManualTrackInput, CompareOptions } from '../types/lyrics'
import { DEFAULT_COMPARE_OPTIONS } from '../types/lyrics'

export interface SpotifySearchResponse {
  tracks: SpotifyTrackResult[]
  configured: boolean
}

export interface SpotifyStatusResponse {
  configured: boolean
}

export async function getSpotifyStatus(): Promise<boolean> {
  try {
    const response = await fetch('/api/spotify/search?q=test')
    if (response.status === 503) {
      const data = (await response.json()) as { code?: string }
      return data.code !== 'SPOTIFY_NOT_CONFIGURED'
    }
    return response.ok || response.status === 502
  } catch {
    return false
  }
}

export async function searchSpotify(query: string): Promise<SpotifyTrackResult[]> {
  const response = await fetch(`/api/spotify/search?q=${encodeURIComponent(query)}`)

  if (response.status === 503) {
    const data = (await response.json()) as { code?: string }
    if (data.code === 'SPOTIFY_NOT_CONFIGURED') {
      throw new Error('SPOTIFY_NOT_CONFIGURED')
    }
  }

  if (!response.ok) {
    throw new Error('Spotify search failed')
  }

  const data = (await response.json()) as SpotifySearchResponse
  return data.tracks
}

export async function fetchTrackLyrics(artist: string, track: string): Promise<string> {
  const params = new URLSearchParams({ artist, track })
  const response = await fetch(`/api/lyrics?${params}`)

  if (response.status === 404) {
    throw new Error('LYRICS_NOT_FOUND')
  }

  if (!response.ok) {
    throw new Error('Lyrics lookup failed')
  }

  const data = (await response.json()) as { plainLyrics: string }
  return data.plainLyrics
}

function toTrackResult(input: ManualTrackInput): SpotifyTrackResult {
  return {
    id: `manual-${input.name}-${input.artist}`.replace(/\s+/g, '-').toLowerCase(),
    name: input.name,
    artist: input.artist,
    album: input.album ?? '',
    albumArtUrl: input.albumArtUrl ?? null,
    previewUrl: null,
    spotifyUrl: input.spotifyUrl ?? '',
  }
}

export async function compareLyricsToScripture(
  trackInput: SpotifyTrackResult | ManualTrackInput,
  lyrics: string,
  options: CompareOptions = {},
): Promise<LyricsComparisonResult> {
  const { maxParallels, versesPerParallel, maxTopics } = {
    ...DEFAULT_COMPARE_OPTIONS,
    ...options,
  }

  const track = 'id' in trackInput && 'spotifyUrl' in trackInput
    ? trackInput as SpotifyTrackResult
    : toTrackResult(trackInput as ManualTrackInput)

  const lines = extractCompareLines(lyrics, 'song')

  const { parallels, topics } = findThemeParallels(
    lyrics,
    lines,
    { maxParallels, versesPerParallel, maxTopics },
    await scoreLinesByMeaning(lines),
  )

  const loaded = await attachVerses(
    parallels.map(({ id, topic, line, connection, verseIds }) => ({
      id,
      lyricLine: line,
      theme: topic.name,
      topicId: topic.id,
      connection,
      verseIds,
    })),
  )

  return {
    track,
    lyrics,
    ...loaded,
    matchedTopics: toTopicMatches(topics),
  }
}

export async function compareTrackFromSpotify(
  track: SpotifyTrackResult,
  options: CompareOptions = {},
): Promise<LyricsComparisonResult> {
  let lyrics: string
  try {
    lyrics = await fetchTrackLyrics(track.artist, track.name)
  } catch (err) {
    if (err instanceof Error && err.message === 'LYRICS_NOT_FOUND') {
      return {
        track,
        lyrics: '',
        parallels: [],
        matchedTopics: [],
        lyricsUnavailable: true,
      }
    }
    throw err
  }

  return compareLyricsToScripture(track, lyrics, options)
}
