import { describe, expect, it } from 'vitest'
import { findThemeParallels } from './themeParallels'
import { rankTopics } from './themeRanking'

const options = { maxParallels: 5, versesPerParallel: 2, maxTopics: 8, allowSharedLine: true }

describe('ranking by words and meaning', () => {
  it('shows a theme the words never name, and says why', () => {
    const line = 'The coat still hangs by the door.'
    const meaning = new Map([[line, { grief: 0.6, work: 0.2 }]])
    const { parallels } = findThemeParallels(line, [line], options, meaning)
    expect(parallels.map((p) => p.topic.id)).toEqual(['grief'])
    expect(parallels[0].connection).toContain('Close in meaning to this line.')
  })

  it('leaves out themes that are far behind the closest one', () => {
    const line = 'Nobody calls.'
    const ranked = rankTopics(line, [line], new Map([[line, { loneliness: 0.7, hope: 0.45 }]]))
    expect(ranked.map((r) => r.topic.id)).toEqual(['loneliness'])
  })

  it('still names the matched word when there is one', () => {
    const line = 'I hold on to hope.'
    const { parallels } = findThemeParallels(line, [line], options, new Map([[line, { hope: 0.5 }]]))
    expect(parallels[0].connection).toContain('Matched on “hope”')
  })

  it('finds nothing in an ordinary sentence', () => {
    const line = 'Turn the dial to the second mark.'
    expect(rankTopics(line, [line], new Map([[line, { work: 0.3 }]]))).toEqual([])
  })
})
