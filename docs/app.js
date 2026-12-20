// Course Player — auto-loads course structure from GitHub Pages
// Everything (videos, captions, transcripts, lesson files) is fetched from the repo

(() => {
  "use strict";

  // ---------- Configuration ----------
  const RAW_BASE = "https://raw.githubusercontent.com/ShivamKR12/Entrepreneurship-Opportunity-and-Business-Creation/master";
  const COURSE_DIR = "chandigarh-university-9dfcd56b-e40f-4b4f-9973-37dedcee2053";
  const MANIFEST_URL = "./course-manifest.json";
  const SKIP_SECONDS = 10;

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
    playerPrevButton: document.querySelector("#playerPrevButton"),
    playerNextButton: document.querySelector("#playerNextButton"),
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
    const ordered = state.videos.filter((entry) => entry.type === "video");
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

  function toggleCaptions() {
    if (!state.hasVideoSelected || elements.captionsButton.disabled) return;
    state.captionsEnabled = !state.captionsEnabled;
    applyCaptionMode();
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
    elements.captionsButton.disabled = !enabled;
    if (!enabled) {
      elements.seekBar.disabled = true;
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

  function renderResources(files) {
    elements.resourceList.replaceChildren();
    if (files.length === 0) {
      const empty = document.createElement("li");
      empty.className = "resource-empty";
      empty.textContent = "No additional lesson files were found for this lesson.";
      elements.resourceList.append(empty);
      return;
    }

    for (const file of files) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = file.url;
      link.target = "_blank";
      link.rel = "noopener";
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 20 20");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = '<path d="M13.5 3.5H5v13h10V9.5L13.5 3.5Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"></path><path d="M7.5 10.5h6m0 0l-3-3m3 3l-3 3" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"></path>';
      const label = document.createElement("span");
      label.textContent = file.name;
      link.append(icon, label);
      item.append(link);
      elements.resourceList.append(item);
    }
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
      elements.videoPlayer.pause();
      elements.videoPlayer.removeAttribute("src");
      elements.videoPlayer.load();
      elements.playerCard.classList.remove("has-video", "is-playing", "is-muted");
      setPlayerInteractive(false);
      elements.videoPlayer.hidden = true;
      elements.playerPlaceholder.hidden = false;
      elements.placeholderTitle.textContent = "Reading lesson";
      elements.placeholderText.textContent = "Open this lesson's reading file from the Lesson files tab below.";

      elements.lessonType.textContent = "READING";
      elements.lessonTitle.textContent = entry.title;
      elements.breadcrumbModule.textContent = moduleTitle;
      elements.lessonMeta.textContent = `${moduleTitle} · Reading material`;
      elements.selectedModuleMeta.textContent = `${moduleTitle} · ${entry.file.name}`;
      elements.playerCaptionLabel.textContent = "Reading lesson";
      elements.playerFileName.textContent = "Reading material";
      elements.transcriptSelect.innerHTML = "<option>Not applicable</option>";
      elements.transcriptSelect.disabled = true;
      elements.transcriptText.textContent = "This lesson is a reading. Select a video lesson to view transcripts.";
      const readingFiles = [];
      if (entry.htmlUrl) readingFiles.push({ name: entry.htmlUrl.split("/").pop(), url: entry.htmlUrl });
      if (entry.pdfUrl) readingFiles.push({ name: entry.pdfUrl.split("/").pop(), url: entry.pdfUrl });
      renderResources(readingFiles);
      renderOutline();
      updateNavigation();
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
  }

  function toggleMute() {
    if (!state.hasVideoSelected) return;
    const video = elements.videoPlayer;
    if (video.muted || video.volume === 0) {
      video.muted = false;
      if (video.volume === 0) video.volume = 0.6;
    } else {
      video.muted = true;
    }
    updateVolumeUI();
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

    if (key === "/" && !isTyping && !hasModifier) {
      event.preventDefault();
      if (mobileQuery.matches) openOutline();
      requestAnimationFrame(() => elements.searchInput.focus());
      return;
    }

    if (key === "Escape") {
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
