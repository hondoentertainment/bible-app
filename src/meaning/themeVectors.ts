import { DIMENSIONS, normalise } from './embed.ts'

/** Written by scripts/build-theme-vectors.ts from scripts/theme-examples.json. */
export interface ThemeVectorFile {
  /** Topic id and how many example vectors belong to it, in order. */
  themes: Array<[id: string, examples: number]>
  /** All example vectors as signed bytes, base64-encoded. */
  vectors: string
}

interface ThemeVectors {
  id: string
  examples: Float32Array[]
  average: Float32Array
}

export type ThemeScores = Record<string, number>

export function readThemeVectors(file: ThemeVectorFile): ThemeVectors[] {
  const bytes = Int8Array.from(atob(file.vectors), (c) => c.charCodeAt(0))
  let offset = 0
  return file.themes.map(([id, count]) => {
    const examples = Array.from({ length: count }, () => {
      const vector = normalise(Float32Array.from(bytes.subarray(offset, offset + DIMENSIONS)))
      offset += DIMENSIONS
      return vector
    })
    const sum = new Float32Array(DIMENSIONS)
    for (const example of examples) example.forEach((x, i) => (sum[i] += x))
    return { id, examples, average: normalise(sum) }
  })
}

function similarity(a: Float32Array, b: Float32Array): number {
  let total = 0
  for (let i = 0; i < a.length; i++) total += a[i] * b[i]
  return total
}

/** Mostly the closest single example, steadied by the theme's overall direction. */
export function scoreThemes(line: Float32Array, themes: ThemeVectors[]): ThemeScores {
  return Object.fromEntries(
    themes.map(({ id, examples, average }) => [
      id,
      0.6 * Math.max(...examples.map((e) => similarity(line, e))) + 0.4 * similarity(line, average),
    ]),
  )
}
