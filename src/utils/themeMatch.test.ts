import { describe, expect, it } from 'vitest'
import { TOPICS, searchTopics } from '../data/topics'
import { matchTheme, rankThemes, stem } from './themeMatch'

const themes = (text: string) => rankThemes(text, TOPICS).map(({ theme }) => theme.id)

describe('stem', () => {
  it('brings inflections of a word together', () => {
    expect(new Set(['love', 'loves', 'loved', 'loving'].map(stem)).size).toBe(1)
    expect(new Set(['call', 'called', 'calling'].map(stem)).size).toBe(1)
    expect(stem('worries')).toBe(stem('worry'))
  })
})

describe('rankThemes', () => {
  it('does not find words inside other words', () => {
    expect(themes('We walked through the forest with an interesting pair of gloves.')).toEqual([])
  })

  it('finds nothing in text without a theme', () => {
    expect(themes('The quarterly invoice is due on Friday at noon.')).toEqual([])
  })

  it('does not let a single everyday word set a theme', () => {
    expect(themes('I have one at home.')).toEqual([])
  })

  it('recognises inflected and derived words', () => {
    expect(themes('She was forgiven, forgiving in turn')).toContain('forgiveness')
    expect(themes('a hopeful heart')).toContain('hope')
  })

  it('ranks a multi-word phrase above a single word', () => {
    expect(themes('Fear not, for the enemy flees')[0]).toBe('courage')
  })
})

describe('matchTheme', () => {
  it('reports the words as written, for the explanation', () => {
    const love = TOPICS.find((t) => t.id === 'love')!
    expect(matchTheme('He loved with compassion', love).words).toEqual(['loved', 'compassion'])
  })
})

describe('searchTopics with natural phrases', () => {
  it('finds the subject inside a longer search', () => {
    expect(searchTopics('dealing with grief')[0].id).toBe('grief')
  })

  it('still suggests from the first letters', () => {
    expect(searchTopics('forg')[0].id).toBe('forgiveness')
  })
})
