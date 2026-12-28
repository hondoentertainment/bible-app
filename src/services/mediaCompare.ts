import type { MediaComparison, LoadedMediaComparison } from '../types/media'
import { attachVerses } from './themeParallels'

export async function loadMediaComparison(
  comparison: MediaComparison,
): Promise<LoadedMediaComparison> {
  return { ...comparison, ...(await attachVerses(comparison.parallels)) }
}
