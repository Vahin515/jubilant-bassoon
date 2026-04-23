const STORAGE_KEY = "frameforge-project-v3";
const LEGACY_STORAGE_KEYS = ["frameforge-project-v2", "frameforge-project-v1"];
const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;
const MIN_TIMELINE_DURATION = 24;
const DEFAULT_TIMELINE_ZOOM = 44;
const SNAP_INCREMENT = 0.25;

const TRACKS = [
  { id: "v3", label: "Titles", description: "Text overlays and supers", tint: "#ff7f50", previewRank: 4 },
  { id: "v2", label: "B-Roll", description: "Cutaways, inserts, and detail shots", tint: "#47d1ff", previewRank: 3 },
  { id: "v1", label: "Primary", description: "The main storyline", tint: "#ffb347", previewRank: 2 },
  { id: "a1", label: "Audio", description: "Music beds and effects", tint: "#73e0a9", previewRank: 1 },
];

const CLIP_TYPE_LABELS = {
  story: "Primary Story",
  broll: "B-Roll",
  title: "Title",
  audio: "Audio",
};

const TRANSITION_LABELS = {
  cut: "Hard Cut",
  dissolve: "Cross Dissolve",
  wipe: "Color Wipe",
  dip: "Dip to Color",
};

const SOURCE_LABELS = {
  library: "Library",
  paint: "Paint",
  hybrid: "Paint + Edit",
  audio: "Audio",
};

const MEDIA_PRESETS = [
  {
    title: "Cold Open",
    type: "story",
    track: "v1",
    duration: 5,
    color: "#ff8a3d",
    overlay: "Open on a bold establishing frame.",
    transition: "cut",
    keywords: "intro, opener",
  },
  {
    title: "Hero B-Roll",
    type: "broll",
    track: "v2",
    duration: 3,
    color: "#47d1ff",
    overlay: "Layer in texture and motion over the primary clip.",
    transition: "dissolve",
    keywords: "insert, texture",
  },
  {
    title: "Title Card",
    type: "title",
    track: "v3",
    duration: 2.5,
    color: "#ff5c45",
    overlay: "Add a clean title or lower third.",
    transition: "dip",
    keywords: "title, text",
  },
  {
    title: "Music Bed",
    type: "audio",
    track: "a1",
    duration: 8,
    color: "#73e0a9",
    overlay: "Drive the cut with a steady rhythm bed.",
    transition: "cut",
    keywords: "audio, music",
  },
  {
    title: "Montage Beat",
    type: "story",
    track: "v1",
    duration: 2,
    color: "#f84aa7",
    overlay: "Fast insert for a montage rhythm change.",
    transition: "wipe",
    keywords: "montage, pace",
  },
];

const state = {
  activeTab: "studio",
  tool: "brush",
  brushColor: "#ff5c45",
  brushSize: 12,
  brushOpacity: 0.85,
  layers: [],
  activeLayerId: null,
  history: [],
  clips: [],
  selectedClipId: null,
  scrubTime: 0,
  isPlaying: false,
  playInterval: null,
  magneticMode: true,
  snappingMode: true,
  timelineZoom: DEFAULT_TIMELINE_ZOOM,
  projectName: "My FrameForge Project",
  projectNotes: "",
};

const elements = {
  appShell: document.querySelector(".app-shell"),
  tabButtons: [...document.querySelectorAll(".tab-button")],
  tabPanels: [...document.querySelectorAll(".tab-panel")],
  workspaceModeBadge: document.getElementById("workspaceModeBadge"),
  toolButtons: [...document.querySelectorAll("[data-tool]")],
  brushColor: document.getElementById("brushColor"),
  brushSize: document.getElementById("brushSize"),
  brushSizeLabel: document.getElementById("brushSizeLabel"),
  brushOpacity: document.getElementById("brushOpacity"),
  brushOpacityLabel: document.getElementById("brushOpacityLabel"),
  statusLabel: document.getElementById("statusLabel"),
  layersList: document.getElementById("layersList"),
  addLayerBtn: document.getElementById("addLayerBtn"),
  activeLayerName: document.getElementById("activeLayerName"),
  undoBtn: document.getElementById("undoBtn"),
  clearLayerBtn: document.getElementById("clearLayerBtn"),
  captureCanvasClipBtn: document.getElementById("captureCanvasClipBtn"),
  applyCanvasToClipBtn: document.getElementById("applyCanvasToClipBtn"),
  exportImageBtn: document.getElementById("exportImageBtn"),
  paintCanvas: document.getElementById("paintCanvas"),
  mediaLibrary: document.getElementById("mediaLibrary"),
  addClipBtn: document.getElementById("addClipBtn"),
  bladeClipBtn: document.getElementById("bladeClipBtn"),
  bladeClipBtnStage: document.getElementById("bladeClipBtnStage"),
  duplicateClipBtn: document.getElementById("duplicateClipBtn"),
  deleteClipBtn: document.getElementById("deleteClipBtn"),
  clipTitle: document.getElementById("clipTitle"),
  clipType: document.getElementById("clipType"),
  clipTrack: document.getElementById("clipTrack"),
  clipColor: document.getElementById("clipColor"),
  clipStart: document.getElementById("clipStart"),
  clipDuration: document.getElementById("clipDuration"),
  clipTransition: document.getElementById("clipTransition"),
  clipSpeed: document.getElementById("clipSpeed"),
  clipKeywords: document.getElementById("clipKeywords"),
  clipOverlay: document.getElementById("clipOverlay"),
  magneticMode: document.getElementById("magneticMode"),
  snappingMode: document.getElementById("snappingMode"),
  clipList: document.getElementById("clipList"),
  videoSummaryTitle: document.getElementById("videoSummaryTitle"),
  videoSummaryText: document.getElementById("videoSummaryText"),
  timelineTrack: document.getElementById("timelineTrack"),
  timelineScrubber: document.getElementById("timelineScrubber"),
  timelineZoom: document.getElementById("timelineZoom"),
  timelineModeLabel: document.getElementById("timelineModeLabel"),
  snappingLabel: document.getElementById("snappingLabel"),
  currentTimeLabel: document.getElementById("currentTimeLabel"),
  maxTimeLabel: document.getElementById("maxTimeLabel"),
  totalDurationLabel: document.getElementById("totalDurationLabel"),
  playPauseBtn: document.getElementById("playPauseBtn"),
  jumpBackBtn: document.getElementById("jumpBackBtn"),
  jumpForwardBtn: document.getElementById("jumpForwardBtn"),
  previewTag: document.getElementById("previewTag"),
  previewTitle: document.getElementById("previewTitle"),
  previewMeta: document.getElementById("previewMeta"),
  previewText: document.getElementById("previewText"),
  videoPreview: document.getElementById("videoPreview"),
  previewSafeArea: document.querySelector(".preview-safe-area"),
  projectName: document.getElementById("projectName"),
  projectNotes: document.getElementById("projectNotes"),
  saveProjectBtn: document.getElementById("saveProjectBtn"),
  loadProjectBtn: document.getElementById("loadProjectBtn"),
  fileLoader: document.getElementById("fileLoader"),
};

const canvas = elements.paintCanvas;
const ctx = canvas.getContext("2d");

let drawing = false;
let currentStroke = null;
let dragState = null;

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return `ff-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function roundNumber(value, precision = 2) {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

function getTrack(trackId) {
  return TRACKS.find((track) => track.id === trackId) || TRACKS[2];
}

function getTrackIndex(trackId) {
  return TRACKS.findIndex((track) => track.id === trackId);
}

function defaultTrackForType(type) {
  if (type === "title") {
    return "v3";
  }
  if (type === "broll") {
    return "v2";
  }
  if (type === "audio") {
    return "a1";
  }
  return "v1";
}

function getTypeLabel(type) {
  return CLIP_TYPE_LABELS[type] || CLIP_TYPE_LABELS.story;
}

function getTransitionLabel(transition) {
  return TRANSITION_LABELS[transition] || TRANSITION_LABELS.cut;
}

function getSourceLabel(source) {
  return SOURCE_LABELS[source] || SOURCE_LABELS.library;
}

function getClipEnd(clip) {
  return roundNumber(clip.start + clip.duration);
}

function getProjectDuration() {
  const longestClip = state.clips.reduce((maxDuration, clip) => {
    return Math.max(maxDuration, getClipEnd(clip));
  }, 0);

  return Math.max(MIN_TIMELINE_DURATION, roundNumber(Math.ceil((longestClip + 2) * 2) / 2, 1));
}

function snapTime(value) {
  const safeValue = Math.max(0, Number(value) || 0);
  if (!state.snappingMode) {
    return roundNumber(safeValue);
  }
  return roundNumber(Math.round(safeValue / SNAP_INCREMENT) * SNAP_INCREMENT);
}

function normalizeClip(rawClip) {
  const type = CLIP_TYPE_LABELS[rawClip.type] ? rawClip.type : "story";
  const track = TRACKS.some((item) => item.id === rawClip.track) ? rawClip.track : defaultTrackForType(type);
  const duration = Math.max(0.5, Number(rawClip.duration) || 4);
  const speed = Math.min(400, Math.max(25, Number(rawClip.speed) || 100));

  return {
    id: rawClip.id || makeId(),
    title: (rawClip.title || `${getTypeLabel(type)} ${state.clips.length + 1}`).trim(),
    type,
    track,
    color: rawClip.color || "#ff8a3d",
    start: roundNumber(Math.max(0, Number(rawClip.start) || 0)),
    duration: roundNumber(duration),
    transition: TRANSITION_LABELS[rawClip.transition] ? rawClip.transition : "cut",
    speed: roundNumber(speed),
    overlay: (rawClip.overlay || "").trim(),
    keywords: (rawClip.keywords || "").trim(),
    source: SOURCE_LABELS[rawClip.source] ? rawClip.source : (type === "audio" ? "audio" : "library"),
    visual: rawClip.visual || "",
  };
}

function createClip(partial = {}) {
  return normalizeClip({
    id: partial.id || makeId(),
    title: partial.title,
    type: partial.type || "story",
    track: partial.track || defaultTrackForType(partial.type || "story"),
    color: partial.color,
    start: partial.start ?? state.scrubTime,
    duration: partial.duration,
    transition: partial.transition,
    speed: partial.speed,
    overlay: partial.overlay,
    keywords: partial.keywords,
    source: partial.source,
    visual: partial.visual,
  });
}

function getSelectedClip() {
  return state.clips.find((clip) => clip.id === state.selectedClipId) || null;
}

function getClipById(clipId) {
  return state.clips.find((clip) => clip.id === clipId) || null;
}

function getPreviewClipAtTime(time) {
  const activeClips = state.clips
    .filter((clip) => time >= clip.start && time <= getClipEnd(clip))
    .sort((left, right) => getTrack(right.track).previewRank - getTrack(left.track).previewRank);

  return activeClips[0] || getSelectedClip();
}

function createLayer(name = `Layer ${state.layers.length + 1}`) {
  return {
    id: makeId(),
    name,
    visible: true,
    strokes: [],
  };
}

function getActiveLayer() {
  return state.layers.find((layer) => layer.id === state.activeLayerId) || null;
}

function setStatus(text) {
  elements.statusLabel.textContent = text;
}

function snapshotHistory() {
  state.history.push(JSON.stringify(state.layers));
  if (state.history.length > 40) {
    state.history.shift();
  }
}

function undo() {
  const last = state.history.pop();
  if (!last) {
    setStatus("Nothing to undo");
    return;
  }

  state.layers = JSON.parse(last);
  if (!state.layers.some((layer) => layer.id === state.activeLayerId)) {
    state.activeLayerId = state.layers[0] ? state.layers[0].id : null;
  }
  renderLayers();
  redrawCanvas();
  setStatus("Undo applied");
}

function redrawCanvas() {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = "#f3efe7";
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  state.layers.forEach((layer) => {
    if (!layer.visible) {
      return;
    }

    layer.strokes.forEach((stroke) => drawStroke(stroke));
  });
}

function drawStroke(stroke) {
  if (!stroke.points.length) {
    return;
  }

  ctx.save();
  ctx.globalCompositeOperation = stroke.tool === "eraser" ? "destination-out" : "source-over";
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = stroke.size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = stroke.opacity;

  ctx.beginPath();
  ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
  for (let index = 1; index < stroke.points.length; index += 1) {
    const point = stroke.points[index];
    ctx.lineTo(point.x, point.y);
  }
  ctx.stroke();
  ctx.restore();
}

function renderLayers() {
  elements.layersList.innerHTML = "";

  state.layers.forEach((layer) => {
    const card = document.createElement("div");
    card.className = `layer-card${layer.id === state.activeLayerId ? " active" : ""}`;

    const meta = document.createElement("div");
    meta.className = "card-meta";
    meta.innerHTML = `<strong>${layer.name}</strong><span>${layer.strokes.length} stroke${layer.strokes.length === 1 ? "" : "s"}</span>`;

    const actions = document.createElement("div");
    actions.className = "layer-actions";

    const toggleButton = document.createElement("button");
    toggleButton.className = "ghost-button icon-button";
    toggleButton.textContent = layer.visible ? "On" : "Off";
    toggleButton.title = layer.visible ? "Hide layer" : "Show layer";
    toggleButton.addEventListener("click", (event) => {
      event.stopPropagation();
      layer.visible = !layer.visible;
      renderLayers();
      redrawCanvas();
    });

    const removeButton = document.createElement("button");
    removeButton.className = "ghost-button icon-button";
    removeButton.textContent = "Del";
    removeButton.title = "Delete layer";
    removeButton.disabled = state.layers.length === 1;
    removeButton.addEventListener("click", (event) => {
      event.stopPropagation();
      if (state.layers.length === 1) {
        return;
      }

      snapshotHistory();
      state.layers = state.layers.filter((item) => item.id !== layer.id);
      if (state.activeLayerId === layer.id) {
        state.activeLayerId = state.layers[0].id;
      }
      renderLayers();
      redrawCanvas();
      updateLayerLabel();
      setStatus("Layer removed");
    });

    actions.append(toggleButton, removeButton);
    card.append(meta, actions);
    card.addEventListener("click", () => {
      state.activeLayerId = layer.id;
      renderLayers();
      updateLayerLabel();
    });

    elements.layersList.append(card);
  });
}

function updateLayerLabel() {
  const activeLayer = getActiveLayer();
  elements.activeLayerName.textContent = activeLayer ? activeLayer.name : "None";
}

function getCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = CANVAS_WIDTH / rect.width;
  const scaleY = CANVAS_HEIGHT / rect.height;

  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function beginStroke(event) {
  const activeLayer = getActiveLayer();
  if (!activeLayer) {
    return;
  }

  snapshotHistory();
  drawing = true;
  const point = getCanvasPoint(event);
  currentStroke = {
    tool: state.tool,
    color: state.tool === "eraser" ? "#000000" : state.brushColor,
    size: state.brushSize,
    opacity: state.brushOpacity,
    points: [point],
  };
  activeLayer.strokes.push(currentStroke);
  redrawCanvas();
}

function continueStroke(event) {
  if (!drawing || !currentStroke) {
    return;
  }

  currentStroke.points.push(getCanvasPoint(event));
  redrawCanvas();
}

function endStroke() {
  if (!drawing) {
    return;
  }

  drawing = false;
  currentStroke = null;
  renderLayers();
  setStatus("Stroke committed");
}

function isPanelVisibleForTab(tab, panelName) {
  if (tab === "studio") {
    return panelName === "paint" || panelName === "video";
  }

  return panelName === tab;
}

function updateWorkspaceBadge(tab) {
  if (tab === "studio") {
    elements.workspaceModeBadge.textContent = "Studio Workflow";
    return;
  }

  if (tab === "paint") {
    elements.workspaceModeBadge.textContent = "Paint Focus";
    return;
  }

  if (tab === "video") {
    elements.workspaceModeBadge.textContent = "Edit Focus";
    return;
  }

  elements.workspaceModeBadge.textContent = "Project View";
}

function selectTab(tab) {
  state.activeTab = tab;
  elements.appShell.dataset.mode = tab;
  updateWorkspaceBadge(tab);

  elements.tabButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tab);
  });

  elements.tabPanels.forEach((panel) => {
    panel.classList.toggle("active", isPanelVisibleForTab(tab, panel.dataset.panel));
  });
}

function renderTrackOptions() {
  elements.clipTrack.innerHTML = "";

  TRACKS.forEach((track) => {
    const option = document.createElement("option");
    option.value = track.id;
    option.textContent = `${track.label} - ${track.description}`;
    elements.clipTrack.append(option);
  });
}

function renderMediaLibrary() {
  elements.mediaLibrary.innerHTML = "";

  MEDIA_PRESETS.forEach((preset) => {
    const card = document.createElement("div");
    card.className = "media-card";

    const left = document.createElement("div");
    left.innerHTML = `<strong>${preset.title}</strong><span>${getTypeLabel(preset.type)} on ${getTrack(preset.track).label} · ${preset.duration.toFixed(1)}s</span>`;

    const right = document.createElement("div");
    right.className = "button-row";

    const swatch = document.createElement("div");
    swatch.className = "media-swatch";
    swatch.style.background = `linear-gradient(135deg, ${preset.color}, ${getTrack(preset.track).tint})`;

    const insertButton = document.createElement("button");
    insertButton.className = "ghost-button small-button";
    insertButton.textContent = "Insert";
    insertButton.addEventListener("click", () => {
      insertPresetClip(preset);
    });

    right.append(swatch, insertButton);
    card.append(left, right);
    elements.mediaLibrary.append(card);
  });
}

function renderMediaLibrary() {
  elements.mediaLibrary.innerHTML = "";

  MEDIA_PRESETS.forEach((preset) => {
    const card = document.createElement("div");
    card.className = "media-card";

    const left = document.createElement("div");
    left.innerHTML = `<strong>${preset.title}</strong><span>${getTypeLabel(preset.type)} on ${getTrack(preset.track).label} - ${preset.duration.toFixed(1)}s</span>`;

    const right = document.createElement("div");
    right.className = "button-row";

    const swatch = document.createElement("div");
    swatch.className = "media-swatch";
    swatch.style.background = `linear-gradient(135deg, ${preset.color}, ${getTrack(preset.track).tint})`;

    const insertButton = document.createElement("button");
    insertButton.className = "ghost-button small-button";
    insertButton.textContent = "Insert";
    insertButton.addEventListener("click", () => {
      insertPresetClip(preset);
    });

    right.append(swatch, insertButton);
    card.append(left, right);
    elements.mediaLibrary.append(card);
  });
}

function getFormClipData() {
  return {
    title: elements.clipTitle.value.trim() || undefined,
    type: elements.clipType.value,
    track: elements.clipTrack.value,
    color: elements.clipColor.value,
    start: Number(elements.clipStart.value),
    duration: Number(elements.clipDuration.value),
    transition: elements.clipTransition.value,
    speed: Number(elements.clipSpeed.value),
    keywords: elements.clipKeywords.value.trim(),
    overlay: elements.clipOverlay.value.trim(),
  };
}

function populateClipForm(clip) {
  const source = clip || createClip({
    title: "New Clip",
    start: state.scrubTime,
    duration: 4,
  });

  elements.clipTitle.value = source.title;
  elements.clipType.value = source.type;
  elements.clipTrack.value = source.track;
  elements.clipColor.value = source.color;
  elements.clipStart.value = source.start.toFixed(2).replace(/\.00$/, "");
  elements.clipDuration.value = source.duration.toFixed(2).replace(/\.00$/, "");
  elements.clipTransition.value = source.transition;
  elements.clipSpeed.value = Math.round(source.speed);
  elements.clipKeywords.value = source.keywords;
  elements.clipOverlay.value = source.overlay;
}

function updateModeLabels() {
  elements.timelineModeLabel.textContent = state.magneticMode ? "Magnetic On" : "Magnetic Off";
  elements.snappingLabel.textContent = state.snappingMode ? `Snap ${SNAP_INCREMENT.toFixed(2)}s` : "Free Move";
  elements.magneticMode.checked = state.magneticMode;
  elements.snappingMode.checked = state.snappingMode;
}

function updateVideoSummary() {
  const trackCount = new Set(state.clips.map((clip) => clip.track)).size;
  elements.videoSummaryTitle.textContent = `${state.clips.length} clip${state.clips.length === 1 ? "" : "s"} across ${trackCount || 0} lane${trackCount === 1 ? "" : "s"}`;

  const activeClip = getSelectedClip();
  if (!activeClip) {
    elements.videoSummaryText.textContent = "Build a primary storyline, then layer titles, B-roll, and audio on separate lanes.";
    return;
  }

  elements.videoSummaryText.textContent = `${activeClip.title} sits on ${getTrack(activeClip.track).label} with a ${getTransitionLabel(activeClip.transition).toLowerCase()} at ${Math.round(activeClip.speed)}% speed, sourced from ${getSourceLabel(activeClip.source).toLowerCase()}.`;
}

function captureCanvasVisual() {
  redrawCanvas();
  return canvas.toDataURL("image/png");
}

function captureCanvasToTimeline() {
  const clip = createClip({
    title: `Paint Shot ${state.clips.filter((item) => item.source === "paint" || item.source === "hybrid").length + 1}`,
    type: "story",
    track: "v1",
    color: state.brushColor,
    start: state.scrubTime,
    duration: 3,
    transition: "cut",
    speed: 100,
    overlay: "Painted frame captured from the canvas.",
    keywords: "paint, still, frame",
    source: "paint",
    visual: captureCanvasVisual(),
  });

  clip.start = state.snappingMode ? snapTime(clip.start) : roundNumber(clip.start);
  state.clips.push(clip);
  resolveTrackConflicts(clip.track, clip.id);
  selectClip(clip.id);
  setStatus("Canvas captured to timeline");
}

function applyCanvasToSelectedClip() {
  const clip = getSelectedClip();
  if (!clip) {
    setStatus("Select a clip first");
    return;
  }

  if (clip.type === "audio") {
    setStatus("Choose a video or title clip for canvas artwork");
    return;
  }

  clip.visual = captureCanvasVisual();
  clip.source = clip.source === "library" ? "hybrid" : (clip.source === "audio" ? "audio" : clip.source || "paint");
  refreshVideoWorkspace();
  setStatus("Canvas applied to selected clip");
}

function sortTrackClips(trackId, priorityClipId = null) {
  return state.clips
    .filter((clip) => clip.track === trackId)
    .sort((left, right) => {
      if (left.start !== right.start) {
        return left.start - right.start;
      }
      if (left.id === priorityClipId) {
        return -1;
      }
      if (right.id === priorityClipId) {
        return 1;
      }
      return left.title.localeCompare(right.title);
    });
}

function resolveTrackConflicts(trackId, priorityClipId = null) {
  if (!state.magneticMode) {
    return;
  }

  const trackClips = sortTrackClips(trackId, priorityClipId);
  let cursor = 0;

  trackClips.forEach((clip) => {
    const nextStart = Math.max(clip.start, 0);
    clip.start = state.snappingMode ? snapTime(nextStart) : roundNumber(nextStart);

    if (clip.start < cursor) {
      clip.start = roundNumber(cursor);
      if (state.snappingMode && clip.start < cursor) {
        clip.start = roundNumber(cursor + SNAP_INCREMENT);
      }
    }

    cursor = roundNumber(clip.start + clip.duration);
  });
}

function refreshVideoWorkspace() {
  renderClipList();
  renderTimeline();
  updateTimelineLabels();
  updatePreview();
  updateVideoSummary();
  updateModeLabels();
}

function selectClip(clipId) {
  state.selectedClipId = clipId;
  const clip = getSelectedClip();
  if (clip) {
    populateClipForm(clip);
  }
  refreshVideoWorkspace();
}

function renderClipList() {
  elements.clipList.innerHTML = "";

  if (!state.clips.length) {
    const empty = document.createElement("div");
    empty.className = "info-card";
    empty.innerHTML = "<strong>No clips yet</strong><p>Use the browser presets or insert a clip from the inspector to start building the cut.</p>";
    elements.clipList.append(empty);
    return;
  }

  const sortedClips = [...state.clips].sort((left, right) => {
    if (getTrackIndex(left.track) !== getTrackIndex(right.track)) {
      return getTrackIndex(left.track) - getTrackIndex(right.track);
    }
    return left.start - right.start;
  });

  sortedClips.forEach((clip) => {
    const card = document.createElement("div");
    card.className = `clip-card${clip.id === state.selectedClipId ? " active" : ""}`;

    card.innerHTML = `
      <div class="clip-card-top">
        <div class="card-meta">
          <strong>${clip.title}</strong>
          <span>${getTrack(clip.track).label} · ${getTypeLabel(clip.type)} · ${getSourceLabel(clip.source)}</span>
        </div>
        <strong>${clip.start.toFixed(1)}s</strong>
      </div>
      <div class="clip-card-bottom">
        <span class="clip-chip">${getTransitionLabel(clip.transition)}</span>
        <span class="clip-chip">${Math.round(clip.speed)}%</span>
        <span class="clip-chip">${clip.duration.toFixed(1)}s</span>
        <span class="clip-chip">${getSourceLabel(clip.source)}</span>
      </div>
    `;

    card.addEventListener("click", () => {
      selectClip(clip.id);
    });

    elements.clipList.append(card);
  });
}

function createTimelineMarker(left) {
  const marker = document.createElement("div");
  marker.className = "timeline-marker";
  marker.style.left = `${left}px`;
  return marker;
}

function timelinePositionToTime(container, clientX) {
  const rect = container.getBoundingClientRect();
  const time = (clientX - rect.left) / state.timelineZoom;
  return Math.max(0, Math.min(getProjectDuration(), snapTime(time)));
}

function renderTimeline() {
  elements.timelineTrack.innerHTML = "";

  const projectDuration = getProjectDuration();
  const laneWidth = Math.max(920, projectDuration * state.timelineZoom + 16);
  const selectedClip = getSelectedClip();

  const ruler = document.createElement("div");
  ruler.className = "timeline-ruler";

  const rulerLabel = document.createElement("div");
  rulerLabel.className = "timeline-ruler-label";
  rulerLabel.innerHTML = "<strong>Timecode</strong>";

  const rulerBody = document.createElement("div");
  rulerBody.className = "timeline-ruler-body";
  rulerBody.style.width = `${laneWidth}px`;
  rulerBody.addEventListener("pointerdown", (event) => {
    if (event.target !== rulerBody) {
      return;
    }
    setScrubTime(timelinePositionToTime(rulerBody, event.clientX));
  });

  for (let second = 0; second <= projectDuration; second += 1) {
    const tick = document.createElement("div");
    tick.className = "timeline-tick";
    tick.style.left = `${second * state.timelineZoom}px`;
    tick.textContent = `${second}s`;
    rulerBody.append(tick);
  }

  rulerBody.append(createTimelineMarker(state.scrubTime * state.timelineZoom));
  ruler.append(rulerLabel, rulerBody);
  elements.timelineTrack.append(ruler);

  const timelineBody = document.createElement("div");
  timelineBody.className = "timeline-body";

  TRACKS.forEach((track) => {
    const lane = document.createElement("div");
    lane.className = "timeline-lane";
    lane.dataset.trackId = track.id;

    const laneLabel = document.createElement("div");
    laneLabel.className = "timeline-lane-label";
    laneLabel.innerHTML = `<strong>${track.label}</strong><span>${track.description}</span>`;

    const laneBody = document.createElement("div");
    laneBody.className = "timeline-lane-body";
    laneBody.dataset.trackId = track.id;
    laneBody.style.width = `${laneWidth}px`;
    laneBody.style.backgroundSize = `auto, ${state.timelineZoom}px 100%`;
    laneBody.addEventListener("pointerdown", (event) => {
      if (event.target !== laneBody) {
        return;
      }
      setScrubTime(timelinePositionToTime(laneBody, event.clientX));
    });

    laneBody.append(createTimelineMarker(state.scrubTime * state.timelineZoom));

    sortTrackClips(track.id).forEach((clip) => {
      const clipNode = document.createElement("div");
      clipNode.className = `timeline-clip${selectedClip && clip.id === selectedClip.id ? " selected" : ""}`;
      clipNode.dataset.clipId = clip.id;
      clipNode.dataset.trackId = clip.track;
      clipNode.style.left = `${clip.start * state.timelineZoom}px`;
      clipNode.style.width = `${Math.max(72, clip.duration * state.timelineZoom)}px`;
      clipNode.style.background = `linear-gradient(135deg, ${clip.color}, ${track.tint})`;
      clipNode.innerHTML = `
        <div class="timeline-clip-header">
          <strong>${clip.title}</strong>
          <span>${clip.duration.toFixed(1)}s</span>
        </div>
        <div class="timeline-chip-row">
          <span class="clip-chip">${getTypeLabel(clip.type)}</span>
          <span class="clip-chip">${Math.round(clip.speed)}%</span>
          <span class="clip-chip">${getSourceLabel(clip.source)}</span>
        </div>
        <span class="timeline-clip-copy">${clip.overlay || getTransitionLabel(clip.transition)}</span>
      `;

      const leftHandle = document.createElement("div");
      leftHandle.className = "trim-handle left";
      const rightHandle = document.createElement("div");
      rightHandle.className = "trim-handle right";

      clipNode.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) {
          return;
        }

        selectClip(clip.id);
        if (event.target === leftHandle) {
          dragState = {
            type: "trim-left",
            clipId: clip.id,
            startX: event.clientX,
            startY: event.clientY,
            originalStart: clip.start,
            originalDuration: clip.duration,
            originalTrack: clip.track,
          };
        } else if (event.target === rightHandle) {
          dragState = {
            type: "trim-right",
            clipId: clip.id,
            startX: event.clientX,
            startY: event.clientY,
            originalStart: clip.start,
            originalDuration: clip.duration,
            originalTrack: clip.track,
          };
        } else {
          dragState = {
            type: "move",
            clipId: clip.id,
            startX: event.clientX,
            startY: event.clientY,
            originalStart: clip.start,
            originalDuration: clip.duration,
            originalTrack: clip.track,
          };
        }

        clipNode.setPointerCapture(event.pointerId);
        event.stopPropagation();
      });

      clipNode.append(leftHandle, rightHandle);
      laneBody.append(clipNode);
    });

    lane.append(laneLabel, laneBody);
    timelineBody.append(lane);
  });

  elements.timelineTrack.append(timelineBody);
}

function updatePreview() {
  const previewClip = getPreviewClipAtTime(state.scrubTime);

  if (!previewClip) {
    elements.previewTag.textContent = "No clip selected";
    elements.previewTitle.textContent = "Build your first scene";
    elements.previewMeta.textContent = "Primary storyline | Hard cut | 100%";
    elements.previewText.textContent = "Add clips on the left, then scrub through the timeline below.";
    elements.previewSafeArea.style.background = "linear-gradient(135deg, rgba(255, 138, 61, 0.95), rgba(71, 209, 255, 0.8))";
    return;
  }

  const track = getTrack(previewClip.track);
  elements.previewTag.textContent = `${previewClip.start.toFixed(1)}s - ${getClipEnd(previewClip).toFixed(1)}s`;
  elements.previewTitle.textContent = previewClip.title;
  elements.previewMeta.textContent = `${track.label} | ${getTransitionLabel(previewClip.transition)} | ${Math.round(previewClip.speed)}% | ${getSourceLabel(previewClip.source)}`;
  elements.previewText.textContent = previewClip.overlay || (previewClip.keywords ? `Keywords: ${previewClip.keywords}` : "No overlay text");
  if (previewClip.visual) {
    elements.previewSafeArea.style.background = `linear-gradient(135deg, rgba(15, 16, 33, 0.18), rgba(15, 16, 33, 0.42)), url("${previewClip.visual}") center / cover no-repeat`;
  } else {
    elements.previewSafeArea.style.background = `linear-gradient(135deg, ${previewClip.color}, ${track.tint})`;
  }
}

function updateTimelineLabels() {
  const projectDuration = getProjectDuration();
  elements.totalDurationLabel.textContent = `${projectDuration.toFixed(1)}s`;
  elements.maxTimeLabel.textContent = `${projectDuration.toFixed(1)}s`;
  elements.timelineScrubber.max = projectDuration;
  if (state.scrubTime > projectDuration) {
    state.scrubTime = projectDuration;
  }
}

function setScrubTime(time) {
  const projectDuration = getProjectDuration();
  state.scrubTime = Math.max(0, Math.min(projectDuration, roundNumber(time, 2)));
  elements.timelineScrubber.value = state.scrubTime;
  elements.currentTimeLabel.textContent = `${state.scrubTime.toFixed(1)}s`;
  renderTimeline();
  updatePreview();
}

function stopPlayback() {
  state.isPlaying = false;
  elements.playPauseBtn.textContent = "Play";
  clearInterval(state.playInterval);
  state.playInterval = null;
}

function togglePlayback() {
  if (state.isPlaying) {
    stopPlayback();
    return;
  }

  state.isPlaying = true;
  elements.playPauseBtn.textContent = "Pause";

  state.playInterval = setInterval(() => {
    const nextTime = roundNumber(state.scrubTime + 0.1, 1);
    if (nextTime > getProjectDuration()) {
      stopPlayback();
      return;
    }
    setScrubTime(nextTime);
  }, 100);
}

function insertPresetClip(preset) {
  const clip = createClip({
    ...preset,
    start: state.scrubTime,
    title: preset.title,
  });

  clip.start = state.snappingMode ? snapTime(clip.start) : roundNumber(clip.start);
  state.clips.push(clip);
  resolveTrackConflicts(clip.track, clip.id);
  selectClip(clip.id);
  setStatus(`${preset.title} inserted`);
}

function insertClipFromForm() {
  const clip = createClip(getFormClipData());
  clip.start = state.snappingMode ? snapTime(clip.start) : roundNumber(clip.start);
  state.clips.push(clip);
  resolveTrackConflicts(clip.track, clip.id);
  selectClip(clip.id);
  setStatus("Clip inserted");
}

function duplicateSelectedClip() {
  const source = getSelectedClip();
  if (!source) {
    setStatus("Select a clip to duplicate");
    return;
  }

  const duplicate = createClip({
    ...source,
    id: undefined,
    title: `${source.title} Copy`,
    start: getClipEnd(source),
  });

  state.clips.push(duplicate);
  resolveTrackConflicts(duplicate.track, duplicate.id);
  selectClip(duplicate.id);
  setStatus("Clip duplicated");
}

function deleteSelectedClip() {
  if (!state.selectedClipId) {
    setStatus("Select a clip to delete");
    return;
  }

  state.clips = state.clips.filter((clip) => clip.id !== state.selectedClipId);
  state.selectedClipId = state.clips[0] ? state.clips[0].id : null;

  if (state.selectedClipId) {
    populateClipForm(getSelectedClip());
  } else {
    populateClipForm(null);
  }

  refreshVideoWorkspace();
  setStatus("Clip deleted");
}

function bladeAtPlayhead() {
  const targetClip = getPreviewClipAtTime(state.scrubTime);
  if (!targetClip) {
    setStatus("Move the playhead onto a clip first");
    return;
  }

  const splitTime = state.snappingMode ? snapTime(state.scrubTime) : roundNumber(state.scrubTime);
  if (splitTime <= targetClip.start + 0.1 || splitTime >= getClipEnd(targetClip) - 0.1) {
    setStatus("Place the playhead inside the clip to blade it");
    return;
  }

  const originalEnd = getClipEnd(targetClip);
  const leftDuration = roundNumber(splitTime - targetClip.start);
  const rightDuration = roundNumber(originalEnd - splitTime);
  const baseTitle = targetClip.title.replace(/\s+[AB]$/, "");

  targetClip.title = `${baseTitle} A`;
  targetClip.duration = leftDuration;

  const rightClip = createClip({
    ...targetClip,
    id: undefined,
    title: `${baseTitle} B`,
    start: splitTime,
    duration: rightDuration,
  });

  state.clips.push(rightClip);
  resolveTrackConflicts(targetClip.track, rightClip.id);
  selectClip(rightClip.id);
  setStatus("Blade edit created");
}

function syncSelectedClipForm() {
  const clip = getSelectedClip();
  if (!clip) {
    return;
  }

  const updatedClip = normalizeClip({
    ...clip,
    ...getFormClipData(),
  });

  Object.assign(clip, updatedClip);
  clip.start = state.snappingMode ? snapTime(clip.start) : roundNumber(clip.start);
  clip.duration = Math.max(0.5, state.snappingMode ? snapTime(clip.duration) : roundNumber(clip.duration));
  resolveTrackConflicts(clip.track, clip.id);
  refreshVideoWorkspace();
}

function handleTimelinePointerMove(event) {
  if (!dragState) {
    return;
  }

  const clip = getClipById(dragState.clipId);
  if (!clip) {
    return;
  }

  const deltaTime = (event.clientX - dragState.startX) / state.timelineZoom;

  if (dragState.type === "move") {
    clip.start = Math.max(0, dragState.originalStart + deltaTime);
    if (state.snappingMode) {
      clip.start = snapTime(clip.start);
    }

    const lane = document.elementFromPoint(event.clientX, event.clientY);
    const laneNode = lane ? lane.closest(".timeline-lane") : null;
    if (laneNode && laneNode.dataset.trackId) {
      clip.track = laneNode.dataset.trackId;
    } else {
      clip.track = dragState.originalTrack;
    }
  }

  if (dragState.type === "trim-left") {
    const originalEnd = dragState.originalStart + dragState.originalDuration;
    let nextStart = Math.max(0, Math.min(originalEnd - 0.5, dragState.originalStart + deltaTime));
    if (state.snappingMode) {
      nextStart = snapTime(nextStart);
    }
    clip.start = nextStart;
    clip.duration = roundNumber(originalEnd - nextStart);
  }

  if (dragState.type === "trim-right") {
    let nextDuration = Math.max(0.5, dragState.originalDuration + deltaTime);
    if (state.snappingMode) {
      nextDuration = snapTime(nextDuration);
    }
    clip.duration = roundNumber(nextDuration);
  }

  clip.start = roundNumber(Math.max(0, clip.start));
  clip.duration = roundNumber(Math.max(0.5, clip.duration));
  resolveTrackConflicts(clip.track, clip.id);
  populateClipForm(clip);
  refreshVideoWorkspace();
}

function handleTimelinePointerUp() {
  if (!dragState) {
    return;
  }

  dragState = null;
  setStatus("Timeline updated");
}

function serializeProject() {
  return {
    version: 3,
    projectName: state.projectName,
    projectNotes: state.projectNotes,
    layers: state.layers,
    activeLayerId: state.activeLayerId,
    clips: state.clips,
    selectedClipId: state.selectedClipId,
    videoSettings: {
      magneticMode: state.magneticMode,
      snappingMode: state.snappingMode,
      timelineZoom: state.timelineZoom,
    },
  };
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function saveProject() {
  const payload = serializeProject();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slugify(state.projectName || "frameforge-project")}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
  setStatus("Project saved");
}

function loadProject(payload) {
  state.layers = payload.layers && payload.layers.length ? payload.layers : [createLayer()];
  state.activeLayerId = payload.activeLayerId || state.layers[0].id;
  state.clips = (payload.clips || []).map((clip) => normalizeClip(clip));
  state.selectedClipId = payload.selectedClipId || (state.clips[0] ? state.clips[0].id : null);
  state.projectName = payload.projectName || "My FrameForge Project";
  state.projectNotes = payload.projectNotes || "";
  state.magneticMode = payload.videoSettings ? payload.videoSettings.magneticMode !== false : true;
  state.snappingMode = payload.videoSettings ? payload.videoSettings.snappingMode !== false : true;
  state.timelineZoom = payload.videoSettings && payload.videoSettings.timelineZoom ? payload.videoSettings.timelineZoom : DEFAULT_TIMELINE_ZOOM;
  state.history = [];

  elements.projectName.value = state.projectName;
  elements.projectNotes.value = state.projectNotes;
  elements.timelineZoom.value = state.timelineZoom;

  renderLayers();
  redrawCanvas();
  updateLayerLabel();
  if (state.selectedClipId) {
    populateClipForm(getSelectedClip());
  } else {
    populateClipForm(null);
  }
  refreshVideoWorkspace();
  setScrubTime(0);
  setStatus("Project loaded");
}

function exportImage() {
  redrawCanvas();
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${slugify(state.projectName || "frameforge-artboard")}.png`;
  link.click();
  setStatus("PNG exported");
}

function seedDemoData() {
  state.layers = [createLayer("Layer 1"), createLayer("Highlights")];
  state.activeLayerId = state.layers[0].id;

  state.layers[0].strokes.push({
    tool: "brush",
    color: "#1f3044",
    size: 18,
    opacity: 0.25,
    points: [
      { x: 220, y: 560 },
      { x: 360, y: 340 },
      { x: 580, y: 280 },
      { x: 760, y: 390 },
      { x: 1020, y: 250 },
    ],
  });

  state.layers[1].strokes.push({
    tool: "brush",
    color: "#ff6b4a",
    size: 10,
    opacity: 0.85,
    points: [
      { x: 245, y: 540 },
      { x: 410, y: 300 },
      { x: 580, y: 260 },
      { x: 760, y: 340 },
      { x: 990, y: 230 },
    ],
  });

  state.clips = [
    createClip({
      title: "Cold Open",
      type: "story",
      track: "v1",
      color: "#ff8a3d",
      start: 0,
      duration: 5,
      transition: "cut",
      overlay: "Start wide, then tighten the emotional focus.",
      keywords: "intro, wide",
      source: "library",
    }),
    createClip({
      title: "Hero B-Roll",
      type: "broll",
      track: "v2",
      color: "#47d1ff",
      start: 2,
      duration: 3.5,
      transition: "dissolve",
      overlay: "Layer texture and motion over the first beat.",
      keywords: "cutaway, texture",
      source: "library",
    }),
    createClip({
      title: "Lower Third",
      type: "title",
      track: "v3",
      color: "#ff5c45",
      start: 3,
      duration: 2.5,
      transition: "dip",
      overlay: "Present the speaker name and role.",
      keywords: "title, typography",
      source: "library",
    }),
    createClip({
      title: "Music Bed",
      type: "audio",
      track: "a1",
      color: "#73e0a9",
      start: 0,
      duration: 10,
      transition: "cut",
      speed: 100,
      overlay: "A steady bed to glue the opening edit together.",
      keywords: "audio, score",
      source: "audio",
    }),
    createClip({
      title: "Resolution Beat",
      type: "story",
      track: "v1",
      color: "#f84aa7",
      start: 8,
      duration: 4,
      transition: "wipe",
      speed: 120,
      overlay: "Finish with a crisp montage punch and a clean landing.",
      keywords: "montage, finale",
      source: "paint",
      visual: captureCanvasVisual(),
    }),
  ];

  state.selectedClipId = state.clips[0].id;
}

function init() {
  renderTrackOptions();
  renderMediaLibrary();
  seedDemoData();

  renderLayers();
  redrawCanvas();
  updateLayerLabel();
  populateClipForm(getSelectedClip());
  refreshVideoWorkspace();
  setScrubTime(0);
  selectTab(state.activeTab);

  elements.tabButtons.forEach((button) => {
    button.addEventListener("click", () => selectTab(button.dataset.tab));
  });

  elements.toolButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.tool = button.dataset.tool;
      elements.toolButtons.forEach((item) => item.classList.toggle("active", item === button));
      setStatus(button.dataset.tool === "brush" ? "Brush selected" : "Eraser selected");
    });
  });

  elements.brushColor.addEventListener("input", (event) => {
    state.brushColor = event.target.value;
  });

  elements.brushSize.addEventListener("input", (event) => {
    state.brushSize = Number(event.target.value);
    elements.brushSizeLabel.textContent = `${state.brushSize} px`;
  });

  elements.brushOpacity.addEventListener("input", (event) => {
    state.brushOpacity = Number(event.target.value);
    elements.brushOpacityLabel.textContent = `${Math.round(state.brushOpacity * 100)}%`;
  });

  canvas.addEventListener("pointerdown", beginStroke);
  canvas.addEventListener("pointermove", continueStroke);
  window.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointerleave", endStroke);

  elements.addLayerBtn.addEventListener("click", () => {
    snapshotHistory();
    const layer = createLayer();
    state.layers.unshift(layer);
    state.activeLayerId = layer.id;
    renderLayers();
    updateLayerLabel();
    redrawCanvas();
    setStatus("Layer added");
  });

  elements.undoBtn.addEventListener("click", undo);

  elements.clearLayerBtn.addEventListener("click", () => {
    const activeLayer = getActiveLayer();
    if (!activeLayer) {
      return;
    }

    snapshotHistory();
    activeLayer.strokes = [];
    renderLayers();
    redrawCanvas();
    setStatus("Layer cleared");
  });

  elements.exportImageBtn.addEventListener("click", exportImage);
  elements.captureCanvasClipBtn.addEventListener("click", captureCanvasToTimeline);
  elements.applyCanvasToClipBtn.addEventListener("click", applyCanvasToSelectedClip);

  elements.addClipBtn.addEventListener("click", insertClipFromForm);
  elements.bladeClipBtn.addEventListener("click", bladeAtPlayhead);
  elements.bladeClipBtnStage.addEventListener("click", bladeAtPlayhead);
  elements.duplicateClipBtn.addEventListener("click", duplicateSelectedClip);
  elements.deleteClipBtn.addEventListener("click", deleteSelectedClip);
  elements.playPauseBtn.addEventListener("click", togglePlayback);
  elements.jumpBackBtn.addEventListener("click", () => setScrubTime(state.scrubTime - 1));
  elements.jumpForwardBtn.addEventListener("click", () => setScrubTime(state.scrubTime + 1));

  elements.timelineScrubber.addEventListener("input", (event) => {
    setScrubTime(Number(event.target.value));
  });

  elements.timelineZoom.addEventListener("input", (event) => {
    state.timelineZoom = Number(event.target.value);
    refreshVideoWorkspace();
  });

  [
    elements.clipTitle,
    elements.clipType,
    elements.clipTrack,
    elements.clipColor,
    elements.clipStart,
    elements.clipDuration,
    elements.clipTransition,
    elements.clipSpeed,
    elements.clipKeywords,
    elements.clipOverlay,
  ].forEach((input) => {
    input.addEventListener("input", syncSelectedClipForm);
  });

  elements.magneticMode.addEventListener("input", (event) => {
    state.magneticMode = event.target.checked;
    if (state.magneticMode) {
      TRACKS.forEach((track) => resolveTrackConflicts(track.id));
    }
    refreshVideoWorkspace();
  });

  elements.snappingMode.addEventListener("input", (event) => {
    state.snappingMode = event.target.checked;
    if (state.snappingMode) {
      state.clips.forEach((clip) => {
        clip.start = snapTime(clip.start);
        clip.duration = Math.max(0.5, snapTime(clip.duration));
      });
      TRACKS.forEach((track) => resolveTrackConflicts(track.id));
    }
    refreshVideoWorkspace();
  });

  window.addEventListener("pointermove", handleTimelinePointerMove);
  window.addEventListener("pointerup", handleTimelinePointerUp);

  elements.projectName.addEventListener("input", (event) => {
    state.projectName = event.target.value;
  });

  elements.projectNotes.addEventListener("input", (event) => {
    state.projectNotes = event.target.value;
  });

  elements.saveProjectBtn.addEventListener("click", saveProject);
  elements.loadProjectBtn.addEventListener("click", () => elements.fileLoader.click());
  elements.fileLoader.addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) {
      return;
    }

    const text = await file.text();
    try {
      loadProject(JSON.parse(text));
    } catch (error) {
      setStatus("Invalid project file");
    } finally {
      event.target.value = "";
    }
  });

  const autosave = [STORAGE_KEY, ...LEGACY_STORAGE_KEYS]
    .map((key) => localStorage.getItem(key))
    .find((value) => Boolean(value));
  if (autosave) {
    try {
      loadProject(JSON.parse(autosave));
      setStatus("Restored autosave");
    } catch (error) {
      setStatus("Ready");
    }
  }

  if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      setStatus("Ready");
    });
  }
}

init();
