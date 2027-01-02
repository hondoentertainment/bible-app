# Scripture Search — Bible App

Search the **NIV**, compare culture with Scripture, and build daily habits — subjects, stories, songs, and quotes in one PWA.

**Production:** https://bible-app-bice-ten.vercel.app  
**Roadmap:** [ROADMAP.md](./ROADMAP.md)

## Features

### Subjects
- **98 curated topics** with keyword matching (love, faith, hope, grief, and more)
- **Full-text NIV search** via [API.Bible](https://scripture.api.bible)
- **Direct reference lookup** — e.g. `John 3:16`, `1 Cor 13:4-7`, `Psalm 23`
- **Filters** — Old/New Testament, curated vs. full-text results
- **ESV side-by-side** (optional, in reading settings)
- **Verse of the day**, **7-day reading plans**, **saved favorites**
- **Cross-references**, **full-chapter context**, **listen** (text-to-speech)

### Stories & Scripture
- Browse **Books**, **Movies**, and **TV** sections
- Curated book and film comparisons with NIV parallels
- Search **Goodreads** (Open Library), **Letterboxd** (TMDB films), and **TMDB** TV shows
- **Discussion prompts**, **theme trails**, **share as image**

### Spotify Lyrics
- Search Spotify (or manual entry) and compare lyrics to NIV themes via LRCLIB

### Quote
- Paste any quote, poem, or speech — matched to Scripture themes, showing the words behind each match

### App-wide
- **Shareable deep links** (`?mode=stories&story=shawshank`, `?mode=lyrics&artist=…&track=…`, etc.)
- **PWA** that opens offline, with saved and recently read passages available
- **Daily verse notification** the first time the app is opened each day (opt-in)
- **Backup and restore** of saved items as a file (reading settings)
- **Back and Forward** step through searches and comparisons
- **Dark mode** and **font size** controls

## Setup

```bash
npm install
copy .env.example .env   # Windows
npm run dev
```

### Environment variables (server-side only)

| Variable | Required | Purpose |
|----------|----------|---------|
| `BIBLE_API_KEY` | Yes (for verse text) | [API.Bible signup](https://scripture.api.bible/signup) |
| `SPOTIFY_CLIENT_ID` | No | Spotify track search |
| `SPOTIFY_CLIENT_SECRET` | No | Spotify track search |
| `TMDB_API_KEY` | No | Movie & TV search / synopses |

Books use **Open Library** (no key). Lyrics use **LRCLIB** (no key) in **Lyrics** mode.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Vercel production setup, smoke checklist, and custom domains.  
See [CHANGELOG.md](./CHANGELOG.md) for release notes.

## Share URL examples

| URL | Opens |
|-----|--------|
| `/?q=love` | Subject search |
| `/?mode=stories&story=shawshank` | Curated story |
| `/?mode=lyrics&artist=Leonard%20Cohen&track=Hallelujah` | Song comparison |
| `/?mode=quote&quoteTitle=…&quote=…` | Quote comparison (base64 text) |

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run test` | Unit tests |
| `npm run test:e2e` | Playwright smoke (builds + preview) |
| `npm run preview` | Preview production build |

## Matching by meaning

Comparisons match on words by default. Readers can switch on matching by meaning, which runs a small
language model (all-MiniLM-L6-v2, Apache 2.0) in a web worker, with no server or per-use cost.

- `public/meaning/v1/`: the model, its vocabulary and the theme vectors
- `scripts/theme-examples.json`: example lines for each theme. After editing it, run `npm run build:themes`
- `scripts/meaning-eval.json`: test sentences. `tuning` may guide changes; `heldOut` must not
- If a file in `v1` changes, use a new folder and cache name so returning readers get it

On the 30 held-out quotes, a fitting theme comes first for 13 (word matching: 1) and is in the top three
for 17. The quotes and their labels were written for this project, so treat the figures as a guide.

## License note

NIV and ESV text are copyrighted and accessed through API.Bible under their terms. This app does not bundle Bible text locally.
