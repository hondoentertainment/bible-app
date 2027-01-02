import type { AppMode } from '../types/media'

const VALID_MODES: AppMode[] = ['subjects', 'stories', 'lyrics', 'quote']

export interface AppUrlState {
  mode: AppMode
  q: string
  storyId: string
  artist: string
  track: string
  quoteTitle: string
  quoteText: string
}

export function readAppUrlState(): AppUrlState {
  const saved = (window.history.state as { app?: AppUrlState } | null)?.app
  if (saved) return saved

  const params = new URLSearchParams(window.location.search)
  const modeParam = params.get('mode')
  const mode = VALID_MODES.includes(modeParam as AppMode) ? (modeParam as AppMode) : 'subjects'

  let quoteText = ''
  const quoteEncoded = params.get('quote')?.trim()
  if (quoteEncoded) {
    try {
      quoteText = decodeURIComponent(escape(atob(quoteEncoded)))
    } catch {
      quoteText = ''
    }
  }

  return {
    mode,
    q: params.get('q')?.trim() ?? '',
    storyId: params.get('story')?.trim() ?? '',
    artist: params.get('artist')?.trim() ?? '',
    track: params.get('track')?.trim() ?? '',
    quoteTitle: params.get('quoteTitle')?.trim() ?? '',
    quoteText,
  }
}

/** What makes two states different places, as opposed to the same place relabelled. */
function placeKey({ mode, q, storyId, artist, track, quoteText }: AppUrlState): string {
  return JSON.stringify([mode, q, storyId, artist, track, quoteText])
}

/** Drops fields that belong to other modes so they cannot leak into a link. */
function forMode(state: Partial<AppUrlState>): AppUrlState {
  const mode = state.mode ?? 'subjects'
  const field = (owner: AppMode, value?: string) => (mode === owner ? (value?.trim() ?? '') : '')
  return {
    mode,
    q: field('subjects', state.q),
    storyId: field('stories', state.storyId),
    artist: field('lyrics', state.artist),
    track: field('lyrics', state.track),
    quoteTitle: field('quote', state.quoteTitle),
    quoteText: field('quote', state.quoteText),
  }
}

function toUrl(state: AppUrlState): string {
  const params = new URLSearchParams()
  if (state.mode !== 'subjects') params.set('mode', state.mode)
  if (state.q) params.set('q', state.q)
  if (state.storyId) params.set('story', state.storyId)
  if (state.artist) params.set('artist', state.artist)
  if (state.track) params.set('track', state.track)
  if (state.quoteTitle) params.set('quoteTitle', state.quoteTitle)
  if (state.quoteText) {
    try {
      const encoded = btoa(unescape(encodeURIComponent(state.quoteText)))
      if (encoded.length <= 1600) params.set('quote', encoded)
    } catch {
      // omit long or invalid quote from URL
    }
  }
  return params.toString() ? `?${params.toString()}` : window.location.pathname
}

/**
 * Mirrors app state in the address bar. Moving to a new place adds a history
 * entry, so the browser and phone Back buttons step through the app.
 */
export function writeAppUrlState(state: Partial<AppUrlState>) {
  const next = forMode(state)
  const samePlace = placeKey(next) === placeKey(readAppUrlState())
  // The full state is kept alongside the URL because long quotes do not fit in it.
  window.history[samePlace ? 'replaceState' : 'pushState']({ app: next }, '', toUrl(next))
}
