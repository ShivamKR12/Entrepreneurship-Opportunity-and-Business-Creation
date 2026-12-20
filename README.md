# Entrepreneurship, Opportunity & Business Creation — Course Player

A Coursera-style, static course player hosted on GitHub Pages. It auto-loads the course outline and lesson files from this repository, streams the videos, and saves watch progress in the browser.

**Live site:** https://shivamkr12.github.io/Entrepreneurship-Opportunity-and-Business-Creation/

## Features

- **Auto-loaded course content** — builds the sidebar outline, lesson details, transcripts, and file lists from `docs/course-manifest.json`.
- **Custom video player** — dark 16:9 stage, centered play button, bottom control bar, seek bar with buffered indicator, current/duration time, ±10-second skip, volume/mute, playback speed (0.5×–2×), fullscreen, and loading state.
- **Captions** — English captions are enabled by default when available and rendered in a custom overlay synced from the SRT cues.
- **Lesson navigation** — previous/next buttons in the header and over the player, plus a searchable module outline.
- **Mobile support** — slide-out course outline drawer, full-bleed player on narrow screens, touch-friendly controls, scrollable tabs, and safe-area padding.
- **Tabs** — Overview, Transcript (with language selector when multiple `.txt` files exist), and Lesson files (HTML/PDF/other sidecars).
- **Progress tracking** — a video is marked complete at 90% watched or when it ends. Progress is stored locally under the `course-completed` key.
- **Reading lessons** — supported alongside video lessons, with links to their HTML/PDF files in the Lesson files tab.

## Repository structure

```text
.
├── docs/                                      # GitHub Pages site
│   ├── index.html                             # Page markup
│   ├── styles.css                             # Responsive player and site styles
│   ├── app.js                                 # Course loading, player controls, progress
│   ├── course-manifest.json                   # Generated manifest of real course files
│   ├── compare.html                           # Developer comparison page
│   └── old/                                   # Previous player version
├── chandigarh-university-.../                 # Downloaded course content
│   ├── 01_understanding-entrepreneurship-.../ # Modules → lessons
│   └── ...                                    # MP4 videos, SRT captions, TXT transcripts, HTML/PDF readings
├── chandigarh-university-...-syllabus-parsed.json
├── download_coursera.py                       # Helper for downloading courses with coursera-dl
└── LICENSE
```

The current manifest contains 10 modules, 44 videos, and 35 reading lessons. Videos are stored with Git LFS and served to the player through `media.githubusercontent.com`; sidecar files are served through `raw.githubusercontent.com`.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` / `K` | Play or pause |
| `←` / `→` | Seek back / forward 5 seconds |
| `J` / `L` | Seek back / forward 10 seconds |
| `↑` / `↓` | Volume up / down |
| `M` | Mute or unmute |
| `F` | Toggle fullscreen |
| `C` | Toggle captions |
| `N` / `P` | Next / previous video |
| `/` | Focus lesson search (opens the outline drawer on mobile) |
| `Esc` | Close the speed menu or outline drawer; clears search when focused |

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
