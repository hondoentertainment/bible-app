import * as ort from 'onnxruntime-web/wasm'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { embed } from './embed'
import { scoreThemes, readThemeVectors, type ThemeScores, type ThemeVectorFile } from './themeVectors'
import { parseVocab, type Vocab } from './tokenizer'
import { MODEL_CACHE } from './cacheName'

export type WorkerRequest = { lines: string[]; id: number }
export type WorkerResponse =
  | { type: 'progress'; fraction: number }
  | { type: 'ready' }
  | { type: 'failed' }
  | { type: 'scores'; id: number; scores: ThemeScores[] }
  | { type: 'scoreFailed'; id: number }

const BASE = `${import.meta.env.BASE_URL}meaning/v1/`
/** Unpacked sizes, used only to draw the progress bar. */
const WASM_BYTES = 14_848_852
const MODEL_BYTES = 15_200_000

const post = (message: WorkerResponse) => self.postMessage(message)

let received = 0
async function download(url: string): Promise<Uint8Array<ArrayBuffer>> {
  // Kept on the device so later visits, including offline ones, skip the download.
  const cache = await caches.open(MODEL_CACHE).catch(() => null)
  const saved = await cache?.match(url)
  const response = saved ?? (await fetch(url))
  // A missing file is answered with the app's own page, which is no use here.
  if (!response.ok || response.headers.get('Content-Type')?.includes('text/html')) {
    throw new Error(`Could not download ${url}`)
  }

  const chunks: Uint8Array<ArrayBuffer>[] = []
  const reader = response.body!.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    post({ type: 'progress', fraction: Math.min(1, received / (WASM_BYTES + MODEL_BYTES)) })
  }
  const blob = new Blob(chunks)
  if (!saved) {
    const type = response.headers.get('Content-Type') ?? 'application/octet-stream'
    // A full disk or private window only means downloading again next time.
    await cache?.put(url, new Response(blob, { headers: { 'Content-Type': type } })).catch(() => {})
  }
  return new Uint8Array(await blob.arrayBuffer())
}

async function unzip(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function load() {
  const [wasm, model, vocabFile, themeFile] = await Promise.all([
    download(wasmUrl),
    download(`${BASE}minilm-int8.bin`).then(unzip),
    download(`${BASE}vocab.txt`),
    download(`${BASE}themes.json`),
  ])
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmBinary = wasm.buffer
  const text = new TextDecoder()
  const session = await ort.InferenceSession.create(model)
  const vocab: Vocab = parseVocab(text.decode(vocabFile))
  const themes = readThemeVectors(JSON.parse(text.decode(themeFile)) as ThemeVectorFile)
  return async (line: string) => scoreThemes(await embed(line, session, vocab, ort.Tensor), themes)
}

const model = load()
model.then(
  () => post({ type: 'ready' }),
  () => post({ type: 'failed' }),
)

// The model handles one line at a time, so requests wait their turn.
let queue: Promise<unknown> = Promise.resolve()

self.addEventListener('message', ({ data: { id, lines } }: MessageEvent<WorkerRequest>) => {
  queue = queue.then(async () => {
    try {
      const score = await model
      const scores: ThemeScores[] = []
      for (const line of lines) scores.push(await score(line))
      post({ type: 'scores', id, scores })
    } catch {
      post({ type: 'scoreFailed', id })
    }
  })
})
