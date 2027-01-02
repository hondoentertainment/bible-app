import { useSyncExternalStore } from 'react'
import { MODEL_CACHE } from './cacheName'
import type { WorkerRequest, WorkerResponse } from './meaning.worker'
import type { ThemeScores } from './themeVectors'

/**
 * Optional matching by meaning. The model runs in a worker on this device, so
 * it costs nothing to run, but it is a large download and stays off until asked for.
 */
export type MeaningStatus = 'off' | 'idle' | 'loading' | 'ready' | 'failed'

interface MeaningState {
  status: MeaningStatus
  /** 0 to 1 while loading. */
  progress: number
}

const STORAGE_KEY = 'scripture-meaning-matching'
/** Long texts repeat themselves; this keeps a comparison to a few seconds on a phone. */
const MAX_LINES = 60
const STARTUP_LIMIT_MS = 10_000

let state: MeaningState = { status: readPreference() ? 'idle' : 'off', progress: 0 }
let worker: Worker | null = null
let nextId = 0
const waiting = new Map<number, (scores: ThemeScores[] | null) => void>()
const listeners = new Set<() => void>()

function readPreference(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

function savePreference(on: boolean) {
  try {
    if (on) localStorage.setItem(STORAGE_KEY, 'on')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Without storage the choice lasts for this visit only.
  }
}

function setState(next: MeaningState) {
  state = next
  listeners.forEach((listener) => listener())
}

function stopWorker() {
  worker?.terminate()
  worker = null
  waiting.forEach((resolve) => resolve(null))
  waiting.clear()
}

function fail() {
  stopWorker()
  setState({ status: 'failed', progress: 0 })
}

function startWorker(): Worker {
  const started = new Worker(new URL('./meaning.worker.ts', import.meta.url), { type: 'module' })
  started.addEventListener('message', ({ data }: MessageEvent<WorkerResponse>) => {
    if (started !== worker) return
    if (data.type === 'progress') {
      // Redraw once per percent, not once per network chunk.
      const progress = Math.floor(data.fraction * 100) / 100
      if (state.status === 'loading' && progress !== state.progress) setState({ ...state, progress })
    } else if (data.type === 'ready') setState({ status: 'ready', progress: 1 })
    else if (data.type === 'failed') fail()
    else {
      waiting.get(data.id)?.(data.type === 'scores' ? data.scores : null)
      waiting.delete(data.id)
    }
  })
  started.addEventListener('error', () => {
    if (started === worker) fail()
  })
  return started
}

export function turnOnMeaning() {
  if (worker) return
  savePreference(true)
  setState({ status: 'loading', progress: 0 })
  worker = startWorker()
}

export function turnOffMeaning() {
  savePreference(false)
  stopWorker()
  setState({ status: 'off', progress: 0 })
  if ('caches' in globalThis) caches.delete(MODEL_CACHE).catch(() => {})
}

/**
 * How close each line comes to each theme, or null when matching by meaning is
 * off or could not load, in which case callers match by words alone.
 */
export async function scoreLinesByMeaning(lines: string[]): Promise<Map<string, ThemeScores> | null> {
  // During the first download, answer by words now; the page compares again once it is ready.
  if (state.status !== 'idle' && state.status !== 'ready') return null
  if (lines.length === 0) return null
  // Already on this device from an earlier visit, so it starts quietly.
  worker ??= startWorker()

  const unique = [...new Set(lines)].slice(0, MAX_LINES)
  const id = nextId++
  const target = worker
  const scores = await new Promise<ThemeScores[] | null>((resolve) => {
    waiting.set(id, resolve)
    // The browser may have cleared the saved copy; don't hold results up for a download.
    if (state.status === 'idle') setTimeout(() => state.status === 'idle' && resolve(null), STARTUP_LIMIT_MS)
    target.postMessage({ id, lines: unique } satisfies WorkerRequest)
  })
  return scores && new Map(unique.map((line, i) => [line, scores[i]]))
}

export function useMeaning(): MeaningState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
}
