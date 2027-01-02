/** Rebuilds the theme vectors after editing theme-examples.json: npm run build:themes */
import { readFileSync, writeFileSync } from 'node:fs'
import { loadNodeModel } from './node-model.ts'

const examples: Record<string, string[]> = JSON.parse(
  readFileSync('scripts/theme-examples.json', 'utf8'),
)
const embedLine = await loadNodeModel()

const bytes: number[] = []
for (const lines of Object.values(examples)) {
  for (const line of lines) {
    const vector = await embedLine(line)
    const largest = Math.max(...vector.map(Math.abs))
    for (const x of vector) bytes.push(Math.round((x / largest) * 127))
  }
}

writeFileSync(
  'public/meaning/v1/themes.json',
  JSON.stringify({
    themes: Object.entries(examples).map(([id, lines]) => [id, lines.length]),
    vectors: Buffer.from(Int8Array.from(bytes).buffer).toString('base64'),
  }),
)
console.log(`Wrote ${Object.keys(examples).length} themes`)
