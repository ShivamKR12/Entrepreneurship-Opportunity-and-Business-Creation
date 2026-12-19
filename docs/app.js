(() => {
  const VIDEO_EXTENSIONS = /\.(mp4|m4v|webm|ogv|mov)$/i;
  const CAPTION_EXTENSIONS = /\.(srt|vtt)$/i;
  const TRANSCRIPT_EXTENSIONS = /\.txt$/i;
  const COURSE_DESCRIPTION =
    "Learn to recognize problems, evaluate opportunities, test ideas, and shape an early-stage venture concept.";

  const elements = {
    folderInput: document.querySelector("#folderInput"),
    openFolderButton: document.querySelector("#openFolderButton"),
    emptyOpenFolderButton: document.querySelector("#emptyOpenFolderButton"),
    playerOpenFolderButton: document.querySelector("#playerOpenFolderButton"),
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
    transcriptText: document.querySelector("#transcriptText"),
    transcriptSelect: document.querySelector("#transcriptSelect"),
    resourceList: document.querySelector("#resourceList"),
    tabs: [...document.querySelectorAll("[data-tab]")],
    panels: {
      overview: document.querySelector("#overviewPanel"),
      transcript: document.querySelector("#transcriptPanel"),
      resources: document.querySelector("#resourcesPanel"),
    },
  };

  const state = {
    files: [],
    modules: [],
    videos: [],
    selectedId: null,
    completed: new Set(),
    objectUrls: [],
    selectionVersion: 0,
    transcriptFiles: [],
  };

  function displayName(value) {
    return value
      .replace(/\.[^.]+$/, "")
      .replace(/^\d+[_\s.-]*/, "")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  }

  function relativePath(file) {
    return (file.webkitRelativePath || file.name).replace(/\\/g, "/");
  }

  function getModuleName(file) {
    const parts = relativePath(file).split("/");
    const modulePart = parts.length >= 3 ? parts[1] : "";
    return modulePart || "Course content";
  }

  function getParentPath(file) {
    return relativePath(file).split("/").slice(0, -1).join("/");
  }

  function getStem(file) {
    return file.name.replace(/\.[^.]+$/, "");
  }

  function getLanguageLabel(code) {
    const languageNames = {
      ar: "Arabic",
      bn: "Bengali",
      cs: "Czech",
      da: "Danish",
      de: "German",
      el: "Greek",
      en: "English",
      es: "Spanish",
      fa: "Persian",
      "fa-AF": "Dari",
      fr: "French",
      hi: "Hindi",
      it: "Italian",
      ja: "Japanese",
      kk: "Kazakh",
      ko: "Korean",
      nl: "Dutch",
      ps: "Pashto",
      pt: "Portuguese",
      ru: "Russian",
      tr: "Turkish",
      uk: "Ukrainian",
      uz: "Uzbek",
      zh: "Chinese",
      "zh-CN": "Chinese (Simplified)",
      "zh-TW": "Chinese (Traditional)",
    };
    return languageNames[code] || code.toUpperCase();
  }

  function makeObjectUrl(blob) {
    const url = URL.createObjectURL(blob);
    state.objectUrls.push(url);
    return url;
  }

  function clearObjectUrls() {
    for (const url of state.objectUrls) URL.revokeObjectURL(url);
    state.objectUrls = [];
  }

  function resetVideoSource() {
    elements.videoPlayer.pause();
    elements.videoPlayer.removeAttribute("src");
    elements.videoPlayer.replaceChildren();
    elements.videoPlayer.load();
    clearObjectUrls();
  }

  function buildCourse(files) {
    const mediaFiles = files.filter((file) => VIDEO_EXTENSIONS.test(file.name));
    const sortedFiles = [...files].sort((a, b) =>
      relativePath(a).localeCompare(relativePath(b), undefined, {
        numeric: true,
        sensitivity: "base",
      }),
    );
    const modulesByName = new Map();
    const videos = [];

    for (const file of mediaFiles) {
      const moduleName = getModuleName(file);
      if (!modulesByName.has(moduleName)) {
        modulesByName.set(moduleName, {
          id: moduleName,
          name: displayName(moduleName),
          videos: [],
        });
      }

      const entry = {
        id: relativePath(file),
        file,
        title: displayName(file.name),
        moduleId: moduleName,
        parentPath: getParentPath(file),
      };
      modulesByName.get(moduleName).videos.push(entry);
      videos.push(entry);
    }

    const modules = [...modulesByName.values()].sort((a, b) =>
      a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: "base" }),
    );
    videos.sort((a, b) =>
      a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: "base" }),
    );

    for (const entry of videos) {
      entry.captions = sortedFiles.filter((file) =>
        isSidecarFor(file, entry, CAPTION_EXTENSIONS),
      );
      entry.transcripts = sortedFiles.filter((file) =>
        isSidecarFor(file, entry, TRANSCRIPT_EXTENSIONS),
      );
      entry.resources = sortedFiles.filter(
        (file) =>
          getParentPath(file) === entry.parentPath &&
          !VIDEO_EXTENSIONS.test(file.name) &&
          !CAPTION_EXTENSIONS.test(file.name) &&
          !TRANSCRIPT_EXTENSIONS.test(file.name),
      );
    }

    return { modules, videos };
  }

  function isSidecarFor(file, entry, extensionPattern) {
    if (getParentPath(file) !== entry.parentPath || !extensionPattern.test(file.name)) {
      return false;
    }
    return getStem(file).startsWith(`${getStem(entry.file)}.`);
  }

  function makeIcon(name) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 20 20");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add(name);
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", "m7.5 4.8 7 5.2-7 5.2V4.8Z");
    svg.append(path);
    return svg;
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
    if (search && !state.modules.some((module) => module.videos.some((entry) =>
      entry.title.toLocaleLowerCase().includes(search),
    ))) {
      const empty = document.createElement("div");
      empty.className = "outline-empty";
      empty.textContent = "No videos match your search.";
      elements.moduleList.append(empty);
      return;
    }

    for (const [moduleIndex, module] of state.modules.entries()) {
      const matchingVideos = module.videos.filter((entry) =>
        entry.title.toLocaleLowerCase().includes(search),
      );
      if (matchingVideos.length === 0) continue;

      const details = document.createElement("details");
      details.className = "module-group";
      details.open =
        matchingVideos.some((entry) => entry.id === state.selectedId) || moduleIndex === 0;

      const summary = document.createElement("summary");
      summary.className = "module-summary";
      const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      chevron.setAttribute("viewBox", "0 0 20 20");
      chevron.setAttribute("aria-hidden", "true");
      chevron.classList.add("module-chevron");
      const chevronPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
      chevronPath.setAttribute("d", "m7.5 4.5 5 5.5-5 5.5");
      chevron.append(chevronPath);

      const title = document.createElement("span");
      title.className = "module-summary-title";
      title.textContent = module.name;
      const count = document.createElement("span");
      count.className = "module-count";
      count.textContent = `${module.videos.length} ${module.videos.length === 1 ? "video" : "videos"}`;
      summary.append(chevron, title, count);

      const list = document.createElement("ul");
      list.className = "video-list";
      for (const entry of matchingVideos) {
        const row = document.createElement("li");
        row.className = "video-list-item";
        const button = document.createElement("button");
        button.className = "video-choice";
        button.type = "button";
        button.dataset.videoId = entry.id;
        button.setAttribute("aria-current", entry.id === state.selectedId ? "true" : "false");
        if (entry.id === state.selectedId) button.classList.add("is-current");

        const icon = makeIcon("video-choice-icon");
        const videoTitle = document.createElement("span");
        videoTitle.className = "video-choice-title";
        videoTitle.textContent = entry.title;
        button.append(icon, videoTitle);
        if (state.completed.has(entry.id)) {
          const check = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          check.setAttribute("viewBox", "0 0 20 20");
          check.setAttribute("aria-label", "Completed");
          check.classList.add("video-choice-check");
          const checkPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
          checkPath.setAttribute("d", "m4.5 10.2 3.5 3.5 7.5-7.5");
          check.append(checkPath);
          button.append(check);
        }
        button.addEventListener("click", () => selectVideo(entry));
        row.append(button);
        list.append(row);
      }

      details.append(summary, list);
      elements.moduleList.append(details);
    }
  }

  function updateProgress() {
    const total = state.videos.length;
    const completed = state.completed.size;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    elements.progressText.textContent = `${completed} of ${total} ${total === 1 ? "video" : "videos"}`;
    elements.progressFill.style.width = `${percent}%`;
    elements.progressTrack.setAttribute("aria-valuenow", String(percent));
  }

  function updateNavigation() {
    const index = state.videos.findIndex((entry) => entry.id === state.selectedId);
    elements.previousButton.disabled = index <= 0;
    elements.nextButton.disabled = index < 0 || index >= state.videos.length - 1;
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

  function makeVtt(contents) {
    const cleaned = contents
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n")
      .replace(/^\s*\d+\s*\n/gm, "")
      .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2")
      .trim();
    return `WEBVTT\n\n${cleaned}\n`;
  }

  async function loadSidecars(entry, version) {
    const captions = await Promise.all(
      entry.captions.map(async (file) => {
        const contents = file.name.toLowerCase().endsWith(".srt")
          ? makeVtt(await file.text())
          : await file.text();
        return { file, contents };
      }),
    );
    const transcripts = await Promise.all(
      entry.transcripts.map(async (file) => ({
        file,
        contents: await file.text(),
        language: languageCode(file, entry.file),
      })),
    );

    if (version !== state.selectionVersion) return;

    for (const [index, caption] of captions.entries()) {
      const code = languageCode(caption.file, entry.file);
      const track = document.createElement("track");
      track.kind = "subtitles";
      track.label = getLanguageLabel(code);
      track.srclang = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(code) ? code : "en";
      track.default = index === 0;
      track.src = makeObjectUrl(new Blob([caption.contents], { type: "text/vtt" }));
      elements.videoPlayer.append(track);
    }

    state.transcriptFiles = transcripts;
    renderTranscriptOptions();
    renderResources(entry.resources);
  }

  function languageCode(sidecar, videoFile) {
    const videoStem = getStem(videoFile);
    const sidecarStem = getStem(sidecar);
    return sidecarStem.slice(videoStem.length + 1) || "unknown";
  }

  function renderTranscriptOptions() {
    const select = elements.transcriptSelect;
    select.replaceChildren();
    if (state.transcriptFiles.length === 0) {
      const option = document.createElement("option");
      option.textContent = "No transcript available";
      select.append(option);
      select.disabled = true;
      elements.transcriptText.textContent = "No transcript text file was found beside this video.";
      return;
    }

    for (const transcript of state.transcriptFiles) {
      const option = document.createElement("option");
      option.value = transcript.file.name;
      option.textContent = getLanguageLabel(transcript.language);
      select.append(option);
    }
    select.disabled = false;
    showTranscript(select.value);
  }

  function showTranscript(fileName) {
    const transcript = state.transcriptFiles.find((item) => item.file.name === fileName);
    elements.transcriptText.textContent = transcript
      ? transcript.contents.trim() || "This transcript file is empty."
      : "No transcript text file was found beside this video.";
  }

  function renderResources(files) {
    elements.resourceList.replaceChildren();
    if (files.length === 0) {
      const empty = document.createElement("li");
      empty.className = "resource-empty";
      empty.textContent = "No additional lesson files were found beside this video.";
      elements.resourceList.append(empty);
      return;
    }

    for (const file of files) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = makeObjectUrl(file);
      link.download = file.name;
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 20 20");
      icon.setAttribute("aria-hidden", "true");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M5 2.8h6l4 4v10.4H5V2.8Zm6 0v4h4m-7 4h4m-4 3h6");
      icon.append(path);
      const label = document.createElement("span");
      label.textContent = file.name;
      link.append(icon, label);
      item.append(link);
      elements.resourceList.append(item);
    }
  }

  async function selectVideo(entry) {
    state.selectedId = entry.id;
    state.selectionVersion += 1;
    const version = state.selectionVersion;
    resetVideoSource();
    state.transcriptFiles = [];
    renderTranscriptOptions();
    renderResources([]);

    elements.videoPlayer.hidden = false;
    elements.playerPlaceholder.hidden = true;
    elements.lessonType.textContent = "COURSE VIDEO";
    elements.lessonTitle.textContent = entry.title;
    const module = state.modules.find((item) => item.id === entry.moduleId);
    const moduleTitle = module ? module.name : "Course content";
    elements.breadcrumbModule.textContent = moduleTitle;
    elements.lessonMeta.textContent = `${moduleTitle} · ${entry.file.name}`;
    elements.selectedModuleMeta.textContent = `${moduleTitle} · ${entry.file.name}`;
    elements.playerFileName.textContent = entry.file.name;
    elements.videoPlayer.src = makeObjectUrl(entry.file);
    elements.transcriptText.textContent = "Loading transcript…";
    renderOutline();
    updateNavigation();

    try {
      await loadSidecars(entry, version);
    } catch (error) {
      if (version === state.selectionVersion) {
        elements.transcriptText.textContent = `Could not read lesson files: ${error.message}`;
      }
    }
  }

  function handleFolderSelection(fileList) {
    const files = [...fileList];
    if (files.length === 0) return;

    state.selectionVersion += 1;
    resetVideoSource();
    state.files = files;
    state.completed.clear();
    state.selectedId = null;
    state.transcriptFiles = [];
    const course = buildCourse(files);
    state.modules = course.modules;
    state.videos = course.videos;

    elements.videoPlayer.hidden = true;
    elements.playerPlaceholder.hidden = false;
    elements.lessonType.textContent = "OFFLINE COURSE PLAYER";
    elements.lessonTitle.textContent = "Choose a lesson to begin";
    elements.lessonMeta.textContent =
      state.videos.length > 0
        ? `${state.videos.length} videos found across ${state.modules.length} ${
            state.modules.length === 1 ? "module" : "modules"
          }.`
        : "No supported video files were found in that folder.";
    elements.breadcrumbModule.textContent = "Course content";
    elements.playerFileName.textContent = "No video selected";
    elements.selectedModuleMeta.textContent = COURSE_DESCRIPTION;
    renderTranscriptOptions();
    renderResources([]);
    updateProgress();
    updateNavigation();
    renderOutline();
  }

  function moveSelection(offset) {
    const index = state.videos.findIndex((entry) => entry.id === state.selectedId);
    const next = state.videos[index + offset];
    if (next) selectVideo(next);
  }

  function openFolderPicker() {
    elements.folderInput.click();
  }

  elements.openFolderButton.addEventListener("click", openFolderPicker);
  elements.emptyOpenFolderButton.addEventListener("click", openFolderPicker);
  elements.playerOpenFolderButton.addEventListener("click", openFolderPicker);
  elements.folderInput.addEventListener("change", (event) => {
    handleFolderSelection(event.currentTarget.files);
    event.currentTarget.value = "";
  });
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

  window.addEventListener("beforeunload", clearObjectUrls);
  updateProgress();
  updateNavigation();
})();
