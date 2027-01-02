// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { createBackup, restoreBackup } from './backup'

const FAVORITES = 'bible-app-favorite-verses'
const COLLECTIONS = 'bible-app-collections'
const read = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null')

describe('backup', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips saved items and leaves other keys out', () => {
    localStorage.setItem(FAVORITES, JSON.stringify([{ id: 'JHN.3.16' }]))
    localStorage.setItem('reading-plan-hope', '4')
    localStorage.setItem('unrelated', 'x')
    const file = createBackup()
    localStorage.clear()
    restoreBackup(file)
    expect(read(FAVORITES)).toEqual([{ id: 'JHN.3.16' }])
    expect(localStorage.getItem('reading-plan-hope')).toBe('4')
    expect(localStorage.getItem('unrelated')).toBeNull()
  })

  it('merges with what is already here, without losing or duplicating anything', () => {
    localStorage.setItem(FAVORITES, JSON.stringify([{ id: 'A' }, { id: 'B' }]))
    localStorage.setItem(COLLECTIONS, JSON.stringify([{ id: 'c', verses: [{ id: 'A' }] }]))
    localStorage.setItem('reading-plan-hope', '2')
    const file = createBackup()
    localStorage.setItem(FAVORITES, JSON.stringify([{ id: 'B' }, { id: 'C' }]))
    localStorage.setItem(COLLECTIONS, JSON.stringify([{ id: 'c', verses: [{ id: 'Z' }] }]))
    localStorage.setItem('reading-plan-hope', '5')
    restoreBackup(file)
    expect(read(FAVORITES).map((v: { id: string }) => v.id)).toEqual(['B', 'C', 'A'])
    expect(read(COLLECTIONS)[0].verses).toEqual([{ id: 'Z' }, { id: 'A' }])
    expect(localStorage.getItem('reading-plan-hope')).toBe('5')
  })

  it('rejects files that are not backups', () => {
    expect(() => restoreBackup('not json')).toThrow('INVALID_BACKUP')
    expect(() => restoreBackup('{"data":{}}')).toThrow('INVALID_BACKUP')
    expect(() => restoreBackup('null')).toThrow('INVALID_BACKUP')
  })
})
