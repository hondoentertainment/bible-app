import { useEffect, useMemo, useState } from 'react'
import {
  MEDIA_TYPE_LABELS,
  STORIES_COMPARE_STEPS,
  getComparisonsByType,
  getFeaturedStories,
  getMediaComparison,
} from '../data/media-comparisons'
import {
  addRecentStory,
  getRecentStories,
  removeRecentStory,
} from '../hooks/useRecentMedia'
import type { MediaComparison, MediaType } from '../types/media'
import { MediaComparisonView } from './MediaComparisonView'
import { ExternalMediaSearch } from './ExternalMediaSearch'

interface MediaShowcaseProps {
  onSelect?: (comparison: MediaComparison) => void
  onExploreTheme?: (topicName: string) => void
  initialStoryId?: string
  onStoryUrlChange?: (storyId: string | null) => void
  onOpenStory?: (storyId: string) => void
  onOpenSong?: (artist: string, track: string) => void
}

type StorySection = 'book' | 'movie' | 'tv'

const STORY_SECTIONS: Array<{ id: StorySection; label: string; description: string }> = [
  {
    id: 'book',
    label: 'Books',
    description: 'Novels, classics, and speeches compared with Scripture',
  },
  {
    id: 'movie',
    label: 'Movies',
    description: 'Films and famous lines matched to biblical themes',
  },
  {
    id: 'tv',
    label: 'TV',
    description: 'TV series themes compared with NIV passages',
  },
]

function sectionFromStoryType(type: MediaType): StorySection {
  if (type === 'movie' || type === 'tv' || type === 'book') return type
  return 'book'
}

export function MediaShowcase({
  onSelect,
  onExploreTheme,
  initialStoryId,
  onStoryUrlChange,
  onOpenStory,
  onOpenSong,
}: MediaShowcaseProps) {
  // The open story lives in the URL, so theme trails and Back can change it from outside.
  const selected = initialStoryId ? (getMediaComparison(initialStoryId) ?? null) : null
  const [section, setSection] = useState<StorySection>(() =>
    selected ? sectionFromStoryType(selected.type) : 'book',
  )
  const [search, setSearch] = useState('')
  const [recentIds, setRecentIds] = useState<string[]>(() => getRecentStories())

  useEffect(() => {
    if (selected) setSection(sectionFromStoryType(selected.type))
  }, [selected])

  const items = useMemo(() => {
    const base = getComparisonsByType(section)
    const q = search.trim().toLowerCase()
    if (!q) return base
    return base.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.creator?.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.parallels.some((p) => p.theme.toLowerCase().includes(q)),
    )
  }, [section, search])

  const featuredStories = getFeaturedStories(section)
  const recentStories = recentIds
    .map((id) => getMediaComparison(id))
    .filter((item): item is MediaComparison => item !== undefined)
    .filter((item) => item.type === section)

  const activeSection = STORY_SECTIONS.find((s) => s.id === section)!

  function handleSelect(comparison: MediaComparison) {
    setSection(sectionFromStoryType(comparison.type))
    setRecentIds(addRecentStory(comparison.id))
    onSelect?.(comparison)
    onStoryUrlChange?.(comparison.id)
  }

  function handleBack() {
    onStoryUrlChange?.(null)
  }

  function handleSectionChange(next: StorySection) {
    setSection(next)
    setSearch('')
  }

  if (selected) {
    return (
      <MediaComparisonView
        comparison={selected}
        onBack={handleBack}
        onExploreTheme={onExploreTheme}
        onStoryUrlChange={onStoryUrlChange}
        onOpenStory={onOpenStory}
        onOpenSong={onOpenSong}
      />
    )
  }

  return (
    <section className="w-full animate-fade-in-up" aria-label="Stories and Scripture">
      <div className="mb-8 text-center">
        <h2 className="font-display text-2xl font-semibold text-navy sm:text-3xl">
          Stories &amp; Scripture
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-ink-muted">
          Compare books, movies, and TV with Scripture — search a title or open a curated parallel.
        </p>
      </div>

      <ol className="mx-auto mb-8 grid max-w-2xl gap-3 sm:grid-cols-3">
        {STORIES_COMPARE_STEPS.map(({ step, label, detail }) => (
          <li
            key={step}
            className="rounded-xl border border-parchment-dark bg-white/80 px-4 py-3 text-center sm:text-left"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
              {step}
            </span>
            <p className="mt-2 text-sm font-semibold text-navy">{label}</p>
            <p className="mt-0.5 text-xs leading-snug text-ink-muted">{detail}</p>
          </li>
        ))}
      </ol>

      <div
        className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-3"
        role="tablist"
        aria-label="Story sections"
      >
        {STORY_SECTIONS.map(({ id, label, description }) => {
          const count = getComparisonsByType(id).length
          const active = section === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSectionChange(id)}
              className={`touch-manipulation rounded-2xl border px-4 py-4 text-left transition active:scale-[0.99] ${
                active
                  ? 'border-gold bg-gold/10 shadow-sm'
                  : 'border-parchment-dark bg-white hover:border-gold/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`font-display text-lg font-semibold ${active ? 'text-navy' : 'text-navy/80'}`}>
                  {label}
                </span>
                {count > 0 && (
                  <span className={`text-xs ${active ? 'text-gold' : 'text-ink-muted'}`}>
                    {count} curated
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-snug text-ink-muted">{description}</p>
            </button>
          )
        })}
      </div>

      <div className="mb-2">
        <h3 className="font-display text-xl font-semibold text-navy">{activeSection.label}</h3>
        <p className="text-sm text-ink-muted">{activeSection.description}</p>
      </div>

      <ExternalMediaSearch
        key={section}
        type={section}
        onExploreTheme={onExploreTheme}
        onSelectCurated={handleSelect}
      />

      {featuredStories.length > 0 && (
        <div className="mb-6">
          <p className="mb-2 text-center text-xs font-semibold tracking-wide text-ink-muted uppercase">
            Featured {activeSection.label.toLowerCase()} — tap to open
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {featuredStories.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item)}
                className="touch-manipulation rounded-full border border-parchment-dark bg-white px-3 py-2 text-sm transition hover:border-gold hover:shadow-sm active:scale-95"
              >
                <span className="font-medium text-navy">{item.title}</span>
                <span className="ml-1.5 text-xs text-ink-muted">
                  · {MEDIA_TYPE_LABELS[item.type]}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {recentStories.length > 0 && (
        <div className="mb-6">
          <p className="mb-2 text-center text-xs font-semibold tracking-wide text-ink-muted uppercase">
            Recently viewed
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {recentStories.map((item) => (
              <div key={item.id} className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => handleSelect(item)}
                  className="touch-manipulation rounded-l-full border border-r-0 border-parchment-dark bg-white px-3 py-1.5 text-sm text-navy transition hover:border-gold/50 active:scale-95"
                >
                  {item.title}
                </button>
                <button
                  type="button"
                  onClick={() => setRecentIds(removeRecentStory(item.id))}
                  className="touch-manipulation rounded-r-full border border-parchment-dark bg-white px-2 py-1.5 text-ink-muted transition hover:text-navy active:scale-95"
                  aria-label={`Remove ${item.title} from recent`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-center text-xs font-semibold tracking-wide text-ink-muted uppercase sm:text-left">
          Curated {activeSection.label.toLowerCase()}
        </p>

        <label className="relative w-full sm:w-56">
          <span className="sr-only">Filter {activeSection.label.toLowerCase()}</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Filter ${activeSection.label.toLowerCase()}…`}
            className="w-full rounded-lg border border-parchment-dark bg-white py-2.5 pr-3 pl-9 text-base text-ink placeholder:text-ink-muted/60 focus:border-gold focus:ring-2 focus:ring-gold/20 focus:outline-none"
          />
          <svg
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
          </svg>
        </label>
      </div>

      {items.length > 0 ? (
        <ul className="stagger-children grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.id}>
              <MediaCard item={item} onSelect={() => handleSelect(item)} />
            </li>
          ))}
        </ul>
      ) : search.trim() ? (
        <p className="rounded-xl border border-dashed border-parchment-dark bg-white/50 py-16 text-center text-ink-muted">
          No {activeSection.label.toLowerCase()} match &ldquo;{search}&rdquo;. Try a different word.
        </p>
      ) : (
        <div className="rounded-xl border border-dashed border-parchment-dark bg-white/50 px-6 py-12 text-center text-ink-muted">
          <p>No curated {activeSection.label.toLowerCase()} yet — search above to compare any title with Scripture.</p>
          <p className="mt-2 text-sm">
            Tip: use the Try chips in the search box (e.g.{' '}
            {section === 'tv' ? 'The Chosen' : section === 'movie' ? 'Shawshank' : 'Screwtape'}).
          </p>
        </div>
      )}
    </section>
  )
}

function MediaCard({
  item,
  onSelect,
}: {
  item: MediaComparison
  onSelect: () => void
}) {
  const sampleLine = item.parallels[0]?.mediaLine.text
  const themes = item.parallels.map((p) => p.theme).slice(0, 3)

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex h-full w-full flex-col rounded-2xl border border-parchment-dark bg-white p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-lg active:scale-[0.99]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 text-xs font-semibold text-gold uppercase">
          {MEDIA_TYPE_LABELS[item.type]}
        </span>
        <span className="text-xs text-ink-muted">
          {item.parallels.length} parallel{item.parallels.length === 1 ? '' : 's'}
        </span>
      </div>

      <h3 className="font-display text-xl font-semibold text-navy group-hover:text-gold">
        {item.title}
      </h3>
      {item.creator && <p className="mt-0.5 text-xs text-ink-muted">{item.creator}</p>}

      <p className="mt-2 flex-1 text-sm leading-snug text-ink-muted">{item.summary}</p>

      {sampleLine && (
        <blockquote className="mt-3 line-clamp-2 border-l-2 border-gold/40 pl-3 text-sm italic text-navy/80">
          &ldquo;{sampleLine}&rdquo;
        </blockquote>
      )}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {themes.map((theme) => (
          <span
            key={theme}
            className="rounded-md bg-parchment px-2 py-0.5 text-xs text-ink-muted"
          >
            {theme}
          </span>
        ))}
      </div>

      <span className="mt-4 text-xs font-semibold tracking-wide text-gold uppercase group-hover:underline">
        View parallels →
      </span>
    </button>
  )
}
