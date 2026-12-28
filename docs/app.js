// Course Player — auto-loads course structure from GitHub Pages
// Everything (videos, captions, transcripts, lesson files) is fetched from the repo

(() => {
  "use strict";

  // ---------- Configuration ----------
  const RAW_BASE = "https://raw.githubusercontent.com/ShivamKR12/Entrepreneurship-Opportunity-and-Business-Creation/master";
  const COURSE_DIR = "chandigarh-university-9dfcd56b-e40f-4b4f-9973-37dedcee2053";
  const MANIFEST_URL = "./course-manifest.json";
  const SKIP_SECONDS = 10;

  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      "./vendor/pdf.worker.min.js",
      window.location.href,
    ).href;
  }

  // ---------- State ----------
  const state = {
    modules: [],
    videos: [],
    completed: new Set(),
    selectedId: null,
    navLessons: [],
    navIndex: -1,
    transcriptFiles: [],
    selectionVersion: 0,
    captionCues: [],
    captionsEnabled: true,
    lastCaptionText: "",
    playbackRate: 1,
    videoReady: false,
    hasVideoSelected: false,
    selectedType: null,
    readingFormat: "html",
  };

  // ---------- DOM element references ----------
  const elements = {
    moduleList: document.querySelector("#moduleList"),
    outlineEmpty: document.querySelector("#outlineEmpty"),
    outlinePanel: document.querySelector("#outlinePanel"),
    outlineToggle: document.querySelector("#outlineToggle"),
    outlineClose: document.querySelector("#outlineClose"),
    outlineBackdrop: document.querySelector("#outlineBackdrop"),
    searchInput: document.querySelector("#searchInput"),
    progressText: document.querySelector("#progressText"),
    progressTrack: document.querySelector("#progressTrack"),
    progressFill: document.querySelector("#progressFill"),
    breadcrumbModule: document.querySelector("#breadcrumbModule"),
    lessonType: document.querySelector("#lessonType"),
    lessonTitle: document.querySelector("#lessonTitle"),
    lessonMeta: document.querySelector("#lessonMeta"),
    previousButton: document.querySelector("#previousButton"),
    nextButton: document.querySelector("#nextButton"),
    playerCard: document.querySelector("#playerCard"),
    playerStage: document.querySelector("#playerStage"),
    videoPlayer: document.querySelector("#videoPlayer"),
    playerPlaceholder: document.querySelector("#playerPlaceholder"),
    placeholderTitle: document.querySelector("#placeholderTitle"),
    placeholderText: document.querySelector("#placeholderText"),
    playerLoading: document.querySelector("#playerLoading"),
    playerCaptions: document.querySelector("#playerCaptions"),
    centerPlayButton: document.querySelector("#centerPlayButton"),
    playerFeedback: document.querySelector("#playerFeedback"),
    playerFeedbackText: document.querySelector("#playerFeedbackText"),
    playerOverlayKicker: document.querySelector("#playerOverlayKicker"),
    playerOverlayTitle: document.querySelector("#playerOverlayTitle"),
    playerPrevButton: document.querySelector("#playerPrevButton"),
    playerNextButton: document.querySelector("#playerNextButton"),
    playerProgress: document.querySelector("#playerProgress"),
    seekTooltip: document.querySelector("#seekTooltip"),
    seekBar: document.querySelector("#seekBar"),
    playPauseButton: document.querySelector("#playPauseButton"),
    skipBackButton: document.querySelector("#skipBackButton"),
    skipForwardButton: document.querySelector("#skipForwardButton"),
    muteButton: document.querySelector("#muteButton"),
    volumeSlider: document.querySelector("#volumeSlider"),
    currentTime: document.querySelector("#currentTime"),
    durationTime: document.querySelector("#durationTime"),
    captionsButton: document.querySelector("#captionsButton"),
    speedButton: document.querySelector("#speedButton"),
    speedMenu: document.querySelector("#speedMenu"),
    pipButton: document.querySelector("#pipButton"),
    fullscreenButton: document.querySelector("#fullscreenButton"),
    playerFileName: document.querySelector("#playerFileName"),
    playerCaptionLabel: document.querySelector("#playerCaptionLabel"),
    selectedModuleMeta: document.querySelector("#selectedModuleMeta"),
    transcriptSelect: document.querySelector("#transcriptSelect"),
    transcriptText: document.querySelector("#transcriptText"),
    resourceList: document.querySelector("#resourceList"),
    tabs: [...document.querySelectorAll("[data-tab]")],
    panels: {
      overview: document.querySelector("#overviewPanel"),
      transcript: document.querySelector("#transcriptPanel"),
      resources: document.querySelector("#resourcesPanel"),
    },
    documentViewer: document.querySelector("#documentViewer"),
    docAudioBar: document.querySelector("#docAudioBar"),
    docAudioPlayer: document.querySelector("#docAudioPlayer"),
    docAudioDownload: document.querySelector("#docAudioDownload"),
    resourceModal: document.querySelector("#resourceModal"),
    resourceModalBackdrop: document.querySelector("#resourceModalBackdrop"),
    resourceModalTitle: document.querySelector("#resourceModalTitle"),
    resourceDocumentViewer: document.querySelector("#resourceDocumentViewer"),
  };

  // ---------- Helpers ----------
  function getLanguageLabel(code) {
    const map = {
      en: "English",
      "en-US": "English (US)",
      "en-GB": "English (UK)",
      es: "Spanish",
      "es-ES": "Spanish (Spain)",
      "es-419": "Spanish (LatAm)",
      fr: "French",
      "fr-FR": "French (France)",
      "fr-CA": "French (Canada)",
      de: "German",
      "de-DE": "German (Germany)",
      pt: "Portuguese",
      "pt-BR": "Portuguese (Brazil)",
      "pt-PT": "Portuguese (Portugal)",
      it: "Italian",
      "it-IT": "Italian (Italy)",
      ru: "Russian",
      "ru-RU": "Russian (Russia)",
      ja: "Japanese",
      "ja-JP": "Japanese (Japan)",
      ko: "Korean",
      "ko-KR": "Korean (Korea)",
      zh: "Chinese",
      "zh-CN": "Chinese (Simplified)",
      "zh-TW": "Chinese (Traditional)",
      ar: "Arabic",
      "ar-SA": "Arabic (Saudi Arabia)",
      hi: "Hindi",
      "hi-IN": "Hindi (India)",
      fa: "Persian",
      "fa-AF": "Persian (Afghanistan)",
      kk: "Kazakh",
      "kk-KZ": "Kazakh (Kazakhstan)",
      ps: "Pashto",
      "ps-AF": "Pashto (Afghanistan)",
      uz: "Uzbek",
      "uz-UZ": "Uzbek (Uzbekistan)",
    };
    return map[code] || code.toUpperCase();
  }

  function makeVtt(srtText) {
    const cleaned = srtText
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n")
      .replace(/^\s*\d+\s*\n/gm, "")
      .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2")
      .trim();
    return `WEBVTT\n\n${cleaned}\n`;
  }

  function parseSrt(srtText) {
    const cleaned = srtText.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
    const cues = [];
    for (const block of cleaned.split(/\n{2,}/)) {
      const lines = block.split("\n");
      const timeIndex = lines.findIndex((line) => line.includes("-->"));
      if (timeIndex === -1) continue;
      const timeLine = lines[timeIndex].trim();
      const match = timeLine.match(
        /(?:(\d{1,2}):)?(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(?:(\d{1,2}):)?(\d{2}):(\d{2})[,.](\d{3})/,
      );
      if (!match) continue;
      const start = (Number(match[1] || 0) * 3600) + (Number(match[2]) * 60) + Number(match[3]) + (Number(match[4]) / 1000);
      const end = (Number(match[5] || 0) * 3600) + (Number(match[6]) * 60) + Number(match[7]) + (Number(match[8]) / 1000);
      const text = lines
        .slice(timeIndex + 1)
        .join("\n")
        .replace(/<[^>]+>/g, "")
        .trim();
      if (text) cues.push({ start, end, text });
    }
    cues.sort((a, b) => a.start - b.start);
    return cues;
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${minutes}:${String(secs).padStart(2, "0")}`;
  }

  function buildUrl(relativePath) {
    if (relativePath.endsWith(".mp4")) {
      return `https://media.githubusercontent.com/media/ShivamKR12/Entrepreneurship-Opportunity-and-Business-Creation/master/${COURSE_DIR}/${relativePath}`;
    }
    return `${RAW_BASE}/${COURSE_DIR}/${relativePath}`;
  }

  function getFileExtension(name) {
    const clean = String(name || "").split(/[?#]/)[0];
    const match = clean.match(/\.([a-z0-9]+)$/i);
    return match ? match[1].toLowerCase() : "";
  }

  function getPreviewFormat(name) {
    const extension = getFileExtension(name);
    if (extension === "pdf") return "pdf";
    if (extension === "xlsx" || extension === "xls" || extension === "csv") return "xlsx";
    if (extension === "html" || extension === "htm") return "html";
    return null;
  }

  function fileNameFromUrl(url) {
    const last = String(url || "").split("/").pop() || "Document";
    try {
      return decodeURIComponent(last);
    } catch {
      return last;
    }
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (char) => {
      const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return map[char];
    });
  }

  // Build course structure from the generated manifest of real files
  function parseManifest(manifest) {
    const modules = [];
    const videos = [];

    let moduleIndex = 0;
    for (const mod of manifest.modules) {
      moduleIndex++;
      const moduleId = `module-${moduleIndex}`;
      const lessons = [];

      let lessonIndex = 0;
      for (const item of mod.lessons) {
        lessonIndex++;
        const lessonId = `${moduleId}-lesson-${lessonIndex}`;
        const join = (fileName) => buildUrl(`${mod.dir}/${fileName}`);

        if (item.type === "video") {
          const entry = {
            id: lessonId,
            moduleId,
            title: item.title,
            type: "video",
            videoUrl: join(item.video),
            captions: (item.captions || []).map((c) => ({ name: c.name, url: join(c.file) })),
            transcripts: (item.transcripts || []).map((t) => ({ name: t.name, url: join(t.file) })),
            resources: (item.resources || []).map((r) => ({ name: r.name, url: join(r.file) })),
            file: { name: item.video },
          };
          lessons.push(entry);
          videos.push(entry);
        } else {
          const entry = {
            id: lessonId,
            moduleId,
            title: item.title,
            type: "reading",
            htmlUrl: item.html ? join(item.html) : null,
            pdfUrl: item.pdf ? join(item.pdf) : null,
            audioUrl: item.audio ? join(item.audio) : null,
            audioName: item.audio || null,
            resources: (item.resources || []).map((r) => ({ name: r.name, url: join(r.file) })),
            file: { name: item.html || item.pdf || "Reading material" },
          };
          lessons.push(entry);
          videos.push(entry);
        }
      }

      modules.push({ id: moduleId, name: mod.name, lessons });
    }

    return { modules, videos };
  }

  // ---------- Rendering ----------
  function scrollCurrentIntoView() {
    const current = elements.moduleList.querySelector(".video-choice.is-current");
    if (!current) return;
    const listRect = elements.moduleList.getBoundingClientRect();
    const itemRect = current.getBoundingClientRect();
    if (itemRect.top < listRect.top || itemRect.bottom > listRect.bottom) {
      elements.moduleList.scrollTop += itemRect.top - listRect.top - 16;
    }
  }

  function renderOutline() {
    const search = elements.searchInput.value.trim().toLocaleLowerCase();
    elements.moduleList.replaceChildren();

    if (state.videos.length === 0) {
      elements.moduleList.append(elements.outlineEmpty);
      elements.outlineEmpty.hidden = false;
      return;
    }

    elements.outlineEmpty.hidden = true;
    if (search && !state.modules.some((module) => module.lessons.some((entry) =>
      entry.title.toLocaleLowerCase().includes(search),
    ))) {
      const empty = document.createElement("div");
      empty.className = "outline-empty";
      empty.textContent = "No lessons match your search.";
      elements.moduleList.append(empty);
      return;
    }

    for (const [moduleIndex, module] of state.modules.entries()) {
      const matchingLessons = module.lessons.filter((entry) =>
        entry.title.toLocaleLowerCase().includes(search),
      );
      if (matchingLessons.length === 0) continue;

      const details = document.createElement("details");
      details.className = "module-group";
      details.open =
        matchingLessons.some((entry) => entry.id === state.selectedId) || moduleIndex === 0;

      const summary = document.createElement("summary");
      summary.className = "module-summary";

      const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      chevron.setAttribute("viewBox", "0 0 20 20");
      chevron.setAttribute("aria-hidden", "true");
      chevron.setAttribute("class", "module-chevron");
      const chevronPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
      chevronPath.setAttribute("d", "m7.5 4.5 5 5.5-5 5.5");
      chevron.append(chevronPath);

      const title = document.createElement("span");
      title.className = "module-summary-title";
      title.textContent = module.name;

      const count = document.createElement("span");
      count.className = "module-count";
      count.textContent = `${module.lessons.length} ${module.lessons.length === 1 ? "lesson" : "lessons"}`;
      summary.append(chevron, title, count);

      const list = document.createElement("ul");
      list.className = "video-list";
      for (const entry of matchingLessons) {
        const row = document.createElement("li");
        row.className = "video-list-item";
        const button = document.createElement("button");
        button.className = "video-choice";
        button.type = "button";
        button.dataset.lessonId = entry.id;
        button.setAttribute("aria-current", entry.id === state.selectedId ? "true" : "false");
        if (entry.id === state.selectedId) button.classList.add("is-current");

        const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        icon.setAttribute("class", "video-choice-icon");
        icon.setAttribute("viewBox", "0 0 20 20");
        if (entry.type === "video") {
          icon.innerHTML = '<circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"></circle>';
        } else {
          icon.innerHTML = '<path d="M5 2.8h6l4 4v10.4H5V2.8Zm6 0v4h4m-7 4h4m-4 3h6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"></path>';
        }

        const videoTitle = document.createElement("span");
        videoTitle.className = "video-choice-title";
        videoTitle.textContent = entry.title;
        button.append(icon, videoTitle);

        if (state.completed.has(entry.id)) {
          const check = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          check.setAttribute("viewBox", "0 0 20 20");
          check.setAttribute("aria-label", "Completed");
          check.setAttribute("class", "video-choice-check");
          const checkPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
          checkPath.setAttribute("d", "m4.5 10.2 3.5 3.5 7.5-7.5");
          check.append(checkPath);
          button.append(check);
        }

        button.addEventListener("click", () => selectLesson(entry));
        row.append(button);
        list.append(row);
      }

      details.append(summary, list);
      elements.moduleList.append(details);
    }

    requestAnimationFrame(scrollCurrentIntoView);
  }

  function updateProgress() {
    const total = state.videos.filter((v) => v.type === "video").length;
    const completed = state.completed.size;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    elements.progressText.textContent = `${completed} of ${total} ${total === 1 ? "video" : "videos"}`;
    elements.progressFill.style.width = `${percent}%`;
    elements.progressTrack.setAttribute("aria-valuenow", String(percent));
  }

  function updateNavigation() {
    const ordered = state.videos;
    const index = ordered.findIndex((entry) => entry.id === state.selectedId);
    const previous = index > 0 ? ordered[index - 1] : null;
    const next = index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : null;

    elements.previousButton.disabled = !previous;
    elements.nextButton.disabled = !next;
    elements.playerPrevButton.disabled = !previous;
    elements.playerNextButton.disabled = !next;

    const prevLabel = previous ? `Previous: ${previous.title}` : "Previous lesson";
    const nextLabel = next ? `Next: ${next.title}` : "Next lesson";
    elements.previousButton.title = previous ? `Previous: ${previous.title} (P)` : "Previous lesson (P)";
    elements.nextButton.title = next ? `Next: ${next.title} (N)` : "Next lesson (N)";
    elements.playerPrevButton.setAttribute("aria-label", prevLabel);
    elements.playerPrevButton.title = previous ? `Previous: ${previous.title} (P)` : "Previous lesson (P)";
    elements.playerNextButton.setAttribute("aria-label", nextLabel);
    elements.playerNextButton.title = next ? `Next: ${next.title} (N)` : "Next lesson (N)";

    state.navLessons = ordered;
    state.navIndex = index;
  }

  function setTab(name) {
    for (const tab of elements.tabs) {
      const isActive = tab.dataset.tab === name;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
    }
    for (const [panelName, panel] of Object.entries(elements.panels)) {
      panel.hidden = panelName !== name;
    }
  }

  // ---------- Captions (English-only default, custom overlay) ----------
  function updateCaptions() {
    const overlay = elements.playerCaptions;
    const video = elements.videoPlayer;
    let text = "";
    if (state.hasVideoSelected && state.captionsEnabled && state.captionCues.length > 0) {
      const now = video.currentTime || 0;
      const active = [];
      for (const cue of state.captionCues) {
        if (now >= cue.start && now <= cue.end) active.push(cue.text);
      }
      text = active.join("\n");
    }

    const sameText = text === state.lastCaptionText;
    const sameVisibility = overlay.hidden === (text.length === 0);
    if (sameText && sameVisibility) return;

    state.lastCaptionText = text;
    overlay.replaceChildren();
    if (text) {
      const span = document.createElement("span");
      span.textContent = text;
      overlay.append(span);
      overlay.hidden = false;
    } else {
      overlay.hidden = true;
    }
  }

  function updateCaptionsButton() {
    const button = elements.captionsButton;
    button.classList.toggle("is-active", state.captionsEnabled);
    button.setAttribute("aria-pressed", String(state.captionsEnabled));
    button.setAttribute("aria-label", state.captionsEnabled ? "Turn captions off" : "Turn captions on");
    button.title = state.captionsEnabled ? "Captions on (C)" : "Captions off (C)";
  }

  function applyCaptionMode() {
    const tracks = elements.videoPlayer.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].mode = state.captionsEnabled ? "hidden" : "disabled";
    }
    updateCaptionsButton();
    updateCaptions();
  }

  let feedbackTimer = null;
  function showPlayerFeedback(label) {
    const box = elements.playerFeedback;
    const text = elements.playerFeedbackText;
    if (!box || !text || !state.hasVideoSelected) return;
    text.textContent = label;
    box.hidden = true;
    // Restart animation cleanly
    void box.offsetWidth;
    box.hidden = false;
    if (feedbackTimer) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      box.hidden = true;
    }, 660);
  }

  function toggleCaptions() {
    if (!state.hasVideoSelected || elements.captionsButton.disabled) return;
    state.captionsEnabled = !state.captionsEnabled;
    applyCaptionMode();
    showPlayerFeedback(state.captionsEnabled ? "Captions ON" : "Captions OFF");
  }

  // ---------- Player UI ----------
  function updateSpeedUI() {
    elements.speedButton.textContent = state.playbackRate === 1 ? "1×" : `${state.playbackRate}×`;
    for (const button of elements.speedMenu.querySelectorAll("[data-speed]")) {
      const selected = Number(button.dataset.speed) === state.playbackRate;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-checked", String(selected));
    }
  }

  function closeSpeedMenu() {
    elements.speedMenu.hidden = true;
    elements.speedButton.setAttribute("aria-expanded", "false");
  }

  function toggleSpeedMenu() {
    if (elements.speedMenu.hidden) {
      elements.speedMenu.hidden = false;
      elements.speedButton.setAttribute("aria-expanded", "true");
      showControls(false);
    } else {
      closeSpeedMenu();
    }
  }

  function setPlaybackRate(rate) {
    if (!Number.isFinite(rate) || rate <= 0) return;
    state.playbackRate = rate;
    const video = elements.videoPlayer;
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;
    updateSpeedUI();
    closeSpeedMenu();
    showPlayerFeedback(`${rate === 1 ? "Normal (1×)" : `${rate}×`}`);
    showControls();
  }

  function updateTimeUI() {
    const video = elements.videoPlayer;
    const duration = video.duration;
    const hasDuration = Number.isFinite(duration) && duration > 0;
    const current = Number.isFinite(video.currentTime) ? video.currentTime : 0;
    const percent = hasDuration ? Math.min(100, Math.max(0, (current / duration) * 100)) : 0;

    elements.currentTime.textContent = formatTime(current);
    elements.durationTime.textContent = formatTime(hasDuration ? duration : 0);
    elements.seekBar.value = String(Math.round(percent * 10));
    elements.seekBar.style.setProperty("--seek", `${percent}%`);
    elements.seekBar.setAttribute(
      "aria-valuetext",
      `${formatTime(current)} of ${formatTime(hasDuration ? duration : 0)}`,
    );

    let bufferedPercent = percent;
    const buffered = video.buffered;
    if (hasDuration && buffered && buffered.length > 0) {
      try {
        const end = buffered.end(buffered.length - 1);
        bufferedPercent = Math.min(100, Math.max(percent, (end / duration) * 100));
      } catch {
        // ignore invalid buffered ranges
      }
    }
    elements.seekBar.style.setProperty("--buffered", `${bufferedPercent}%`);
    updateCaptions();
  }

  function updateVolumeUI() {
    const video = elements.videoPlayer;
    const muted = video.muted || video.volume === 0;
    const effective = muted ? 0 : video.volume;
    elements.volumeSlider.value = String(effective);
    elements.volumeSlider.style.setProperty("--volume", `${Math.round(effective * 100)}%`);
    elements.playerCard.classList.toggle("is-muted", muted);
    elements.muteButton.setAttribute("aria-label", muted ? "Unmute" : "Mute");
    elements.muteButton.title = muted ? "Unmute (M)" : "Mute (M)";
  }

  function setPlayerInteractive(enabled) {
    const controls = [
      elements.playPauseButton,
      elements.skipBackButton,
      elements.skipForwardButton,
      elements.muteButton,
      elements.volumeSlider,
      elements.speedButton,
      elements.fullscreenButton,
    ];
    for (const control of controls) control.disabled = !enabled;
    if (elements.pipButton) {
      const pipSupported = Boolean(
        document.pictureInPictureEnabled &&
        typeof elements.videoPlayer.requestPictureInPicture === "function",
      );
      elements.pipButton.hidden = !pipSupported;
      elements.pipButton.disabled = !enabled || !pipSupported;
    }
    elements.captionsButton.disabled = !enabled;
    if (!enabled) {
      elements.seekBar.disabled = true;
      if (elements.seekTooltip) elements.seekTooltip.hidden = true;
      closeSpeedMenu();
    }
  }

  function syncPlayerUI() {
    const video = elements.videoPlayer;
    const hasVideo = state.hasVideoSelected;
    const playing = hasVideo && !video.paused && !video.ended;
    const muted = video.muted || video.volume === 0;

    elements.playerCard.classList.toggle("is-playing", playing);
    elements.playerCard.classList.toggle("is-muted", muted);
    elements.playPauseButton.setAttribute("aria-label", playing ? "Pause" : "Play");
    elements.playPauseButton.title = playing ? "Pause (Space)" : "Play (Space)";

    const showCenter = hasVideo && state.videoReady && !playing;
    elements.centerPlayButton.hidden = !showCenter;

    if (!playing) {
      clearControlsTimer();
      elements.playerCard.classList.remove("is-controls-hidden");
    }
  }

  function syncFullscreenUI() {
    const active =
      document.fullscreenElement === elements.playerStage ||
      document.webkitFullscreenElement === elements.playerStage;
    elements.playerCard.classList.toggle("is-fullscreen", active);
    elements.fullscreenButton.setAttribute("aria-label", active ? "Exit fullscreen" : "Enter fullscreen");
    elements.fullscreenButton.title = active ? "Exit fullscreen (F)" : "Fullscreen (F)";
  }

  // ---------- Sidecar files ----------
  async function loadSidecars(entry, version) {
    const captionTracks = [];
    for (const caption of entry.captions) {
      try {
        const lang = caption.name.match(/\.([a-z]{2}(?:-[A-Za-z]{2})?)\.srt$/i)?.[1]?.toLowerCase() || "";
        if (lang !== "en") continue;
        const resp = await fetch(caption.url);
        if (!resp.ok) continue;
        const rawText = await resp.text();
        const isSrt = caption.name.toLowerCase().endsWith(".srt");
        const contents = isSrt ? makeVtt(rawText) : rawText;
        const blob = new Blob([contents], { type: "text/vtt" });
        const url = URL.createObjectURL(blob);
        captionTracks.push({
          url,
          label: getLanguageLabel(lang),
          srclang: lang,
          cues: isSrt ? parseSrt(rawText) : [],
        });
      } catch {
        // ignore failed captions
      }
    }

    const transcripts = [];
    for (const transcript of entry.transcripts) {
      try {
        const resp = await fetch(transcript.url);
        if (!resp.ok) continue;
        const contents = await resp.text();
        const lang = transcript.name.match(/\.([a-z]{2}(?:-[A-Za-z]{2})?)\.txt$/i)?.[1] || "unknown";
        transcripts.push({ name: transcript.name, contents, language: lang });
      } catch {
        // ignore failed transcripts
      }
    }

    if (version !== state.selectionVersion) {
      for (const track of captionTracks) URL.revokeObjectURL(track.url);
      return;
    }

    // Attach English track to the video element and drive custom overlay cues
    for (const track of captionTracks) {
      const trackEl = document.createElement("track");
      trackEl.kind = "subtitles";
      trackEl.label = track.label;
      trackEl.srclang = track.srclang;
      trackEl.default = true;
      trackEl.src = track.url;
      elements.videoPlayer.append(trackEl);
    }

    state.captionCues = captionTracks[0] ? captionTracks[0].cues : [];
    if (captionTracks.length === 0) state.captionsEnabled = false;
    elements.captionsButton.disabled = captionTracks.length === 0;
    state.lastCaptionText = "";
    applyCaptionMode();

    state.transcriptFiles = transcripts;
    renderTranscriptOptions();

    const resources = [];
    for (const res of entry.resources) {
      try {
        const resp = await fetch(res.url, { method: "HEAD" });
        if (resp.ok) resources.push(res);
      } catch {
        // ignore
      }
    }
    if (version === state.selectionVersion) renderResources(resources);
  }

  function renderTranscriptOptions() {
    const select = elements.transcriptSelect;
    select.replaceChildren();
    if (state.transcriptFiles.length === 0) {
      const option = document.createElement("option");
      option.textContent = "No transcript available";
      select.append(option);
      select.disabled = true;
      elements.transcriptText.textContent = "No transcript text file was found for this video.";
      return;
    }

    for (const transcript of state.transcriptFiles) {
      const option = document.createElement("option");
      option.value = transcript.name;
      option.textContent = getLanguageLabel(transcript.language);
      select.append(option);
    }
    select.disabled = false;
    showTranscript(select.value);
  }

  function showTranscript(fileName) {
    const transcript = state.transcriptFiles.find((item) => item.name === fileName);
    elements.transcriptText.textContent = transcript
      ? transcript.contents.trim() || "This transcript file is empty."
      : "No transcript text file was found for this video.";
  }

  function renderResources(files, options = {}) {
    elements.resourceList.replaceChildren();
    if (files.length === 0) {
      const empty = document.createElement("li");
      empty.className = "resource-empty";
      empty.textContent = "No additional lesson files were found for this lesson.";
      elements.resourceList.append(empty);
      return;
    }

    const mode = options.mode || "resource";
    for (const file of files) {
      const format = file.format || getPreviewFormat(file.name || file.url);
      const ext = getFileExtension(file.name || file.url);
      const isAudio = ["mp3", "wav", "m4a", "ogg", "aac"].includes(ext);
      const item = document.createElement("li");
      if (isAudio) {
        if (options.primaryAudioUrl && file.url === options.primaryAudioUrl) {
          item.className = "resource-audio-note";
          const noteLabel = document.createElement("span");
          noteLabel.className = "resource-name";
          noteLabel.textContent = `${file.name} (playing in Audio Narration bar above)`;
          const dl = document.createElement("a");
          dl.className = "resource-action";
          dl.href = file.url;
          dl.target = "_blank";
          dl.rel = "noopener noreferrer";
          dl.textContent = "Open MP3";
          item.append(noteLabel, dl);
          elements.resourceList.append(item);
          continue;
        }
        item.className = "resource-audio-item";
        const header = document.createElement("div");
        header.className = "resource-audio-header";
        const label = document.createElement("span");
        label.className = "resource-name";
        label.textContent = file.name;
        const dl = document.createElement("a");
        dl.className = "resource-action";
        dl.href = file.url;
        dl.target = "_blank";
        dl.rel = "noopener noreferrer";
        dl.textContent = "Open";
        header.append(label, dl);
        const audio = document.createElement("audio");
        audio.controls = true;
        audio.preload = "metadata";
        audio.src = file.url;
        audio.className = "resource-audio-player";
        item.append(header, audio);
        elements.resourceList.append(item);
        continue;
      }
      const control = document.createElement(format ? "button" : "a");
      if (format) {
        control.type = "button";
        control.className = "resource-link";
        if (mode === "reading" && file.isPrimaryReadingFormat) {
          const active = format === options.activeFormat;
          control.dataset.readingFormat = format;
          control.classList.toggle("is-active", active);
          if (active) control.setAttribute("aria-current", "true");
          control.addEventListener("click", () => mainDocViewer.switchFormat(format));
        } else {
          control.addEventListener("click", () => openResourceModal(file));
        }
      } else {
        control.className = "resource-link";
        control.href = file.url;
        control.target = "_blank";
        control.rel = "noopener noreferrer";
      }

      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 20 20");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = '<path d="M13.5 3.5H5v13h10V9.5L13.5 3.5Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"></path><path d="M7.5 10.5h6m0 0l-3-3m3 3l-3 3" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"></path>';
      const label = document.createElement("span");
      label.className = "resource-name";
      label.textContent = file.name;
      const action = document.createElement("span");
      action.className = "resource-action";
      if (mode === "reading") {
        action.textContent = format === options.activeFormat ? "Viewing" : "Open";
      } else {
        action.textContent = format ? "Preview" : "Open";
      }
      control.append(icon, label, action);
      item.append(control);
      elements.resourceList.append(item);
    }
  }

  function updateReadingResourceStates(format) {
    for (const control of elements.resourceList.querySelectorAll("[data-reading-format]")) {
      const active = control.dataset.readingFormat === format;
      control.classList.toggle("is-active", active);
      if (active) control.setAttribute("aria-current", "true");
      else control.removeAttribute("aria-current");
      const action = control.querySelector(".resource-action");
      if (action) action.textContent = active ? "Viewing" : "Open";
    }
  }

  // ---------- Embeddable document viewer (HTML & PDF) ----------
  const DOC_ERROR_FALLBACK =
    "The document could not be loaded. Check your connection and try again.";

  const DOC_READER_CSS = `
    * { box-sizing: border-box; }
    html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
    body {
      margin: 0;
      padding: clamp(18px, 4vw, 40px) clamp(16px, 5vw, 56px) 48px;
      background: #fff;
      color: #202124;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 16px;
      line-height: 1.65;
      overflow-wrap: break-word;
    }
    co-content { display: block; max-width: 880px; margin: 0 auto; }
    p { margin: 0 0 1em; }
    h1, h2, h3, h4, h5, h6 {
      margin: 1.4em 0 0.6em;
      color: #1f1f1f;
      font-weight: 700;
      line-height: 1.3;
    }
    h1 { font-size: 1.8em; }
    h2 { font-size: 1.45em; }
    h3 { font-size: 1.2em; }
    h4 { font-size: 1.05em; }
    co-content > :first-child, .reading-root > :first-child { margin-top: 0; }
    a { color: #0056d2; text-decoration: underline; text-underline-offset: 2px; }
    a:hover { color: #00419e; }
    a:focus-visible { outline: 2px solid #0056d2; outline-offset: 2px; border-radius: 2px; }
    ul, ol { margin: 0 0 1em; padding-left: 1.5em; }
    li { margin: 0.35em 0; }
    img, video, svg { max-width: 100%; height: auto; }
    img { display: block; margin: 1em auto; border-radius: 4px; }
    figure { margin: 1.2em 0; }
    figcaption { margin-top: 0.4em; color: #5f6368; font-size: 0.85em; text-align: center; }
    blockquote {
      margin: 1em 0;
      padding: 0.2em 0 0.2em 1em;
      border-left: 3px solid #c8ced6;
      color: #3c4043;
    }
    pre {
      margin: 1em 0;
      padding: 12px 14px;
      overflow-x: auto;
      border-radius: 6px;
      background: #1f2328;
      color: #f6f8fa;
      font-size: 0.85em;
      line-height: 1.5;
      white-space: pre;
    }
    code { font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace; font-size: 0.92em; }
    :not(pre) > code { padding: 0.12em 0.35em; border-radius: 4px; background: #f1f3f4; }
    .table-scroll {
      max-width: 100%;
      margin: 1em 0;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }
    table { width: auto; max-width: none; border-collapse: collapse; font-size: 0.92em; }
    th, td { padding: 8px 12px; border: 1px solid #dfe3e8; text-align: left; vertical-align: top; }
    th { background: #f4f7fb; font-weight: 700; }
    hr { margin: 1.6em 0; border: 0; border-top: 1px solid #dfe3e8; }
    a.asset-chip {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin: 0.45em 0;
      padding: 8px 12px;
      border: 1px solid #adcfff;
      border-radius: 6px;
      background: #f0f6ff;
      color: #0b408b;
      font-size: 0.9em;
      font-weight: 600;
      line-height: 1.35;
      text-decoration: none;
      cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease;
    }
    a.asset-chip:hover {
      border-color: #0056d2;
      background: #e3eeff;
      color: #0056d2;
    }
    .asset-chip-label {
      padding: 1px 6px;
      border-radius: 999px;
      background: #e0ecff;
      color: #0056d2;
      font-size: 0.72em;
      font-weight: 700;
      letter-spacing: 0.4px;
      text-transform: uppercase;
    }
    .asset-chip-ext {
      padding: 1px 5px;
      border-radius: 4px;
      background: #fff;
      color: #5f6368;
      font-size: 0.72em;
      font-weight: 700;
    }
    @media (max-width: 640px) {
      body { padding: 18px 16px 36px; font-size: 15.5px; line-height: 1.62; }
      th, td { padding: 6px 9px; }
      pre { padding: 10px 12px; }
    }
    @media (prefers-reduced-motion: reduce) {
      * { scroll-behavior: auto !important; }
    }
  `;

  function normalizeMatchKey(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  function findLocalAssetResource(name, extension, resources) {
    if (!Array.isArray(resources) || resources.length === 0) return null;
    const ext = String(extension || "").toLowerCase().replace(/^\./, "");
    const targetKey = normalizeMatchKey(name);
    const sameExt = ext
      ? resources.filter((r) => getFileExtension(r.name || r.url) === ext)
      : resources;
    if (sameExt.length === 1 && !targetKey) return sameExt[0];
    const exact = sameExt.find((r) => normalizeMatchKey(r.name).includes(targetKey));
    if (exact) return exact;
    if (sameExt.length === 1) return sameExt[0];
    return null;
  }

  function buildInlineHtmlFragment(source, resources = []) {
    const parsed = new DOMParser().parseFromString(source, "text/html");
    parsed
      .querySelectorAll(
        "script, style, noscript, iframe, frame, frameset, object, embed, applet, base, link, form, meta[http-equiv]",
      )
      .forEach((node) => node.remove());

    parsed.querySelectorAll("*").forEach((node) => {
      for (const attr of [...node.attributes]) {
        const name = attr.name.toLowerCase();
        if (name.startsWith("on") || name === "srcdoc" || name === "formaction") {
          node.removeAttribute(attr.name);
          continue;
        }
        if (["href", "src", "xlink:href", "action"].includes(name)) {
          const value = attr.value.trim().toLowerCase();
          if (
            value.startsWith("javascript:") ||
            value.startsWith("vbscript:") ||
            (name !== "href" && value.startsWith("data:text/html"))
          ) {
            node.removeAttribute(attr.name);
          }
        }
      }
    });

    for (const link of parsed.querySelectorAll("a[href]")) {
      const href = (link.getAttribute("href") || "").trim();
      if (!href.startsWith("#")) {
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
      }
    }

    for (const image of parsed.querySelectorAll("img")) {
      if (!image.hasAttribute("loading")) image.setAttribute("loading", "lazy");
      if (!image.hasAttribute("decoding")) image.setAttribute("decoding", "async");
      if (!image.hasAttribute("alt")) image.setAttribute("alt", "");
    }

    for (const asset of [...parsed.querySelectorAll("asset")]) {
      const name = asset.getAttribute("name") || "Attachment";
      const assetId = asset.getAttribute("id") || "";
      const rawExt = (asset.getAttribute("extension") || "").toLowerCase();
      const extension = rawExt.toUpperCase();
      const localMatch = findLocalAssetResource(name, rawExt, resources);
      const fallbackUrl =
        assetId && rawExt
          ? `https://www.coursera.org/api/rest/v1/asset/download/${encodeURIComponent(rawExt)}/${encodeURIComponent(assetId)}?pageStart=&pageEnd=`
          : null;
      const href = localMatch ? localMatch.url : fallbackUrl;
      const previewFmt = localMatch ? getPreviewFormat(localMatch.name || localMatch.url) : null;

      const chip = parsed.createElement(href ? "a" : "span");
      chip.className = "asset-chip";
      if (href) {
        chip.setAttribute("href", href);
        chip.setAttribute("target", "_blank");
        chip.setAttribute("rel", "noopener noreferrer");
        if (previewFmt === "pdf" || previewFmt === "xlsx") {
          chip.dataset.previewFormat = previewFmt;
          chip.dataset.previewName = localMatch.name;
          chip.dataset.previewUrl = localMatch.url;
          chip.title = `Preview ${extension || "file"} in-page`;
        } else {
          chip.title = localMatch ? "Open saved course file" : "Open file on Coursera";
        }
      }
      const label = parsed.createElement("span");
      label.className = "asset-chip-label";
      label.textContent = previewFmt === "pdf" || previewFmt === "xlsx"
        ? "Preview"
        : localMatch
          ? "Open file"
          : href
            ? "Open on Coursera"
            : "Attachment";
      const nameSpan = parsed.createElement("span");
      nameSpan.textContent = name;
      chip.append(label, nameSpan);
      if (extension) {
        const ext = parsed.createElement("span");
        ext.className = "asset-chip-ext";
        ext.textContent = extension;
        chip.append(ext);
      }
      asset.replaceWith(chip);
    }

    for (const table of [...parsed.querySelectorAll("table")]) {
      if (table.parentElement && table.parentElement.classList.contains("table-scroll")) continue;
      const wrapper = parsed.createElement("div");
      wrapper.className = "table-scroll";
      table.replaceWith(wrapper);
      wrapper.append(table);
    }

    const fragment = document.createDocumentFragment();
    if (parsed.body) {
      while (parsed.body.firstChild) {
        fragment.append(document.importNode(parsed.body.firstChild, true));
      }
    }
    return fragment;
  }

  function colIndexToLetter(index) {
    let n = index + 1;
    let out = "";
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }

  function renderXlsxSheet(workbook, sheetName, scrollEl) {
    scrollEl.replaceChildren();
    const sheet = workbook.Sheets[sheetName];
    if (!sheet || !window.XLSX) {
      const empty = document.createElement("div");
      empty.className = "xlsx-empty";
      empty.textContent = "This sheet is empty.";
      scrollEl.append(empty);
      return;
    }
    const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
    if (!rows.length) {
      const empty = document.createElement("div");
      empty.className = "xlsx-empty";
      empty.textContent = "This sheet has no rows.";
      scrollEl.append(empty);
      return;
    }
    let maxCols = 0;
    for (const row of rows) {
      if (row.length > maxCols) maxCols = row.length;
    }
    maxCols = Math.min(maxCols, 60);
    const maxRows = Math.min(rows.length, 500);

    const table = document.createElement("table");
    table.className = "xlsx-table";
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    const corner = document.createElement("th");
    corner.className = "xlsx-corner";
    headRow.append(corner);
    for (let c = 0; c < maxCols; c++) {
      const th = document.createElement("th");
      th.textContent = colIndexToLetter(c);
      headRow.append(th);
    }
    thead.append(headRow);
    table.append(thead);

    const tbody = document.createElement("tbody");
    for (let r = 0; r < maxRows; r++) {
      const tr = document.createElement("tr");
      const num = document.createElement("td");
      num.className = "xlsx-row-num";
      num.textContent = String(r + 1);
      tr.append(num);
      const rowData = rows[r] || [];
      for (let c = 0; c < maxCols; c++) {
        const td = document.createElement("td");
        td.textContent = rowData[c] === null || rowData[c] === undefined ? "" : String(rowData[c]);
        tr.append(td);
      }
      tbody.append(tr);
    }
    table.append(tbody);
    scrollEl.append(table);
  }

  function createDocumentViewer(root, options = {}) {
    if (!root) {
      return {
        open() {},
        close() {},
        clear() {},
        switchFormat() {},
        retry() {},
        getFormat: () => null,
        handlePdfKey: () => false,
        toggleFullscreen() {},
        isFauxFullscreen: () => false,
        exitFauxFullscreen: () => false,
        isFullscreen: () => false,
      };
    }

    const query = (selector) => root.querySelector(selector);
    const refs = {
      badge: query("[data-doc-type-badge]"),
      title: query("[data-doc-title]"),
      formatSwitch: query("[data-doc-format-switch]"),
      formatButtons: [...root.querySelectorAll("[data-doc-format]")],
      pdfToolbar: query("[data-pdf-toolbar]"),
      pdfPrev: query("[data-pdf-prev]"),
      pdfNext: query("[data-pdf-next]"),
      pdfPageInput: query("[data-pdf-page-input]"),
      pdfPageCount: query("[data-pdf-page-count]"),
      zoomOut: query("[data-pdf-zoom-out]"),
      zoomIn: query("[data-pdf-zoom-in]"),
      zoomLabel: query("[data-pdf-zoom-label]"),
      fit: query("[data-pdf-fit]"),
      rotate: query("[data-pdf-rotate]"),
      open: query("[data-doc-open]"),
      download: query("[data-doc-download]"),
      listen: query("[data-doc-listen]"),
      fullscreen: query("[data-doc-fullscreen]"),
      retry: query("[data-doc-retry]"),
      loading: query("[data-doc-loading]"),
      error: query("[data-doc-error]"),
      errorText: query("[data-doc-error-text]"),
      htmlInline: query("[data-html-inline]"),
      xlsxViewer: query("[data-xlsx-viewer]"),
      xlsxTabs: query("[data-xlsx-tabs]"),
      xlsxScroll: query("[data-xlsx-scroll]"),
      pdfViewer: query("[data-pdf-viewer]"),
      pdfScroll: query("[data-pdf-scroll]"),
      pdfPageShell: query("[data-pdf-page-shell]"),
      canvas: query("[data-pdf-canvas]"),
    };

    let version = 0;
    let current = null;
    let status = "idle";
    let activeAbort = null;
    let fetchTimer = null;
    let loadingTask = null;
    let pdfDoc = null;
    let pdfPage = 1;
    let pdfPageCount = 0;
    let pdfZoom = 1;
    let pdfRotation = 0;
    let renderTask = null;
    let renderToken = 0;
    let pendingFrameLoad = false;
    let pendingFrameVersion = 0;
    let fauxFullscreen = false;
    let lastScrollWidth = 0;
    let resizeRaf = 0;

    if (refs.download) {
      refs.download.target = "_blank";
      refs.download.rel = "noopener noreferrer";
    }

    function getFullscreenElement() {
      return document.fullscreenElement || document.webkitFullscreenElement || null;
    }

    function isFullscreenActive() {
      return getFullscreenElement() === root || fauxFullscreen;
    }

    function syncFullscreenUI() {
      const active = isFullscreenActive();
      root.classList.toggle("is-fullscreen", active);
      root.classList.toggle("is-faux-fullscreen", fauxFullscreen);
      if (!refs.fullscreen) return;
      refs.fullscreen.setAttribute(
        "aria-label",
        active ? "Exit fullscreen document view" : "Fullscreen document view",
      );
      refs.fullscreen.title = active ? "Exit fullscreen (Esc)" : "Fullscreen reading view (F)";
    }

    function setStatus(next) {
      status = next;
      if (refs.loading) refs.loading.hidden = next !== "loading";
      if (refs.error) refs.error.hidden = next !== "error";
      syncPdfToolbar();
    }

    function setLink(link, url, isDownload = false) {
      if (!link) return;
      if (url) {
        link.href = url;
        link.setAttribute("aria-disabled", "false");
        if (isDownload) link.setAttribute("download", current?.downloadName || "");
      } else {
        link.removeAttribute("href");
        link.setAttribute("aria-disabled", "true");
        if (isDownload) link.removeAttribute("download");
      }
    }

    function syncPdfToolbar() {
      const isPdf = Boolean(current && current.format === "pdf");
      const ready = isPdf && Boolean(pdfDoc);
      if (refs.pdfToolbar) refs.pdfToolbar.hidden = !isPdf;
      if (refs.pdfPrev) refs.pdfPrev.disabled = !ready || pdfPage <= 1;
      if (refs.pdfNext) refs.pdfNext.disabled = !ready || pdfPage >= pdfPageCount;
      if (refs.pdfPageInput) {
        refs.pdfPageInput.disabled = !ready;
        refs.pdfPageInput.max = String(pdfPageCount || 1);
        if (document.activeElement !== refs.pdfPageInput) {
          refs.pdfPageInput.value = String(ready ? pdfPage : 1);
        }
      }
      if (refs.pdfPageCount) refs.pdfPageCount.textContent = String(ready ? pdfPageCount : 1);
      if (refs.zoomIn) refs.zoomIn.disabled = !ready || pdfZoom >= 3;
      if (refs.zoomOut) refs.zoomOut.disabled = !ready || pdfZoom <= 0.5;
      if (refs.zoomLabel) refs.zoomLabel.textContent = `${Math.round(pdfZoom * 100)}%`;
      if (refs.fit) refs.fit.disabled = !ready;
      if (refs.rotate) refs.rotate.disabled = !ready;
    }

    function updateHeader() {
      if (!current) return;
      const format = current.format;
      if (refs.badge) refs.badge.textContent = (format || "file").toUpperCase();
      if (refs.title) refs.title.textContent = current.title;
      const hasHtml = Boolean(current.htmlUrl);
      const hasPdf = Boolean(current.pdfUrl);
      if (refs.formatSwitch) refs.formatSwitch.hidden = !(hasHtml && hasPdf);
      for (const button of refs.formatButtons) {
        const buttonFormat = button.dataset.docFormat;
        const available = buttonFormat === "pdf" ? hasPdf : hasHtml;
        const active = buttonFormat === format;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
        button.disabled = !available;
      }
      const url = format === "pdf"
        ? current.pdfUrl
        : format === "xlsx"
          ? current.xlsxUrl
          : format === "html"
            ? current.htmlUrl
            : null;
      setLink(refs.open, url, false);
      setLink(refs.download, url, true);
    }

    function teardownPdf() {
      renderToken++;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore cancel failures
        }
        renderTask = null;
      }
      if (loadingTask) {
        const task = loadingTask;
        loadingTask = null;
        try {
          const promise = task.destroy();
          if (promise && typeof promise.catch === "function") promise.catch(() => {});
        } catch {
          // ignore
        }
      }
      if (pdfDoc) {
        const doc = pdfDoc;
        pdfDoc = null;
        try {
          const promise = doc.destroy();
          if (promise && typeof promise.catch === "function") promise.catch(() => {});
        } catch {
          // ignore
        }
      }
      pdfPage = 1;
      pdfPageCount = 0;
      pdfZoom = 1;
      pdfRotation = 0;
      lastScrollWidth = 0;
      if (refs.pdfViewer) refs.pdfViewer.classList.remove("is-rendering");
      if (refs.pdfScroll) refs.pdfScroll.setAttribute("aria-busy", "false");
    }

    let lastReadingText = "";
    let isSpeaking = false;

    function stopSpeech() {
      if (isSpeaking && window.speechSynthesis) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      isSpeaking = false;
      if (refs.listen) {
        refs.listen.classList.remove("is-active");
        refs.listen.setAttribute("aria-pressed", "false");
        refs.listen.textContent = "Listen";
      }
    }

    function syncListenButton() {
      if (!refs.listen) return;
      const supported = Boolean(
        "speechSynthesis" in window &&
        typeof window.SpeechSynthesisUtterance === "function",
      );
      const canListen = Boolean(
        supported &&
        current &&
        current.format === "html" &&
        !current.hasAudioNarration &&
        lastReadingText.length > 0,
      );
      refs.listen.hidden = !canListen;
      if (!canListen) stopSpeech();
    }

    function toggleListen() {
      if (!("speechSynthesis" in window) || !lastReadingText) return;
      if (isSpeaking) {
        stopSpeech();
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new window.SpeechSynthesisUtterance(lastReadingText);
        utterance.lang = "en-US";
        utterance.rate = 1;
        utterance.onend = () => stopSpeech();
        utterance.onerror = () => stopSpeech();
        isSpeaking = true;
        if (refs.listen) {
          refs.listen.classList.add("is-active");
          refs.listen.setAttribute("aria-pressed", "true");
          refs.listen.textContent = "Stop";
        }
        window.speechSynthesis.speak(utterance);
      } catch {
        stopSpeech();
      }
    }

    if (refs.listen) {
      refs.listen.addEventListener("click", toggleListen);
    }

    function cancelAsync() {
      stopSpeech();
      if (activeAbort) {
        activeAbort.abort();
        activeAbort = null;
      }
      if (fetchTimer) {
        clearTimeout(fetchTimer);
        fetchTimer = null;
      }
      if (resizeRaf) {
        cancelAnimationFrame(resizeRaf);
        resizeRaf = 0;
      }
      teardownPdf();
    }

    function showError(message) {
      setStatus("error");
      if (refs.errorText) refs.errorText.textContent = message || DOC_ERROR_FALLBACK;
      if (refs.retry) refs.retry.hidden = !current || !(current.htmlUrl || current.pdfUrl || current.xlsxUrl);
      if (refs.htmlInline) refs.htmlInline.hidden = true;
      if (refs.xlsxViewer) refs.xlsxViewer.hidden = true;
      if (refs.pdfViewer) refs.pdfViewer.classList.remove("is-rendering");
      if (refs.pdfScroll) refs.pdfScroll.setAttribute("aria-busy", "false");
    }

    function schedulePdfRefit() {
      if (!current || current.format !== "pdf" || !pdfDoc) return;
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (!current || current.format !== "pdf" || !pdfDoc || !refs.pdfScroll) return;
        const style = window.getComputedStyle(refs.pdfScroll);
        const availWidth = Math.max(
          160,
          refs.pdfScroll.clientWidth -
            (parseFloat(style.paddingLeft) || 0) -
            (parseFloat(style.paddingRight) || 0),
        );
        if (Math.abs(availWidth - lastScrollWidth) < 1) return;
        renderPdfPage(version, true);
      });
    }

    async function renderPdfPage(targetVersion, keepScroll = false) {
      if (!pdfDoc || targetVersion !== version) return;
      const token = ++renderToken;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
        renderTask = null;
      }

      const scroll = refs.pdfScroll;
      const previousTop = scroll ? scroll.scrollTop : 0;
      const previousLeft = scroll ? scroll.scrollLeft : 0;
      const previousMaxTop = scroll ? Math.max(0, scroll.scrollHeight - scroll.clientHeight) : 0;
      const previousMaxLeft = scroll ? Math.max(0, scroll.scrollWidth - scroll.clientWidth) : 0;
      const topRatio = previousMaxTop > 0 ? previousTop / previousMaxTop : 0;
      const leftRatio = previousMaxLeft > 0 ? previousLeft / previousMaxLeft : 0;

      if (refs.pdfViewer) refs.pdfViewer.classList.add("is-rendering");
      if (scroll) scroll.setAttribute("aria-busy", "true");

      try {
        const page = await pdfDoc.getPage(pdfPage);
        if (token !== renderToken || targetVersion !== version) return;

        const rotation = ((page.rotate || 0) + pdfRotation) % 360;
        const baseViewport = page.getViewport({ scale: 1, rotation });
        const scrollStyle = window.getComputedStyle(scroll);
        const padLeft = parseFloat(scrollStyle.paddingLeft) || 0;
        const padRight = parseFloat(scrollStyle.paddingRight) || 0;
        const availWidth = Math.max(160, scroll.clientWidth - padLeft - padRight);
        lastScrollWidth = availWidth;

        const fitScale = availWidth / baseViewport.width;
        const scale = Math.max(0.1, fitScale * pdfZoom);
        const viewport = page.getViewport({ scale, rotation });
        const cssWidth = Math.max(1, Math.floor(viewport.width));
        const cssHeight = Math.max(1, Math.floor(viewport.height));
        const pixelArea = Math.max(1, viewport.width * viewport.height);
        const outputScale = Math.max(
          0.5,
          Math.min(
            window.devicePixelRatio || 1,
            2.5,
            Math.sqrt(12_000_000 / pixelArea),
            4096 / Math.max(1, viewport.width),
            4096 / Math.max(1, viewport.height),
          ),
        );
        const canvas = refs.canvas;
        if (!canvas) throw new Error("PDF canvas is unavailable.");

        canvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
        canvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;
        if (refs.pdfPageShell) refs.pdfPageShell.style.width = `${cssWidth}px`;

        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("Canvas rendering is unavailable.");
        context.save();
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.restore();

        const task = page.render({
          canvasContext: context,
          viewport,
          transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null,
        });
        renderTask = task;
        await task.promise;
        if (renderTask === task) renderTask = null;
        if (token !== renderToken || targetVersion !== version) return;

        if (refs.pdfViewer) refs.pdfViewer.classList.remove("is-rendering");
        scroll.setAttribute("aria-busy", "false");
        scroll.dataset.page = String(pdfPage);
        syncPdfToolbar();

        if (keepScroll) {
          requestAnimationFrame(() => {
            if (targetVersion !== version || token !== renderToken) return;
            const maxTop = Math.max(0, scroll.scrollHeight - scroll.clientHeight);
            const maxLeft = Math.max(0, scroll.scrollWidth - scroll.clientWidth);
            scroll.scrollTop = topRatio * maxTop;
            scroll.scrollLeft = leftRatio * maxLeft;
          });
        } else {
          scroll.scrollTop = 0;
          scroll.scrollLeft = 0;
        }
        setStatus("ready");
      } catch (error) {
        if (error && error.name === "RenderingCancelledException") return;
        if (token !== renderToken || targetVersion !== version) return;
        renderTask = null;
        showError("Could not display this PDF page. Try again or open the original file.");
      }
    }

    function goToPage(target) {
      if (!pdfDoc || !Number.isFinite(target)) return;
      const next = Math.min(pdfPageCount, Math.max(1, Math.trunc(target)));
      if (next === pdfPage) {
        syncPdfToolbar();
        return;
      }
      pdfPage = next;
      syncPdfToolbar();
      renderPdfPage(version, false);
    }

    function zoomBy(delta) {
      if (!pdfDoc) return;
      const next = Math.min(3, Math.max(0.5, Math.round((pdfZoom + delta) * 100) / 100));
      if (next === pdfZoom) return;
      pdfZoom = next;
      syncPdfToolbar();
      renderPdfPage(version, true);
    }

    function fitWidth() {
      if (!pdfDoc) return;
      pdfZoom = 1;
      syncPdfToolbar();
      renderPdfPage(version, true);
    }

    function rotatePage() {
      if (!pdfDoc) return;
      pdfRotation = (pdfRotation + 90) % 360;
      syncPdfToolbar();
      renderPdfPage(version, false);
    }

    function commitPageInput() {
      if (!refs.pdfPageInput) return;
      if (!pdfDoc) {
        refs.pdfPageInput.value = "1";
        return;
      }
      const parsed = Number.parseInt(refs.pdfPageInput.value, 10);
      if (!Number.isFinite(parsed)) {
        refs.pdfPageInput.value = String(pdfPage);
        return;
      }
      const target = Math.min(pdfPageCount, Math.max(1, parsed));
      refs.pdfPageInput.value = String(target);
      if (target !== pdfPage) goToPage(target);
    }

    async function loadHtml(targetVersion) {
      const controller = new AbortController();
      activeAbort = controller;
      const timer = setTimeout(() => controller.abort(), 30000);
      fetchTimer = timer;
      try {
        const resp = await fetch(current.htmlUrl, { signal: controller.signal });
        if (targetVersion !== version) return;
        if (!resp.ok) throw new Error(`Server responded with ${resp.status}.`);
        const source = await resp.text();
        if (targetVersion !== version) return;
        const stripped = source
          .replace(/<style[\s\S]*?<\/style>/gi, "")
          .replace(/<script[\s\S]*?<\/script>/gi, "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        lastReadingText = stripped;
        // Auto-open pure-PDF wrapper readings (e.g. "How to Identify Your Riskiest Business Model")
        if (
          current.pdfUrl &&
          !current.userForcedHtml &&
          /<asset\b[^>]*extension=["']?pdf["']?/i.test(source) &&
          stripped.length < 40
        ) {
          displayFormat("pdf");
          return;
        }
        const fragment = buildInlineHtmlFragment(source, current.resources || []);
        if (refs.htmlInline) {
          refs.htmlInline.replaceChildren(fragment);
          refs.htmlInline.querySelectorAll("a[data-preview-format]").forEach((anchor) => {
            anchor.addEventListener("click", (event) => {
              event.preventDefault();
              openResourceModal({
                name: anchor.dataset.previewName || "Document",
                url: anchor.dataset.previewUrl || anchor.href,
                format: anchor.dataset.previewFormat,
              });
            });
          });
          refs.htmlInline.hidden = false;
        }
        if (refs.xlsxViewer) refs.xlsxViewer.hidden = true;
        if (refs.pdfViewer) refs.pdfViewer.hidden = true;
        setStatus("ready");
        syncListenButton();
      } catch (error) {
        if (targetVersion !== version) return;
        if (error && error.name === "AbortError") {
          showError("Loading the document timed out. Check your connection and try again.");
        } else {
          showError(
            error && error.message
              ? `Could not load this HTML document (${error.message})`
              : "Could not load this HTML document.",
          );
        }
      } finally {
        clearTimeout(timer);
        if (fetchTimer === timer) fetchTimer = null;
        if (activeAbort === controller) activeAbort = null;
      }
    }

    async function loadXlsx(targetVersion) {
      if (!window.XLSX) {
        showError("The spreadsheet viewer could not be loaded. Download the file instead.");
        return;
      }
      if (refs.htmlInline) refs.htmlInline.hidden = true;
      if (refs.pdfViewer) refs.pdfViewer.hidden = true;
      if (refs.xlsxViewer) refs.xlsxViewer.hidden = false;
      if (refs.xlsxTabs) {
        refs.xlsxTabs.replaceChildren();
        refs.xlsxTabs.hidden = true;
      }
      if (refs.xlsxScroll) refs.xlsxScroll.replaceChildren();

      const controller = new AbortController();
      activeAbort = controller;
      const timer = setTimeout(() => controller.abort(), 60000);
      fetchTimer = timer;
      try {
        const resp = await fetch(current.xlsxUrl, { signal: controller.signal });
        if (targetVersion !== version) return;
        if (!resp.ok) throw new Error(`Server responded with ${resp.status}.`);
        const buffer = await resp.arrayBuffer();
        if (targetVersion !== version) return;
        const workbook = window.XLSX.read(buffer, { type: "array" });
        const sheetNames = workbook.SheetNames || [];
        if (sheetNames.length === 0) {
          showError("This spreadsheet contains no sheets.");
          return;
        }
        if (refs.xlsxTabs && sheetNames.length > 1) {
          refs.xlsxTabs.hidden = false;
          sheetNames.forEach((name, idx) => {
            const tab = document.createElement("button");
            tab.type = "button";
            tab.role = "tab";
            tab.className = "xlsx-tab" + (idx === 0 ? " is-active" : "");
            tab.setAttribute("aria-selected", String(idx === 0));
            tab.textContent = name;
            tab.addEventListener("click", () => {
              refs.xlsxTabs.querySelectorAll(".xlsx-tab").forEach((b) => {
                const active = b === tab;
                b.classList.toggle("is-active", active);
                b.setAttribute("aria-selected", String(active));
              });
              renderXlsxSheet(workbook, name, refs.xlsxScroll);
            });
            refs.xlsxTabs.append(tab);
          });
        }
        renderXlsxSheet(workbook, sheetNames[0], refs.xlsxScroll);
        setStatus("ready");
      } catch (error) {
        if (targetVersion !== version) return;
        if (error && error.name === "AbortError") {
          showError("Loading the spreadsheet timed out. Check your connection and try again.");
        } else {
          showError(
            error && error.message
              ? `Could not load this spreadsheet (${error.message})`
              : "Could not load this spreadsheet.",
          );
        }
      } finally {
        clearTimeout(timer);
        if (fetchTimer === timer) fetchTimer = null;
        if (activeAbort === controller) activeAbort = null;
      }
    }

    async function loadPdf(targetVersion) {
      if (!window.pdfjsLib) {
        showError("The PDF renderer could not be loaded. Open or download the PDF instead.");
        return;
      }
      if (refs.htmlInline) refs.htmlInline.hidden = true;
      if (refs.xlsxViewer) refs.xlsxViewer.hidden = true;
      refs.pdfViewer.hidden = false;
      refs.pdfScroll.scrollTop = 0;
      refs.pdfScroll.scrollLeft = 0;

      const controller = new AbortController();
      activeAbort = controller;
      const timer = setTimeout(() => controller.abort(), 60000);
      fetchTimer = timer;
      try {
        const resp = await fetch(current.pdfUrl, { signal: controller.signal });
        if (targetVersion !== version) return;
        if (!resp.ok) throw new Error(`Server responded with ${resp.status}.`);
        const buffer = await resp.arrayBuffer();
        if (targetVersion !== version) return;

        const task = window.pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
          isEvalSupported: false,
        });
        loadingTask = task;
        let doc;
        try {
          doc = await task.promise;
        } finally {
          if (loadingTask === task) loadingTask = null;
        }
        if (targetVersion !== version) {
          try {
            const promise = doc.destroy();
            if (promise && typeof promise.catch === "function") promise.catch(() => {});
          } catch {
            // ignore
          }
          return;
        }
        pdfDoc = doc;
        pdfPageCount = doc.numPages || 1;
        pdfPage = 1;
        pdfZoom = 1;
        pdfRotation = 0;
        syncPdfToolbar();
        await renderPdfPage(targetVersion, false);
      } catch (error) {
        if (targetVersion !== version) return;
        if (error && error.name === "RenderingCancelledException") return;
        if (error && error.name === "AbortError") {
          showError("Loading the PDF timed out. Check your connection and try again.");
        } else {
          showError(
            error && error.message
              ? `Could not load this PDF (${error.message})`
              : "Could not load this PDF.",
          );
        }
      } finally {
        clearTimeout(timer);
        if (fetchTimer === timer) fetchTimer = null;
        if (activeAbort === controller) activeAbort = null;
      }
    }

    function displayFormat(format) {
      if (!current) return;
      const url = format === "pdf"
        ? current.pdfUrl
        : format === "xlsx"
          ? current.xlsxUrl
          : current.htmlUrl;
      if (!url) return;
      version++;
      const targetVersion = version;
      cancelAsync();
      pendingFrameLoad = false;
      pendingFrameVersion = 0;
      current.format = format;
      if (format !== "html") {
        lastReadingText = "";
        syncListenButton();
      }
      if (typeof options.onFormatChange === "function") {
        options.onFormatChange(format);
      }
      updateHeader();
      if (refs.htmlInline) {
        refs.htmlInline.hidden = true;
        refs.htmlInline.replaceChildren();
      }
      if (refs.xlsxViewer) refs.xlsxViewer.hidden = true;
      if (refs.pdfViewer) refs.pdfViewer.hidden = true;
      setStatus("loading");
      if (format === "html") loadHtml(targetVersion);
      else if (format === "xlsx") loadXlsx(targetVersion);
      else loadPdf(targetVersion);
    }

    function open(spec) {
      version++;
      cancelAsync();
      pendingFrameLoad = false;
      pendingFrameVersion = 0;
      if (refs.htmlInline) {
        refs.htmlInline.hidden = true;
        refs.htmlInline.replaceChildren();
      }
      if (refs.xlsxViewer) refs.xlsxViewer.hidden = true;
      if (refs.pdfViewer) refs.pdfViewer.hidden = true;
      if (refs.errorText) refs.errorText.textContent = "";
      root.hidden = false;

      const htmlUrl = spec.htmlUrl || null;
      const pdfUrl = spec.pdfUrl || null;
      const xlsxUrl = spec.xlsxUrl || null;
      let format = ["pdf", "xlsx", "html"].includes(spec.format) ? spec.format : null;
      if (format === "pdf" && !pdfUrl) format = htmlUrl ? "html" : xlsxUrl ? "xlsx" : null;
      if (format === "xlsx" && !xlsxUrl) format = htmlUrl ? "html" : pdfUrl ? "pdf" : null;
      if (format === "html" && !htmlUrl) format = pdfUrl ? "pdf" : xlsxUrl ? "xlsx" : null;
      if (!format) format = htmlUrl ? "html" : pdfUrl ? "pdf" : xlsxUrl ? "xlsx" : null;

      current = {
        title: spec.title || "Document",
        htmlUrl,
        pdfUrl,
        xlsxUrl,
        hasAudioNarration: Boolean(spec.hasAudioNarration),
        resources: spec.resources || [],
        userForcedHtml: false,
        downloadName: spec.downloadName || spec.title || "",
        format,
      };

      if (!format) {
        updateHeader();
        showError("No document file is available for this item.");
        return;
      }
      updateHeader();
      displayFormat(format);
    }

    function close() {
      version++;
      cancelAsync();
      pendingFrameLoad = false;
      pendingFrameVersion = 0;
      if (refs.htmlInline) {
        refs.htmlInline.hidden = true;
        refs.htmlInline.replaceChildren();
      }
      if (refs.xlsxViewer) refs.xlsxViewer.hidden = true;
      if (refs.pdfViewer) refs.pdfViewer.hidden = true;
      if (refs.loading) refs.loading.hidden = true;
      if (refs.error) refs.error.hidden = true;
      if (refs.errorText) refs.errorText.textContent = "";
      current = null;
      status = "idle";
      fauxFullscreen = false;
      root.classList.remove("is-fullscreen", "is-faux-fullscreen");
      if (getFullscreenElement() === root) {
        try {
          const promise = document.exitFullscreen
            ? document.exitFullscreen()
            : document.webkitExitFullscreen
              ? document.webkitExitFullscreen()
              : null;
          if (promise && typeof promise.catch === "function") promise.catch(() => {});
        } catch {
          // ignore
        }
      }
      root.hidden = true;
    }

    function switchFormat(format) {
      if (!current || !["html", "pdf", "xlsx"].includes(format)) return;
      const url = format === "pdf"
        ? current.pdfUrl
        : format === "xlsx"
          ? current.xlsxUrl
          : current.htmlUrl;
      if (!url) return;
      if (current.format === format && (status === "ready" || status === "loading")) return;
      displayFormat(format);
    }

    function retry() {
      if (!current) return;
      const format =
        current.format || (current.htmlUrl ? "html" : current.pdfUrl ? "pdf" : null);
      if (!format) return;
      displayFormat(format);
    }

    function enterFauxFullscreen() {
      fauxFullscreen = true;
      syncFullscreenUI();
      schedulePdfRefit();
    }

    function exitFauxFullscreen() {
      if (!fauxFullscreen) return false;
      fauxFullscreen = false;
      syncFullscreenUI();
      schedulePdfRefit();
      return true;
    }

    async function toggleFullscreen() {
      const nativeActive = getFullscreenElement() === root;
      if (nativeActive) {
        try {
          if (document.exitFullscreen) await document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } catch {
          // ignore
        }
        return;
      }
      if (fauxFullscreen) {
        exitFauxFullscreen();
        return;
      }
      if (getFullscreenElement()) {
        try {
          if (document.exitFullscreen) await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
      const request = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!request) {
        enterFauxFullscreen();
        return;
      }
      try {
        await request.call(root);
        syncFullscreenUI();
        schedulePdfRefit();
      } catch {
        if (getFullscreenElement() !== root) enterFauxFullscreen();
      }
    }

    function handlePdfKey(event) {
      if (!current || current.format !== "pdf" || !pdfDoc) return false;
      const key = event.key;
      if (key === "ArrowLeft") {
        event.preventDefault();
        goToPage(pdfPage - 1);
        return true;
      }
      if (key === "ArrowRight") {
        event.preventDefault();
        goToPage(pdfPage + 1);
        return true;
      }
      if (key === "+" || key === "=") {
        event.preventDefault();
        zoomBy(0.25);
        return true;
      }
      if (key === "-" || key === "_") {
        event.preventDefault();
        zoomBy(-0.25);
        return true;
      }
      if (key === "0") {
        event.preventDefault();
        fitWidth();
        return true;
      }
      if (key === "r" || key === "R") {
        event.preventDefault();
        rotatePage();
        return true;
      }
      return false;
    }

    if (refs.formatButtons.length > 0) {
      for (const button of refs.formatButtons) {
        button.addEventListener("click", () => {
          if (current && button.dataset.docFormat === "html") current.userForcedHtml = true;
          switchFormat(button.dataset.docFormat);
        });
      }
    }
    if (refs.pdfPrev) refs.pdfPrev.addEventListener("click", () => goToPage(pdfPage - 1));
    if (refs.pdfNext) refs.pdfNext.addEventListener("click", () => goToPage(pdfPage + 1));
    if (refs.pdfPageInput) {
      refs.pdfPageInput.addEventListener("change", commitPageInput);
      refs.pdfPageInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commitPageInput();
          refs.pdfPageInput.blur();
        }
      });
    }
    if (refs.zoomOut) refs.zoomOut.addEventListener("click", () => zoomBy(-0.25));
    if (refs.zoomIn) refs.zoomIn.addEventListener("click", () => zoomBy(0.25));
    if (refs.fit) refs.fit.addEventListener("click", fitWidth);
    if (refs.rotate) refs.rotate.addEventListener("click", rotatePage);
    if (refs.fullscreen) refs.fullscreen.addEventListener("click", toggleFullscreen);
    if (refs.retry) refs.retry.addEventListener("click", retry);
    if (refs.download) {
      refs.download.addEventListener("click", async (event) => {
        if (!current) return;
        const url = current.format === "pdf"
          ? current.pdfUrl
          : current.format === "xlsx"
            ? current.xlsxUrl
            : current.htmlUrl;
        if (!url) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 60000);
        try {
          const resp = await fetch(url, { signal: controller.signal });
          if (!resp.ok) throw new Error(`Server responded with ${resp.status}.`);
          const blob = await resp.blob();
          const objectUrl = URL.createObjectURL(blob);
          const temp = document.createElement("a");
          temp.href = objectUrl;
          temp.download = fileNameFromUrl(url) || "document";
          document.body.append(temp);
          temp.click();
          temp.remove();
          setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
        } catch {
          window.open(url, "_blank", "noopener,noreferrer");
        } finally {
          clearTimeout(timer);
        }
      });
    }

    document.addEventListener("fullscreenchange", syncFullscreenUI);
    document.addEventListener("webkitfullscreenchange", syncFullscreenUI);
    window.addEventListener("resize", schedulePdfRefit);
    if (refs.pdfScroll && typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(schedulePdfRefit);
      observer.observe(refs.pdfScroll);
    }

    return {
      root,
      open,
      close,
      clear: close,
      switchFormat,
      retry,
      getFormat: () => (current ? current.format : null),
      handlePdfKey,
      toggleFullscreen,
      isFauxFullscreen: () => fauxFullscreen,
      exitFauxFullscreen,
      isFullscreen: isFullscreenActive,
    };
  }

  const mainDocViewer = createDocumentViewer(elements.documentViewer, {
    onFormatChange(format) {
      if (state.selectedType === "reading") {
        state.readingFormat = format;
        elements.playerCard.classList.toggle("is-reading-html", format === "html");
        updateReadingResourceStates(format);
        const entry = state.videos.find((item) => item.id === state.selectedId);
        const url = entry ? (format === "pdf" ? entry.pdfUrl : entry.htmlUrl) : null;
        if (url) elements.playerFileName.textContent = fileNameFromUrl(url);
      }
    },
  });
  const resourceDocViewer = createDocumentViewer(elements.resourceDocumentViewer);

  let lastFocusedBeforeModal = null;

  function setAppInert(inert) {
    for (const selector of [".topbar", ".app-layout"]) {
      const region = document.querySelector(selector);
      if (!region) continue;
      if (inert) {
        region.setAttribute("inert", "");
        region.setAttribute("aria-hidden", "true");
      } else {
        region.removeAttribute("inert");
        region.removeAttribute("aria-hidden");
      }
    }
  }

  function getModalFocusables() {
    if (!elements.resourceModal) return [];
    return [
      ...elements.resourceModal.querySelectorAll(
        "button:not([disabled]), a[href], input:not([disabled]), iframe, [tabindex]:not([tabindex='-1'])",
      ),
    ].filter((node) => !node.hidden && node.offsetParent !== null);
  }

  function openResourceModal(file) {
    if (!elements.resourceModal || elements.resourceModal.hidden === false) return;
    const format = file.format || getPreviewFormat(file.name || file.url);
    if (!format) return;
    lastFocusedBeforeModal =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (state.hasVideoSelected && !elements.videoPlayer.paused) elements.videoPlayer.pause();
    elements.resourceModal.hidden = false;
    document.body.classList.add("modal-open");
    if (elements.resourceModalTitle) elements.resourceModalTitle.textContent = file.name;
    resourceDocViewer.open({
      title: file.name,
      htmlUrl: format === "html" ? file.url : null,
      pdfUrl: format === "pdf" ? file.url : null,
      xlsxUrl: format === "xlsx" ? file.url : null,
      format,
      downloadName: file.name,
    });
    const closeButton = elements.resourceModal.querySelector("[data-doc-close]");
    if (closeButton) closeButton.focus();
    setAppInert(true);
  }

  function closeResourceModal() {
    if (!elements.resourceModal || elements.resourceModal.hidden) return;
    resourceDocViewer.close();
    elements.resourceModal.hidden = true;
    document.body.classList.remove("modal-open");
    setAppInert(false);
    if (
      lastFocusedBeforeModal &&
      lastFocusedBeforeModal.isConnected &&
      typeof lastFocusedBeforeModal.focus === "function"
    ) {
      lastFocusedBeforeModal.focus();
    }
    lastFocusedBeforeModal = null;
  }

  // ---------- Selecting lessons ----------
  async function selectLesson(entry) {
    state.selectedId = entry.id;
    state.selectionVersion += 1;
    const version = state.selectionVersion;

    state.captionCues = [];
    state.lastCaptionText = "";
    state.videoReady = false;
    clearControlsTimer();
    closeSpeedMenu();
    elements.playerCard.classList.remove("is-controls-hidden", "is-playing");
    elements.playerCaptions.replaceChildren();
    elements.playerCaptions.hidden = true;
    elements.centerPlayButton.hidden = true;
    elements.playerLoading.hidden = true;
    mainDocViewer.close();
    if (elements.docAudioPlayer) {
      elements.docAudioPlayer.pause();
      elements.docAudioPlayer.removeAttribute("src");
      elements.docAudioPlayer.load();
    }
    if (elements.docAudioBar) elements.docAudioBar.hidden = true;
    elements.playerCard.classList.remove("is-reading", "is-reading-html");

    // Clear previous caption tracks
    elements.videoPlayer.querySelectorAll("track").forEach((track) => {
      URL.revokeObjectURL(track.src);
      track.remove();
    });
    state.transcriptFiles = [];
    renderTranscriptOptions();
    renderResources([]);

    elements.videoPlayer.pause();

    const module = state.modules.find((m) => m.id === entry.moduleId);
    const moduleTitle = module ? module.name : "Course content";

    if (entry.type === "video") {
      state.hasVideoSelected = true;
      state.selectedType = "video";
      elements.playerCard.classList.add("has-video");
      setPlayerInteractive(true);
      elements.seekBar.disabled = true;
      elements.captionsButton.disabled = true;
      state.captionsEnabled = true;
      updateCaptionsButton();

      elements.videoPlayer.hidden = false;
      elements.playerPlaceholder.hidden = true;
      elements.lessonType.textContent = "COURSE VIDEO";
      elements.lessonTitle.textContent = entry.title;
      if (elements.playerOverlayKicker) elements.playerOverlayKicker.textContent = moduleTitle;
      if (elements.playerOverlayTitle) elements.playerOverlayTitle.textContent = entry.title;
      elements.breadcrumbModule.textContent = moduleTitle;
      elements.lessonMeta.textContent = `${moduleTitle} · ${entry.file.name}`;
      elements.selectedModuleMeta.textContent = `${moduleTitle} · ${entry.file.name}`;
      elements.playerCaptionLabel.textContent = "Course video";
      elements.playerFileName.textContent = entry.file.name;
      elements.currentTime.textContent = "0:00";
      elements.durationTime.textContent = "0:00";
      elements.seekBar.value = "0";
      elements.seekBar.style.setProperty("--seek", "0%");
      elements.seekBar.style.setProperty("--buffered", "0%");

      elements.videoPlayer.defaultPlaybackRate = state.playbackRate;
      elements.videoPlayer.playbackRate = state.playbackRate;
      elements.videoPlayer.src = entry.videoUrl;
      elements.videoPlayer.load();
      updateSpeedUI();
      updateVolumeUI();
      syncPlayerUI();
      elements.playerLoading.hidden = false;
      elements.transcriptText.textContent = "Loading transcript…";
      renderOutline();
      updateNavigation();

      try {
        await loadSidecars(entry, version);
      } catch (error) {
        if (version === state.selectionVersion) {
          elements.transcriptText.textContent = `Could not load lesson files: ${error.message}`;
        }
      }
    } else {
      state.hasVideoSelected = false;
      state.selectedType = "reading";
      elements.videoPlayer.pause();
      elements.videoPlayer.removeAttribute("src");
      elements.videoPlayer.load();
      elements.playerCard.classList.remove(
        "has-video",
        "is-playing",
        "is-muted",
        "is-controls-hidden",
      );
      elements.playerCard.classList.add("is-reading");
      setPlayerInteractive(false);
      elements.videoPlayer.hidden = true;
      elements.playerPlaceholder.hidden = true;

      if (!entry.pdfUrl && entry.htmlUrl) state.readingFormat = "html";
      else if (!entry.htmlUrl && entry.pdfUrl) state.readingFormat = "pdf";
      else if (state.readingFormat !== "pdf") state.readingFormat = "html";

      elements.lessonType.textContent = "READING";
      elements.lessonTitle.textContent = entry.title;
      if (elements.playerOverlayKicker) elements.playerOverlayKicker.textContent = "";
      if (elements.playerOverlayTitle) elements.playerOverlayTitle.textContent = "";
      elements.breadcrumbModule.textContent = moduleTitle;
      elements.lessonMeta.textContent = `${moduleTitle} · Reading material`;
      elements.selectedModuleMeta.textContent = `${moduleTitle} · ${entry.file.name}`;
      elements.playerCaptionLabel.textContent = "Reading lesson";
      elements.playerFileName.textContent = "Reading material";
      elements.transcriptSelect.innerHTML = "<option>Not applicable</option>";
      elements.transcriptSelect.disabled = true;
      elements.transcriptText.textContent =
        "This lesson is a reading. Select a video lesson to view transcripts.";

      const readingFiles = [];
      if (entry.htmlUrl) {
        readingFiles.push({
          name: fileNameFromUrl(entry.htmlUrl),
          url: entry.htmlUrl,
          format: "html",
          isPrimaryReadingFormat: true,
        });
      }
      if (entry.pdfUrl) {
        readingFiles.push({
          name: fileNameFromUrl(entry.pdfUrl),
          url: entry.pdfUrl,
          format: "pdf",
          isPrimaryReadingFormat: true,
        });
      }
      const seenUrls = new Set(readingFiles.map((f) => f.url));
      for (const res of entry.resources || []) {
        if (!seenUrls.has(res.url)) {
          seenUrls.add(res.url);
          readingFiles.push({
            name: res.name,
            url: res.url,
            format: getPreviewFormat(res.name || res.url),
            isPrimaryReadingFormat: false,
          });
        }
      }
      const activeReadingFile =
        readingFiles.find((file) => file.format === state.readingFormat) || readingFiles[0];
      if (activeReadingFile) elements.playerFileName.textContent = activeReadingFile.name;
      renderResources(readingFiles, {
        mode: "reading",
        activeFormat: state.readingFormat,
        primaryAudioUrl: entry.audioUrl || null,
      });
      renderOutline();
      updateNavigation();
      if (elements.docAudioBar && elements.docAudioPlayer) {
        if (entry.audioUrl) {
          elements.docAudioPlayer.src = entry.audioUrl;
          elements.docAudioPlayer.load();
          if (elements.docAudioDownload) {
            elements.docAudioDownload.href = entry.audioUrl;
            elements.docAudioDownload.download = entry.audioName || "narration.mp3";
          }
          elements.docAudioBar.hidden = false;
        } else {
          elements.docAudioBar.hidden = true;
        }
      }
      elements.playerCard.classList.toggle("is-reading-html", state.readingFormat === "html");
      mainDocViewer.open({
        title: entry.title,
        htmlUrl: entry.htmlUrl,
        pdfUrl: entry.pdfUrl,
        hasAudioNarration: Boolean(entry.audioUrl),
        resources: entry.resources || [],
        format: state.readingFormat,
        downloadName: entry.file.name,
      });
    }

    if (mobileQuery.matches) closeOutline();
  }

  function moveSelection(offset) {
    const ordered = state.navLessons.length > 0 ? state.navLessons : state.videos;
    const index = ordered.findIndex((entry) => entry.id === state.selectedId);
    const next = ordered[index + offset];
    if (next) selectLesson(next);
  }

  // ---------- Playback controls ----------
  function togglePlay() {
    if (!state.hasVideoSelected) return;
    const video = elements.videoPlayer;
    if (video.paused || video.ended) {
      if (video.ended && Number.isFinite(video.duration)) video.currentTime = 0;
      const promise = video.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(() => {});
      }
    } else {
      video.pause();
    }
    showControls();
  }

  function seekBy(seconds) {
    if (!state.hasVideoSelected) return;
    const video = elements.videoPlayer;
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    video.currentTime = Math.min(duration, Math.max(0, video.currentTime + seconds));
    updateTimeUI();
    showPlayerFeedback(seconds > 0 ? `+${seconds}s` : `${seconds}s`);
    showControls();
  }

  function adjustVolume(delta) {
    if (!state.hasVideoSelected) return;
    const video = elements.videoPlayer;
    const current = video.muted ? 0 : video.volume;
    const next = Math.min(1, Math.max(0, current + delta));
    video.volume = next;
    video.muted = next === 0;
    updateVolumeUI();
    showPlayerFeedback(`Volume ${Math.round(next * 100)}%`);
  }

  function toggleMute() {
    if (!state.hasVideoSelected) return;
    const video = elements.videoPlayer;
    if (video.muted || video.volume === 0) {
      video.muted = false;
      if (video.volume === 0) video.volume = 0.6;
      showPlayerFeedback("Unmuted");
    } else {
      video.muted = true;
      showPlayerFeedback("Muted");
    }
    updateVolumeUI();
  }

  async function togglePip() {
    if (!state.hasVideoSelected || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await elements.videoPlayer.requestPictureInPicture();
      }
    } catch {
      // ignore PiP failures
    }
  }

  async function toggleFullscreen() {
    if (!state.hasVideoSelected) return;
    const stage = elements.playerStage;
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        return;
      }
      if (stage.requestFullscreen) {
        await stage.requestFullscreen();
      } else if (elements.videoPlayer.webkitEnterFullscreen) {
        elements.videoPlayer.webkitEnterFullscreen();
      }
    } catch {
      // ignore fullscreen failures (browser policy / unsupported)
    }
  }

  // ---------- Auto-hide controls (desktop only) ----------
  const hoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  let controlsTimer = null;

  function clearControlsTimer() {
    if (controlsTimer) {
      clearTimeout(controlsTimer);
      controlsTimer = null;
    }
  }

  function showControls(scheduleHide = true) {
    elements.playerCard.classList.remove("is-controls-hidden");
    clearControlsTimer();
    if (!scheduleHide || !hoverQuery.matches || !state.hasVideoSelected) return;
    const video = elements.videoPlayer;
    if (video.paused || video.ended || !elements.speedMenu.hidden) return;
    controlsTimer = setTimeout(() => {
      if (
        hoverQuery.matches &&
        !video.paused &&
        !video.ended &&
        elements.speedMenu.hidden &&
        !elements.playerCard.matches(":focus-within")
      ) {
        elements.playerCard.classList.add("is-controls-hidden");
      }
    }, 2800);
  }

  // ---------- Mobile course outline drawer ----------
  const mobileQuery = window.matchMedia("(max-width: 1024px)");

  function openOutline() {
    document.body.classList.add("outline-open");
    elements.outlineToggle.setAttribute("aria-expanded", "true");
    elements.outlineToggle.setAttribute("aria-label", "Close course content");
    elements.outlineBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeOutline() {
    document.body.classList.remove("outline-open");
    elements.outlineToggle.setAttribute("aria-expanded", "false");
    elements.outlineToggle.setAttribute("aria-label", "Open course content");
    elements.outlineBackdrop.setAttribute("aria-hidden", "true");
  }

  function toggleOutline() {
    if (document.body.classList.contains("outline-open")) closeOutline();
    else openOutline();
  }

  // ---------- Initialization ----------
  async function init() {
    try {
      const resp = await fetch(MANIFEST_URL);
      if (!resp.ok) throw new Error(`Failed to load course manifest: ${resp.status}`);
      const manifest = await resp.json();
      const course = parseManifest(manifest);
      state.modules = course.modules;
      state.videos = course.videos;

      const saved = localStorage.getItem("course-completed");
      if (saved) {
        try {
          state.completed = new Set(JSON.parse(saved));
        } catch {
          // ignore invalid stored progress
        }
      }

      updateProgress();
      updateNavigation();
      renderOutline();
      setTab("overview");

      const firstVideo = state.videos.find((entry) => entry.type === "video");
      if (firstVideo) await selectLesson(firstVideo);
    } catch (error) {
      console.error(error);
      elements.outlineEmpty.hidden = false;
      elements.outlineEmpty.innerHTML = `
        <strong>Failed to load course</strong>
        <span>${error.message}</span>
        <button class="button button-primary" onclick="location.reload()">Retry</button>
      `;
    }
  }

  // Persist completed on change
  const origUpdateProgress = updateProgress;
  updateProgress = function () {
    origUpdateProgress();
    try {
      localStorage.setItem("course-completed", JSON.stringify([...state.completed]));
    } catch {
      // ignore storage failures (private mode / quota)
    }
  };

  // ---------- Video element events ----------
  elements.videoPlayer.addEventListener("loadedmetadata", () => {
    if (!state.hasVideoSelected) return;
    state.videoReady = true;
    elements.playerLoading.hidden = true;
    const duration = elements.videoPlayer.duration;
    elements.seekBar.disabled = !(Number.isFinite(duration) && duration > 0);
    updateTimeUI();
    syncPlayerUI();
  });

  elements.videoPlayer.addEventListener("durationchange", () => {
    if (!state.hasVideoSelected) return;
    const duration = elements.videoPlayer.duration;
    elements.seekBar.disabled = !(Number.isFinite(duration) && duration > 0);
    updateTimeUI();
  });

  elements.videoPlayer.addEventListener("timeupdate", () => {
    if (!state.hasVideoSelected) return;
    updateTimeUI();
    const duration = elements.videoPlayer.duration;
    if (
      state.selectedId &&
      Number.isFinite(duration) &&
      duration > 0 &&
      elements.videoPlayer.currentTime / duration >= 0.9 &&
      !state.completed.has(state.selectedId)
    ) {
      state.completed.add(state.selectedId);
      updateProgress();
      renderOutline();
    }
  });

  elements.videoPlayer.addEventListener("progress", () => {
    if (state.hasVideoSelected) updateTimeUI();
  });

  elements.videoPlayer.addEventListener("seeked", () => {
    if (state.hasVideoSelected) updateTimeUI();
  });

  elements.videoPlayer.addEventListener("play", () => {
    if (!state.hasVideoSelected) return;
    syncPlayerUI();
    showControls();
    updateCaptions();
  });

  elements.videoPlayer.addEventListener("playing", () => {
    elements.playerLoading.hidden = true;
    syncPlayerUI();
  });

  elements.videoPlayer.addEventListener("pause", () => {
    elements.playerLoading.hidden = true;
    syncPlayerUI();
    showControls(false);
  });

  elements.videoPlayer.addEventListener("ended", () => {
    if (state.selectedId && !state.completed.has(state.selectedId)) {
      state.completed.add(state.selectedId);
      updateProgress();
      renderOutline();
    }
    syncPlayerUI();
    showControls(false);
  });

  elements.videoPlayer.addEventListener("waiting", () => {
    if (state.hasVideoSelected && !elements.videoPlayer.paused) {
      elements.playerLoading.hidden = false;
    }
  });

  elements.videoPlayer.addEventListener("canplay", () => {
    if (!state.hasVideoSelected) return;
    state.videoReady = true;
    elements.playerLoading.hidden = true;
    syncPlayerUI();
  });

  elements.videoPlayer.addEventListener("volumechange", updateVolumeUI);

  elements.videoPlayer.addEventListener("error", () => {
    if (!state.hasVideoSelected) return;
    elements.playerLoading.hidden = true;
    state.videoReady = false;
    syncPlayerUI();
    elements.playerFileName.textContent = "Could not load this video";
  });

  // ---------- Custom player controls ----------
  elements.videoPlayer.addEventListener("click", togglePlay);
  elements.centerPlayButton.addEventListener("click", togglePlay);
  elements.playPauseButton.addEventListener("click", () => {
    togglePlay();
    showControls();
  });
  elements.skipBackButton.addEventListener("click", () => seekBy(-SKIP_SECONDS));
  elements.skipForwardButton.addEventListener("click", () => seekBy(SKIP_SECONDS));
  elements.muteButton.addEventListener("click", () => {
    toggleMute();
    showControls();
  });
  elements.volumeSlider.addEventListener("input", () => {
    const value = Number(elements.volumeSlider.value);
    elements.videoPlayer.volume = value;
    elements.videoPlayer.muted = value === 0;
    updateVolumeUI();
    showControls();
  });
  elements.seekBar.addEventListener("input", () => {
    const duration = elements.videoPlayer.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const percent = Number(elements.seekBar.value) / 1000;
    elements.videoPlayer.currentTime = percent * duration;
    updateTimeUI();
    showControls();
  });
  if (elements.playerProgress && elements.seekTooltip) {
    const updateSeekTooltip = (clientX) => {
      const duration = elements.videoPlayer.duration;
      if (!state.hasVideoSelected || !Number.isFinite(duration) || duration <= 0) {
        elements.seekTooltip.hidden = true;
        return;
      }
      const rect = elements.seekBar.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const clampedPx = Math.min(rect.width - 22, Math.max(22, ratio * rect.width));
      elements.seekTooltip.textContent = formatTime(ratio * duration);
      elements.seekTooltip.style.left = `${clampedPx}px`;
      elements.seekTooltip.hidden = false;
    };
    elements.playerProgress.addEventListener("pointermove", (event) => {
      updateSeekTooltip(event.clientX);
    });
    elements.playerProgress.addEventListener("pointerleave", () => {
      elements.seekTooltip.hidden = true;
    });
  }
  elements.captionsButton.addEventListener("click", () => {
    toggleCaptions();
    showControls();
  });
  elements.speedButton.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleSpeedMenu();
  });
  for (const button of elements.speedMenu.querySelectorAll("[data-speed]")) {
    button.addEventListener("click", () => setPlaybackRate(Number(button.dataset.speed)));
  }
  if (elements.pipButton) {
    elements.pipButton.addEventListener("click", togglePip);
  }
  elements.fullscreenButton.addEventListener("click", toggleFullscreen);

  document.addEventListener("click", (event) => {
    if (
      !elements.speedMenu.hidden &&
      event.target instanceof Element &&
      !event.target.closest(".speed-control")
    ) {
      closeSpeedMenu();
    }
  });
  document.addEventListener("fullscreenchange", syncFullscreenUI);
  document.addEventListener("webkitfullscreenchange", syncFullscreenUI);

  elements.playerStage.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") showControls();
  });
  elements.playerStage.addEventListener("pointerleave", (event) => {
    if (
      event.pointerType === "mouse" &&
      hoverQuery.matches &&
      !elements.videoPlayer.paused &&
      elements.speedMenu.hidden
    ) {
      elements.playerCard.classList.add("is-controls-hidden");
    }
  });
  elements.playerCard.addEventListener("mouseenter", () => showControls());
  elements.playerCard.addEventListener("focusin", () => showControls(false));
  elements.playerCard.addEventListener("focusout", (event) => {
    if (!elements.playerCard.contains(event.relatedTarget)) showControls();
  });

  // ---------- Navigation, outline, tabs ----------
  elements.outlineToggle.addEventListener("click", toggleOutline);
  elements.outlineClose.addEventListener("click", closeOutline);
  elements.outlineBackdrop.addEventListener("click", closeOutline);
  if (elements.resourceModalBackdrop) {
    elements.resourceModalBackdrop.addEventListener("click", closeResourceModal);
  }
  if (elements.resourceModal) {
    const resourceCloseButton = elements.resourceModal.querySelector("[data-doc-close]");
    if (resourceCloseButton) {
      resourceCloseButton.addEventListener("click", closeResourceModal);
    }
  }
  if (typeof mobileQuery.addEventListener === "function") {
    mobileQuery.addEventListener("change", (event) => {
      if (!event.matches) closeOutline();
    });
  }

  elements.searchInput.addEventListener("input", renderOutline);
  elements.searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      elements.searchInput.value = "";
      renderOutline();
      elements.searchInput.blur();
    }
  });

  elements.previousButton.addEventListener("click", () => moveSelection(-1));
  elements.nextButton.addEventListener("click", () => moveSelection(1));
  elements.playerPrevButton.addEventListener("click", () => moveSelection(-1));
  elements.playerNextButton.addEventListener("click", () => moveSelection(1));

  elements.transcriptSelect.addEventListener("change", (event) => {
    showTranscript(event.currentTarget.value);
  });

  for (const [index, tab] of elements.tabs.entries()) {
    tab.addEventListener("click", () => setTab(tab.dataset.tab));
    tab.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      let targetIndex = index;
      if (event.key === "ArrowRight") targetIndex = (index + 1) % elements.tabs.length;
      if (event.key === "ArrowLeft") targetIndex = (index - 1 + elements.tabs.length) % elements.tabs.length;
      if (event.key === "Home") targetIndex = 0;
      if (event.key === "End") targetIndex = elements.tabs.length - 1;
      elements.tabs[targetIndex].focus();
      setTab(elements.tabs[targetIndex].dataset.tab);
    });
  }

  // ---------- Keyboard shortcuts ----------
  document.addEventListener("keydown", (event) => {
    const target = event.target instanceof Element ? event.target : document.activeElement;
    const tag = target?.tagName || "";
    const isTyping =
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      Boolean(target?.isContentEditable);
    const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
    const key = event.key;
    const modalOpen = Boolean(elements.resourceModal && !elements.resourceModal.hidden);

    if (modalOpen) {
      if (key === "Escape") {
        event.preventDefault();
        if (resourceDocViewer.exitFauxFullscreen()) return;
        if (resourceDocViewer.isFullscreen()) {
          resourceDocViewer.toggleFullscreen();
          return;
        }
        closeResourceModal();
        return;
      }
      if (key === "Tab") {
        const focusables = getModalFocusables();
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        const inside = elements.resourceModal.contains(active);
        if (event.shiftKey) {
          if (!inside || active === first) {
            event.preventDefault();
            last.focus();
          }
        } else if (!inside || active === last) {
          event.preventDefault();
          first.focus();
        }
        return;
      }
      if (isTyping || hasModifier) return;
      if (key === "f" || key === "F") {
        event.preventDefault();
        resourceDocViewer.toggleFullscreen();
        return;
      }
      if (resourceDocViewer.handlePdfKey(event)) return;
      return;
    }

    if (key === "/" && !isTyping && !hasModifier) {
      event.preventDefault();
      if (mobileQuery.matches) openOutline();
      requestAnimationFrame(() => elements.searchInput.focus());
      return;
    }

    if (key === "Escape") {
      if (mainDocViewer.exitFauxFullscreen()) {
        event.preventDefault();
        return;
      }
      if (!elements.speedMenu.hidden) {
        event.preventDefault();
        closeSpeedMenu();
        elements.speedButton.focus();
        return;
      }
      if (document.body.classList.contains("outline-open")) {
        event.preventDefault();
        closeOutline();
        elements.outlineToggle.focus();
        return;
      }
    }

    if (isTyping || hasModifier) return;

    if (key === "n" || key === "N") {
      if (!elements.nextButton.disabled) {
        event.preventDefault();
        moveSelection(1);
      }
      return;
    }
    if (key === "p" || key === "P") {
      if (!elements.previousButton.disabled) {
        event.preventDefault();
        moveSelection(-1);
      }
      return;
    }

    if (state.selectedType === "reading") {
      if (key === "f" || key === "F") {
        event.preventDefault();
        mainDocViewer.toggleFullscreen();
        return;
      }
      if (mainDocViewer.handlePdfKey(event)) return;
      return;
    }

    if (!state.hasVideoSelected) return;
    const onInteractive =
      target instanceof Element &&
      Boolean(target.closest("button, a, input, select, textarea, summary, [role='button']"));

    if ((key === " " || key === "k" || key === "K") && !(key === " " && onInteractive)) {
      event.preventDefault();
      togglePlay();
      showControls();
      return;
    }
    if (key === "ArrowLeft" || key === "j" || key === "J") {
      event.preventDefault();
      seekBy(key === "ArrowLeft" ? -5 : -SKIP_SECONDS);
      showControls();
      return;
    }
    if (key === "ArrowRight" || key === "l" || key === "L") {
      event.preventDefault();
      seekBy(key === "ArrowRight" ? 5 : SKIP_SECONDS);
      showControls();
      return;
    }
    if (key === "ArrowUp") {
      event.preventDefault();
      adjustVolume(0.05);
      showControls();
      return;
    }
    if (key === "ArrowDown") {
      event.preventDefault();
      adjustVolume(-0.05);
      showControls();
      return;
    }
    if (key === "m" || key === "M") {
      event.preventDefault();
      toggleMute();
      showControls();
      return;
    }
    if (key === "f" || key === "F") {
      event.preventDefault();
      toggleFullscreen();
      return;
    }
    if (key === "c" || key === "C") {
      event.preventDefault();
      toggleCaptions();
      showControls();
    }
  });

  // ---------- Initial UI state & boot ----------
  updateSpeedUI();
  updateVolumeUI();
  updateCaptionsButton();
  setPlayerInteractive(false);
  setTab("overview");
  init();
})();
