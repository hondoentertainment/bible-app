import type { InferenceSession, Tensor, TypedTensor } from 'onnxruntime-web/wasm'
import { encode, type Vocab } from './tokenizer.ts'

export const DIMENSIONS = 384

type TensorConstructor = new (
  type: 'int64',
  data: BigInt64Array,
  dims: number[],
) => TypedTensor<'int64'>

export function normalise(vector: Float32Array): Float32Array {
  const length = Math.hypot(...vector) || 1
  return vector.map((x) => x / length)
}

/** Turns a line of text into a vector; lines that mean similar things point the same way. */
export async function embed(
  text: string,
  session: InferenceSession,
  vocab: Vocab,
  TensorClass: TensorConstructor,
): Promise<Float32Array> {
  const ids = encode(text, vocab)
  const tensor = (values: number[]) =>
    new TensorClass('int64', BigInt64Array.from(values, BigInt), [1, ids.length])

  const output: Record<string, Tensor> = await session.run({
    input_ids: tensor(ids),
    attention_mask: tensor(ids.map(() => 1)),
    token_type_ids: tensor(ids.map(() => 0)),
  })
  const hidden = output[session.outputNames[0]].data as Float32Array

  const mean = new Float32Array(DIMENSIONS)
  for (let i = 0; i < hidden.length; i++) mean[i % DIMENSIONS] += hidden[i]
  return normalise(mean)
}
