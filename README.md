# Entrepreneurship, Opportunity & Business Creation — Course Player

A Coursera-style, static course player hosted on GitHub Pages. It auto-loads the course outline and lesson files from this repository, streams the videos, renders readings in-page, and saves watch progress in the browser.

**Live site:** https://shivamkr12.github.io/Entrepreneurship-Opportunity-and-Business-Creation/

## Features

- **Auto-loaded course content** — builds the sidebar outline, lesson details, transcripts, and file lists from `docs/course-manifest.json`.
- **Custom video player** — Coursera CDS-styled dark 16:9 stage (`Source Sans 3`), overlay lesson title bar, centered glass play button, animated feedback pill, bottom control bar, expandable seek bar with hover time tooltip and buffered indicator, current/duration time, ±10-second skip, volume/mute, playback speed (0.5×–2×), Picture-in-Picture, fullscreen, `720p HD` badge, and loading state.
- **Captions** — English captions are enabled by default when available and rendered in a custom overlay synced from the SRT cues.
- **Lesson navigation** — previous/next buttons in the header and over the player (plus `P`/`N` shortcuts) move through all lessons in course order, videos and readings alike, alongside a searchable module outline.
- **Inline HTML readings** — reading HTML files are sanitized and rendered directly inside the page DOM (no `<iframe>` viewer or double scrollbars), inheriting the site's `Source Sans 3` typography, responsive tables, clickable `<asset>` attachment chips (which open PDFs and XLSX spreadsheets directly in-page), external links opened in a new tab, and a fullscreen reading view.
- **In-page PDF & XLSX viewers** — PDFs render to canvas with the vendored PDF.js viewer (page nav, zoom, fit-to-width, rotate, fullscreen), and `.xlsx` spreadsheets render in a tabbed grid viewer with the vendored SheetJS library (`docs/vendor/xlsx.full.min.js`) showing sheet tabs, column letters, row numbers, and scrollable cells.
- **Single audio narration player** — readings with a downloaded narration MP3 show one Coursera-style Audio Narration bar above the reading; standalone video-lesson MP3 attachments play inline inside the Lesson files tab (and readings without an MP3 get a browser-speech `Listen` fallback).
- **Mobile support** — slide-out course outline drawer, full-bleed player on narrow screens, touch-friendly controls (including the document toolbar), scrollable tabs, and safe-area padding.
- **Tabs** — Overview, Transcript (with language selector when multiple `.txt` files exist), and Lesson files (HTML/PDF previews plus open/download actions).
- **Progress tracking** — a video is marked complete at 90% watched or when it ends. Progress is stored locally under the `course-completed` key.
- **All 217 course items** — 163 videos and 54 other learning materials (35 readings, 7 discussion prompts with full extracted prompt text, 5 coach/dialogue/role-play items, 5 ungraded plugins, 1 practice assignment, and 1 graded Final Exam) render in-page; readings with a companion PDF can switch between HTML and PDF without leaving the player.

## Supported file formats

The repository currently contains:

| Format | Count | How it is used |
| --- | --- | --- |
| `.mp4` | 163 | Course videos streamed via `media.githubusercontent.com` (Git LFS) |
| `.srt` | 3,419 | Captions (English track loaded by default) |
| `.txt` | 3,419 | Transcripts shown in the Transcript tab |
| `.html` | 55 | 35 course readings + 19 non-video learning item pages (7 discussion prompts with extracted prompt text, 5 coach/dialogue/role-play pages, 5 ungraded plugins, 1 practice assignment, 1 graded Final Exam) + 1 linked survey HTML file; 54 are indexed in the manifest |
| `.pdf` | 23 | Companion reading PDFs (including `How to Identify Your Riskiest Business Model Assumptions.pdf`, fetched via Coursera's direct asset endpoint) and video lesson resource PDFs; all 23 are indexed in the manifest and render in the in-page PDF viewer |
| `.json` | 21 | Course materials index (`course-materials-v2.json`, `extra-materials-index.json`) plus 19 metadata records for non-`coursera-dl` items |
| `.docx` / `.xlsx` / `.pptx` | 4 / 3 / 1 | Supplemental templates indexed in reading `resources` and linked as clickable `<asset>` chips |
| `.mp3` | 31 | 30 Coursera reading audio narrations (fetched via `graphql-gateway` `fetchReadingAudio`, shown in a dedicated Audio Narration bar above each reading) + 1 video lesson audio attachment (inline player in Lesson files tab) |

Only the 5 pure-PDF wrapper readings have no narration track on Coursera (`09_entrepreneur-vs-small-business-owner-defined`, `14_top-ten-myths-of-entrepreneurship`, `15_are-entrepreneurs-born-or-made`, `06_how-to-identify-your-riskiest-business-model`, and `18_how-to-turn-an-idea-into-a-startup-begin-with-a-business-concept-statement`). For readings without an MP3 narration file, the reading toolbar also provides a built-in **Listen** button using the browser's Web Speech API (`speechSynthesis`). Two external third-party PDFs referenced in Module 5's syllabus JSON (`HMW-Worksheet.pdf` on Squarespace and `SmartStorming_50_SCAMPER_Questions.pdf` on `smartstorming.com`) are no longer reachable upstream (HTTP 404 and DNS failure). Interactive Coursera items (coach dialogues/role plays, ungraded plugins, practice/graded assignments) cannot be exported as static offline apps via Coursera's API, so each saved `.html` page provides its metadata and a direct link to open it on Coursera.

## Repository structure

```text
.
├── docs/                                      # GitHub Pages site
│   ├── index.html                             # Page markup
│   ├── styles.css                             # Responsive player, document viewer and site styles
│   ├── app.js                                 # Course loading, player, document viewer, controls, progress
│   ├── course-manifest.json                   # Generated manifest of real course files
│   └── vendor/                                # Vendored PDF.js 3.11.174 (pdf.min.js, pdf.worker.min.js, license)
├── chandigarh-university-.../                 # Downloaded course content
│   ├── 01_understanding-entrepreneurship-.../ # Modules → lessons
│   └── ...                                    # MP4 videos, SRT captions, TXT transcripts, HTML/PDF readings
├── chandigarh-university-...-syllabus-parsed.json
├── download_coursera.py                       # Helper for downloading courses with coursera-dl
└── LICENSE
```

The current manifest contains **11 modules** and **217 lessons**: **163 videos** and **54 other learning materials** (35 readings, 7 discussion prompts, 5 coach/dialogue/role-play items, 5 ungraded plugins, 1 practice assignment, and 1 graded Final Exam). Videos are stored with Git LFS and served to the player through `media.githubusercontent.com`; sidecar files are served through `raw.githubusercontent.com`. HTML readings are sanitized and placed in a sandboxed iframe, and PDFs are fetched with CORS and rendered locally by PDF.js, so the page does not rely on the browser's built-in PDF plugin.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` / `K` | Play or pause the video |
| `←` / `→` | Video: seek back / forward 5 seconds; PDF viewer: previous / next page |
| `J` / `L` | Video: seek back / forward 10 seconds |
| `↑` / `↓` | Video: volume up / down |
| `M` | Video: mute or unmute |
| `C` | Video: toggle captions |
| `N` / `P` | Next / previous lesson |
| `F` | Toggle fullscreen (video stage, reading viewer, or resource preview) |
| `+` / `-` | PDF: zoom in / out |
| `0` | PDF: fit to page width |
| `R` | PDF: rotate page 90° |
| `/` | Focus lesson search (opens the outline drawer on mobile) |
| `Esc` | Close the speed menu, outline drawer, resource preview, or faux fullscreen; clears search when focused |

## Run locally

No build step is required. Serve the `docs` folder over HTTP so the browser can fetch the manifest and lesson files:

```bash
git lfs install
git lfs pull
python -m http.server 8000 --directory docs
```

Then open [http://localhost:8000](http://localhost:8000). Serving over HTTP is required; opening `index.html` directly with `file://` can be blocked by browser fetch and media policies.

If you clone without Git LFS, the `.mp4` files will be small pointer files instead of playable videos.

## Adding or updating course content

1. Place each lesson's files in its module/lesson folder under `chandigarh-university-9dfcd56b-e40f-4b4f-9973-37dedcee2053/`.
2. Update `docs/course-manifest.json` so the module names, lesson titles, and file references match the real files.
3. Update `docs/app.js` if the repository owner, branch, or course directory changes (see `RAW_BASE`, `COURSE_DIR`, and `buildUrl`).
4. Commit and push to `master`; GitHub Pages deploys from the `/docs` folder.

### Downloading courses

`download_coursera.py` wraps [`coursera-dl`](https://github.com/coursera-dl/coursera-dl) and includes a companion fetcher for items that `coursera-dl` skips (discussion prompts, coach dialogues/role plays, ungraded plugins, and newer practice/graded assignments). It prompts for a Coursera `CAUTH` cookie and course slug(s), and offers mode `m` to fetch only missing/extra items and retry missing syllabus attachments without re-downloading existing videos.

Requirements:

- Python 3
- `coursera-dl` installed and available on `PATH`
- A valid Coursera `CAUTH` cookie

Run it from the repository root:

```bash
python download_coursera.py
```

## Progress reset

Watch progress is stored in the browser's `localStorage`, not on a server. To reset it, clear site data for the GitHub Pages site in your browser, or run the following in the browser console:

```js
localStorage.removeItem("course-completed");
location.reload();
```

## Deployment

The site is deployed with GitHub Pages from the `master` branch, `/docs` folder. Pushing to `master` automatically triggers a Pages rebuild.

## License

The code in this repository is licensed under the [MIT License](LICENSE). Course videos and materials belong to their respective rights holders and are included for personal educational use; please respect Coursera's terms of service.
