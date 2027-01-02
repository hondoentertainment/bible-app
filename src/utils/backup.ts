/** Everything the reader has made or chosen lives under these localStorage keys. */
const KEY_PATTERN = /^(bible-app-|reading-plan-)/
const APP_ID = 'scripture-search'

interface BackupFile {
  app: typeof APP_ID
  version: 1
  savedAt: string
  data: Record<string, string>
}

export function createBackup(now: Date = new Date()): string {
  const data: Record<string, string> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key && KEY_PATTERN.test(key)) data[key] = localStorage.getItem(key) ?? ''
  }
  const file: BackupFile = { app: APP_ID, version: 1, savedAt: now.toISOString(), data }
  return JSON.stringify(file, null, 2)
}

function parseList(raw: string | null): Array<Record<string, unknown>> | null {
  try {
    const value: unknown = JSON.parse(raw ?? '')
    return Array.isArray(value) && value.every((v) => v && typeof v === 'object') ? value : null
  } catch {
    return null
  }
}

/** Keeps what is on this device and adds what only the backup has. */
function mergeLists(current: string, incoming: string): string | null {
  const mine = parseList(current)
  const theirs = parseList(incoming)
  if (!mine || !theirs) return null

  const idOf = (item: Record<string, unknown>) => String(item.id ?? item.key ?? JSON.stringify(item))
  const merged = new Map(mine.map((item) => [idOf(item), item]))
  for (const item of theirs) {
    const existing = merged.get(idOf(item))
    if (!existing) {
      merged.set(idOf(item), item)
    } else if (Array.isArray(existing.verses) && Array.isArray(item.verses)) {
      // The same collection on both sides: combine its verses.
      const verses = mergeLists(JSON.stringify(existing.verses), JSON.stringify(item.verses))
      if (verses) merged.set(idOf(item), { ...existing, verses: JSON.parse(verses) })
    }
  }
  return JSON.stringify([...merged.values()])
}

/** Adds a backup to this device without removing anything. Throws if the file is not one of ours. */
export function restoreBackup(contents: string): void {
  let file: Partial<BackupFile>
  try {
    file = JSON.parse(contents) as Partial<BackupFile>
  } catch {
    throw new Error('INVALID_BACKUP')
  }
  if (file?.app !== APP_ID || !file.data || typeof file.data !== 'object') {
    throw new Error('INVALID_BACKUP')
  }

  for (const [key, value] of Object.entries(file.data)) {
    if (!KEY_PATTERN.test(key) || typeof value !== 'string') continue
    const current = localStorage.getItem(key)
    if (current === null) {
      localStorage.setItem(key, value)
    } else if (key.startsWith('reading-plan-')) {
      const furthest = Math.max(Number(current) || 0, Number(value) || 0)
      localStorage.setItem(key, String(furthest))
    } else {
      const merged = mergeLists(current, value)
      if (merged) localStorage.setItem(key, merged)
    }
  }
}
