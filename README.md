# Entrepreneurship, Opportunity & Business Creation — Course Player

A Coursera-style, static course player hosted on GitHub Pages. It auto-loads the course outline and lesson files from this repository, streams the videos, renders readings in-page, and saves watch progress in the browser.

**Live site:** https://shivamkr12.github.io/Entrepreneurship-Opportunity-and-Business-Creation/

## Features

- **Auto-loaded course content** — builds the sidebar outline, lesson details, transcripts, and file lists from `docs/course-manifest.json`.
- **Custom video player** — dark 16:9 stage, centered play button, bottom control bar, seek bar with buffered indicator, current/duration time, ±10-second skip, volume/mute, playback speed (0.5×–2×), fullscreen, and loading state.
- **Captions** — English captions are enabled by default when available and rendered in a custom overlay synced from the SRT cues.
- **Lesson navigation** — previous/next buttons in the header and over the player (plus `P`/`N` shortcuts) move through all lessons in course order, videos and readings alike, alongside a searchable module outline.
- **In-page HTML reader** — reading HTML files are fetched and shown directly in the player stage inside a script-free, sandboxed iframe with responsive typography, scrollable tables, external links opened in a new tab, and a fullscreen reading view.
- **In-page PDF viewer** — PDFs are rendered to canvas with the vendored PDF.js viewer: previous/next page, editable page number, page count, zoom out/in, fit-to-width, rotate, loading/error/retry states, open-in-new-tab, download, and fullscreen. Readings with both HTML and PDF get a format switch; PDF resources attached to video lessons open in a fullscreen-capable preview modal from the Lesson files tab.
- **Mobile support** — slide-out course outline drawer, full-bleed player on narrow screens, touch-friendly controls (including the document toolbar), scrollable tabs, and safe-area padding.
- **Tabs** — Overview, Transcript (with language selector when multiple `.txt` files exist), and Lesson files (HTML/PDF previews plus open/download actions).
- **Progress tracking** — a video is marked complete at 90% watched or when it ends. Progress is stored locally under the `course-completed` key.
- **Reading lessons** — 35 reading lessons render in-page; the 3 lessons that include a companion PDF can switch between HTML and PDF without leaving the player.

## Supported file formats

The repository currently contains:

| Format | Count | How it is used |
| --- | --- | --- |
| `.mp4` | 44 | Course videos streamed via `media.githubusercontent.com` (Git LFS) |
| `.srt` | 815 | Captions (English track loaded by default) |
| `.txt` | 794 | Transcripts shown in the Transcript tab |
| `.html` | 35 | Reading lessons rendered in the in-page HTML reader |
| `.pdf` | 7 | 3 reading PDFs (paired with 3 HTML readings) and 4 video lesson resource PDFs; all render in the in-page PDF viewer |

No standalone audio files (MP3/WAV/M4A/OGG), office documents, spreadsheets, slide decks, archives, or image files are included as course assets. Some reading HTML files contain Coursera `<asset>` attachment metadata (for example PDF/DOCX/XLSX/PPTX templates or external Google Docs links), but those attachment files are not present in this repository; the reader displays them as non-interactive “Attachment” chips and keeps external links clickable.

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

The current manifest contains 10 modules, 44 videos, and 35 reading lessons. Videos are stored with Git LFS and served to the player through `media.githubusercontent.com`; sidecar files are served through `raw.githubusercontent.com`. HTML readings are sanitized and placed in a sandboxed iframe, and PDFs are fetched with CORS and rendered locally by PDF.js, so the page does not rely on the browser's built-in PDF plugin.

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

`download_coursera.py` is a small interactive wrapper around [`coursera-dl`](https://github.com/coursera-dl/coursera-dl). It prompts for a Coursera `CAUTH` cookie and course slug(s), then downloads videos and course materials into the current directory.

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
