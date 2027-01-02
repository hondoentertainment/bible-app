/** Runs the browser's model in Node, so checks and theme vectors use exactly what ships. */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as ort from 'onnxruntime-web/wasm'
import { embed } from '../src/meaning/embed.ts'
import { parseVocab } from '../src/meaning/tokenizer.ts'

const MODEL_DIR = 'public/meaning/v1'

export async function loadNodeModel(): Promise<(text: string) => Promise<Float32Array>> {
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmBinary = new Uint8Array(
    readFileSync('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'),
  ).buffer
  const session = await ort.InferenceSession.create(
    new Uint8Array(gunzipSync(readFileSync(`${MODEL_DIR}/minilm-int8.bin`))),
  )
  const vocab = parseVocab(readFileSync(`${MODEL_DIR}/vocab.txt`, 'utf8'))
  return (text) => embed(text, session, vocab, ort.Tensor)
}
