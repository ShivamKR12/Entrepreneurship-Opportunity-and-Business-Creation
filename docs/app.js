// Course Player — auto-loads from GitHub Pages syllabus
// No folder picker, no File System Access API — everything fetched from the repo

(() => {
  "use strict";

  // ---------- Configuration ----------
  // Use raw.githubusercontent.com for LFS files (videos, captions) - Pages doesn't serve LFS
  const RAW_BASE = "https://raw.githubusercontent.com/ShivamKR12/Entrepreneurship-Opportunity-and-Business-Creation/master";
  const COURSE_DIR = "chandigarh-university-9dfcd56b-e40f-4b4f-9973-37dedcee2053";
  const SYLLABUS_URL = `${RAW_BASE}/${COURSE_DIR}-syllabus-parsed.json`;

  // ---------- State ----------
  const state = {
    modules: [],
    videos: [],
    completed: new Set(),
    selectedId: null,
    navVideos: [],
    navIndex: -1,
    transcriptFiles: [],
    selectionVersion: 0,
  };

  // ---------- DOM element references ----------
  const elements = {
    moduleList: document.querySelector("#moduleList"),
    outlineEmpty: document.querySelector("#outlineEmpty"),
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
    videoPlayer: document.querySelector("#videoPlayer"),
    playerPlaceholder: document.querySelector("#playerPlaceholder"),
    playerFileName: document.querySelector("#playerFileName"),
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
  function getStem(fileName) {
    return fileName.replace(/\.[^.]+$/, "");
  }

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

  // Build URL for a file - LFS files (videos) from media.githubusercontent.com, others from raw
  function buildUrl(relativePath) {
    if (relativePath.endsWith(".mp4")) {
      return `https://media.githubusercontent.com/media/ShivamKR12/Entrepreneurship-Opportunity-and-Business-Creation/master/${COURSE_DIR}/${relativePath}`;
    }
    return `${RAW_BASE}/${COURSE_DIR}/${relativePath}`;
  }

  // Parse syllabus JSON into internal module/lesson structure
  function parseSyllabus(syllabus) {
    const modules = [];
    const videos = [];

    let moduleIndex = 0;
    for (const [modSlug, arr] of syllabus) {
      moduleIndex++;
      const moduleId = `module-${moduleIndex}`;
      const moduleName = modSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

      const lessons = arr[0]?.[1] || [];
      const moduleVideos = [];

      let lessonIndex = 0;
      for (const [lessonSlug, assets] of lessons) {
        lessonIndex++;
        const lessonId = `${moduleId}-lesson-${lessonIndex}`;
        const assetKeys = Object.keys(assets);
        const isVideo = assetKeys.includes("mp4");
        const isReading = assetKeys.includes("instructions.html") || assetKeys.some((k) => k.endsWith("_instructions.html"));

        if (isVideo) {
          // Build the lesson folder path
          const paddedModule = String(moduleIndex).padStart(2, "0");
          const paddedLesson = String(lessonIndex).padStart(2, "0");
          const lessonDir = `${paddedModule}_${modSlug}/${paddedLesson}_${lessonSlug}`;

          // Find the actual MP4 filename (there's exactly one per video lesson)
          // We'll construct the URL directly - the file follows pattern: NN_lesson-name.mp4
          const videoFile = `${paddedLesson}_${lessonSlug}.mp4`;
          const videoUrl = buildUrl(`${lessonDir}/${videoFile}`);

          // Sidecar files - we know the pattern: same stem + language codes
          const captions = [];
          const transcripts = [];
          const resources = [];

          // Language codes found in the repo
          const langCodes = ["en", "fa-AF", "kk", "ps", "uz"];
          for (const lang of langCodes) {
            captions.push({ name: `${paddedLesson}_${lessonSlug}.${lang}.srt`, url: buildUrl(`${lessonDir}/${paddedLesson}_${lessonSlug}.${lang}.srt`) });
            transcripts.push({ name: `${paddedLesson}_${lessonSlug}.${lang}.txt`, url: buildUrl(`${lessonDir}/${paddedLesson}_${lessonSlug}.${lang}.txt`) });
          }

          // Check for extra resources (PDFs)
          // We'll try common patterns
          const extraPdf = `${paddedLesson}_${lessonSlug}.pdf`;
          resources.push({ name: extraPdf, url: buildUrl(`${lessonDir}/${extraPdf}`) });

          const entry = {
            id: lessonId,
            moduleId,
            title: lessonSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
            type: "video",
            videoUrl,
            captions,
            transcripts,
            resources,
            file: { name: videoFile }, // for display
          };
          moduleVideos.push(entry);
          videos.push(entry);
        } else if (isReading) {
          const paddedModule = String(moduleIndex).padStart(2, "0");
          const paddedLesson = String(lessonIndex).padStart(2, "0");
          const lessonDir = `${paddedModule}_${modSlug}/${paddedLesson}_${lessonSlug}`;

          const htmlFile = `${paddedLesson}_${lessonSlug}_instructions.html`;
          const htmlUrl = buildUrl(`${lessonDir}/${htmlFile}`);

          const pdfFile = `${paddedLesson}_${lessonSlug}.pdf`;
          const pdfUrl = buildUrl(`${lessonDir}/${pdfFile}`);

          const entry = {
            id: lessonId,
            moduleId,
            title: lessonSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
            type: "reading",
            htmlUrl,
            pdfUrl,
            file: { name: htmlFile },
          };
          moduleVideos.push(entry);
          videos.push(entry);
        }
      }

      modules.push({
        id: moduleId,
        name: moduleName,
        lessons: moduleVideos,
      });
    }

    return { modules, videos };
  }

  // ---------- Rendering ----------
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
    const videoOnly = state.videos.filter((v) => v.type === "video");
    const index = videoOnly.findIndex((entry) => entry.id === state.selectedId);
    elements.previousButton.disabled = index <= 0;
    elements.nextButton.disabled = index < 0 || index >= videoOnly.length - 1;
    state.navVideos = videoOnly;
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

  async function loadSidecars(entry, version) {
    // Load captions as VTT tracks
    const captionTracks = [];
    for (const caption of entry.captions) {
      try {
        const resp = await fetch(caption.url);
        if (!resp.ok) continue;
        const contents = caption.name.toLowerCase().endsWith(".srt")
          ? makeVtt(await resp.text())
          : await resp.text();
        const blob = new Blob([contents], { type: "text/vtt" });
        const url = URL.createObjectURL(blob);
        captionTracks.push({ url, label: getLanguageLabel(caption.name.match(/\.([a-z]{2}(?:-[A-Za-z]{2})?)\.srt$/i)?.[1] || "en"), srclang: caption.name.match(/\.([a-z]{2}(?:-[A-Za-z]{2})?)\.srt$/i)?.[1] || "en" });
      } catch {
        // ignore failed captions
      }
    }

    // Load transcripts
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

    if (version !== state.selectionVersion) return;

    // Add caption tracks to video player
    for (const [index, track] of captionTracks.entries()) {
      const trackEl = document.createElement("track");
      trackEl.kind = "subtitles";
      trackEl.label = track.label;
      trackEl.srclang = track.srclang;
      trackEl.default = index === 0;
      trackEl.src = track.url;
      elements.videoPlayer.append(trackEl);
    }

    state.transcriptFiles = transcripts;
    renderTranscriptOptions();

    // Load resources (try to fetch to verify they exist)
    const resources = [];
    for (const res of entry.resources) {
      try {
        const resp = await fetch(res.url, { method: "HEAD" });
        if (resp.ok) {
          resources.push(res);
        }
      } catch {
        // ignore
      }
    }
    renderResources(resources);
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

  async function selectLesson(entry) {
    state.selectedId = entry.id;
    state.selectionVersion += 1;
    const version = state.selectionVersion;

    // Clear previous caption tracks
    elements.videoPlayer.querySelectorAll("track").forEach((t) => {
      URL.revokeObjectURL(t.src);
      t.remove();
    });
    state.transcriptFiles = [];
    renderTranscriptOptions();
    renderResources([]);

    const module = state.modules.find((m) => m.id === entry.moduleId);
    const moduleTitle = module ? module.name : "Course content";

    if (entry.type === "video") {
      elements.videoPlayer.hidden = false;
      elements.playerPlaceholder.hidden = true;
      elements.lessonType.textContent = "COURSE VIDEO";
      elements.lessonTitle.textContent = entry.title;
      elements.breadcrumbModule.textContent = moduleTitle;
      elements.lessonMeta.textContent = `${moduleTitle} · ${entry.file.name}`;
      elements.selectedModuleMeta.textContent = `${moduleTitle} · ${entry.file.name}`;
      elements.playerFileName.textContent = entry.file.name;
      elements.videoPlayer.src = entry.videoUrl;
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
      // Reading lesson
      elements.videoPlayer.hidden = true;
      elements.playerPlaceholder.hidden = false;
      elements.lessonType.textContent = "READING";
      elements.lessonTitle.textContent = entry.title;
      elements.breadcrumbModule.textContent = moduleTitle;
      elements.lessonMeta.textContent = `${moduleTitle} · Reading material`;
      elements.selectedModuleMeta.textContent = `${moduleTitle} · ${entry.file.name}`;
      elements.playerFileName.textContent = "Reading material";
      elements.transcriptSelect.innerHTML = "<option>Not applicable</option>";
      elements.transcriptSelect.disabled = true;
      elements.transcriptText.textContent = "This lesson is a reading. Select a video lesson to view transcripts.";
      renderResources(entry.pdfUrl ? [{ name: entry.pdfUrl.split("/").pop(), url: entry.pdfUrl }] : []);
      renderOutline();
      updateNavigation();
    }
  }

  function moveSelection(offset) {
    const videoOnly = state.videos.filter((v) => v.type === "video");
    const index = videoOnly.findIndex((entry) => entry.id === state.selectedId);
    const next = videoOnly[index + offset];
    if (next) selectLesson(next);
  }

  // ---------- Initialization ----------
  async function init() {
    try {
      const resp = await fetch(SYLLABUS_URL);
      if (!resp.ok) throw new Error(`Failed to load syllabus: ${resp.status}`);
      const syllabus = await resp.json();
      const course = parseSyllabus(syllabus);
      state.modules = course.modules;
      state.videos = course.videos;

      // Load completed from localStorage
      const saved = localStorage.getItem("course-completed");
      if (saved) {
        try {
          state.completed = new Set(JSON.parse(saved));
        } catch { }
      }

      updateProgress();
      updateNavigation();
      renderOutline();

      // Auto-select first video lesson
      const firstVideo = state.videos.find((v) => v.type === "video");
      if (firstVideo) {
        await selectLesson(firstVideo);
      }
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
    localStorage.setItem("course-completed", JSON.stringify([...state.completed]));
  };

  // Event listeners
  elements.searchInput.addEventListener("input", renderOutline);
  elements.previousButton.addEventListener("click", () => moveSelection(-1));
  elements.nextButton.addEventListener("click", () => moveSelection(1));
  elements.transcriptSelect.addEventListener("change", (event) => {
    showTranscript(event.currentTarget.value);
  });
  for (const tab of elements.tabs) {
    tab.addEventListener("click", () => setTab(tab.dataset.tab));
  }
  elements.videoPlayer.addEventListener("timeupdate", () => {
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
  elements.videoPlayer.addEventListener("ended", () => {
    if (state.selectedId && !state.completed.has(state.selectedId)) {
      state.completed.add(state.selectedId);
      updateProgress();
      renderOutline();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "/" &&
      !event.ctrlKey &&
      !event.metaKey &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)
    ) {
      event.preventDefault();
      elements.searchInput.focus();
    }
  });

  init();
})();