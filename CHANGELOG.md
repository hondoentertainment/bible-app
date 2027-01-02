# Changelog

All notable changes to Scripture Search are documented here.

## [1.6.0] - 2027-01-02

### Added
- Match by meaning, an optional switch in quotes, lyrics, books, films, TV and phrase searches. It finds themes a text never names. It downloads about 20 MB once, then runs on the reader's device, including offline
- Accuracy check on 45 held-out sentences, run with the unit tests

## [1.5.0] - 2026-12-28

### Fixed
- Verse ranges (e.g. 1 Corinthians 13:4-7) and passages in Philippians, Mark and Nahum were dropped from story, lyric and quote comparisons: 51 of the 156 passages behind curated stories never appeared
- Theme matching compares whole words, so "forest" no longer matches Rest; text with no clear theme says so instead of defaulting to Love
- Browser and phone Back steps through the app instead of leaving it
- The installed app opens offline
- Choosing another story from a theme trail opens it
- A slower earlier search can no longer replace a newer one
- Verse of the day follows the reader's own date; its label matches the verse shown offline
- Failed lookups give a plain message and a retry instead of raw API output or "No verses found"
- Completed reading plans can be restarted
- Nahum counts as Old Testament in filters

### Added
- References accept abbreviations, ordinals, dashes and whole chapters
- Chapter view shows verse numbers and highlights the verse you came from
- Each comparison names the words it matched on
- Backup and restore of saved items
- PNG app icons for iOS and Android

### Changed
- Bible proxy forwards only the two calls the app makes, and lets the edge cache answers
- Related passages load on request
- Favorites hold 1,000 verses (was 50, silently dropping the oldest)

## [1.4.0] — 2026-07-18

### Added
- First-visit onboarding tip (Subjects → Stories → Lyrics)
- Post-comparison share prompt across Stories, Lyrics, and Quote
- PWA install prompt (`beforeinstallprompt`)
- More curated books/movies/TV (Mere Christianity, Hiding Place, Ben-Hur, Soul, Good Place, Anne with an E)
- Expanded featured songs and seasonal reading-plan ordering
- Analytics: `share`, `comparison_open`, onboarding, PWA install events
- `VITE_SITE_ORIGIN` / site config for custom-domain readiness
- Dev-server TV API routes; Vite `manualChunks` for React vendor

### Fixed
- CI install resilience (`npm ci || npm install`, Node 22)
- Docs note that production needs `TMDB_API_KEY` for Movies/TV search

## [1.3.0] — 2026-07-18

### Added
- Playwright e2e smoke tests in CI (Subjects, Stories sections, deep link, Lyrics, Quote)
- Maskable PWA icon and favicon assets
- Richer sitemap (featured stories + subject deep links)
- Focus trap in reading settings dialog
- Version bump to 1.3.0

### Changed
- Open Graph / Twitter cards use `og-image.png` (`summary_large_image`)

## [1.2.0] — 2026-07-18

### Added
- Expanded curated Stories: books (Pilgrim’s Progress, Screwtape), movies (Prince of Egypt, Wonderful Life, Hacksaw Ridge), TV (The Chosen, The Bible, Ted Lasso)
- Seasonal featured stories + subject chips
- Story-themed reading plans (Chosen, Les Mis, Shawshank)
- Stronger theme trails across media types
- Search “Try” example chips and empty-state tips in Stories

## [1.1.0] — 2026-07-18

### Added
- Stories broken into Books / Movies / TV sections with TMDB TV search
- Expanded NIV/API.Bible attribution + privacy note in footer
- Production smoke checklist in DEPLOYMENT.md

### Fixed
- Docs for TMDB (movies + TV); songs clarified as Lyrics-mode
- Featured Stories no longer highlight curated songs
- Lint issues in CrossReferences, Spotify search API, AppNav exports

## [1.0.0] — 2026-07

Initial public production release: Subjects, Stories, Lyrics, Quote, PWA, favorites/collections.
