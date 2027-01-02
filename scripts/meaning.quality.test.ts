// @vitest-environment node
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadNodeModel } from './node-model'
import evaluation from './meaning-eval.json'
import examples from './theme-examples.json'
import { TOPICS } from '../src/data/topics'
import { rankTopics } from '../src/services/themeRanking'
import { readThemeVectors, scoreThemes, type ThemeVectorFile } from '../src/meaning/themeVectors'

const file = JSON.parse(readFileSync('public/meaning/v1/themes.json', 'utf8')) as ThemeVectorFile
const themes = readThemeVectors(file)
let embedLine: Awaited<ReturnType<typeof loadNodeModel>>

beforeAll(async () => {
  embedLine = await loadNodeModel()
})

async function topThemes(text: string): Promise<string[]> {
  const scores = new Map([[text, scoreThemes(await embedLine(text), themes)]])
  return rankTopics(text, [text], scores).map(({ topic }) => topic.id)
}

describe('theme vectors', () => {
  it('cover every topic and match the example file', () => {
    expect(file.themes.map(([id]) => id).sort()).toEqual(TOPICS.map((t) => t.id).sort())
    expect(file.themes).toEqual(Object.entries(examples).map(([id, lines]) => [id, lines.length]))
  })

  it('were rebuilt after the last change to the examples', async () => {
    for (const { id, examples: vectors } of themes) {
      const lines = examples[id as keyof typeof examples]
      const fresh = await embedLine(lines.at(-1)!)
      const same = fresh.reduce((sum, x, i) => sum + x * vectors.at(-1)![i], 0)
      expect(same, `${id}: run npm run build:themes`).toBeGreaterThan(0.99)
    }
  })
})

// Do not tune to these quotes: they are the only fair measure of the matcher.
describe('held-out quotes', () => {
  const themed = evaluation.heldOut.filter((q) => q.themes.length > 0)
  const ordinary = evaluation.heldOut.filter((q) => q.themes.length === 0)

  it('finds themes the words alone miss', async () => {
    const results = await Promise.all(
      themed.map(async ({ text, themes }) => {
        const wordsOnly = rankTopics(text, [text], null).map(({ topic }) => topic.id)
        const found = await topThemes(text)
        return {
          wordsFirst: themes.includes(wordsOnly[0]),
          first: themes.includes(found[0]),
          anyOfThree: found.slice(0, 3).some((id) => themes.includes(id)),
          shown: found.length > 0,
        }
      }),
    )
    const count = (key: keyof (typeof results)[number]) => results.filter((r) => r[key]).length
    console.info(`of ${themed.length}`, {
      wordsFirst: count('wordsFirst'),
      first: count('first'),
      anyOfThree: count('anyOfThree'),
      shown: count('shown'),
    })
    expect(count('first')).toBeGreaterThanOrEqual(12)
    expect(count('anyOfThree')).toBeGreaterThanOrEqual(15)
  })

  it('leaves ordinary sentences alone', async () => {
    const matched = await Promise.all(ordinary.map(async ({ text }) => (await topThemes(text)).length > 0))
    expect(matched.filter(Boolean).length).toBeLessThanOrEqual(2)
  })
})
