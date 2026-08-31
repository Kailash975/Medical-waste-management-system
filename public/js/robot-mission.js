const POLL_INTERVAL_MS = 1000;

const params = new URLSearchParams(window.location.search);
const collectionId = params.get('id');

const els = {
  noMissionState: document.getElementById('noMissionState'),
  missionState: document.getElementById('missionState'),
  connectionDot: document.getElementById('connectionDot'),
  connectionLabel: document.getElementById('connectionLabel'),
  missionError: document.getElementById('missionError'),
  missionIdLabel: document.getElementById('missionIdLabel'),
  missionCode: document.getElementById('missionCode'),
  statusBadge: document.getElementById('statusBadge'),
  statusHeadline: document.getElementById('statusHeadline'),
  metaRobotId: document.getElementById('metaRobotId'),
  metaBattery: document.getElementById('metaBattery'),
  metaLocation: document.getElementById('metaLocation'),
  metaDestination: document.getElementById('metaDestination'),
  progressSteps: document.getElementById('progressSteps'),
  floorMap: document.getElementById('floorMap'),
  uploadCard: document.getElementById('uploadCard'),
  uploadZone: document.getElementById('uploadZone'),
  uploadPreview: document.getElementById('uploadPreview'),
  uploadPrompt: document.getElementById('uploadPrompt'),
  wasteImageInput: document.getElementById('wasteImageInput'),
  analyzeBtn: document.getElementById('analyzeBtn'),
  uploadError: document.getElementById('uploadError'),
  analyzingCard: document.getElementById('analyzingCard'),
  resultCard: document.getElementById('resultCard'),
  resultSwatch: document.getElementById('resultSwatch'),
  resultType: document.getElementById('resultType'),
  resultDetail: document.getElementById('resultDetail'),
  segregatingCard: document.getElementById('segregatingCard'),
  wastePacket: document.getElementById('wastePacket'),
  sortingLabel: document.getElementById('sortingLabel'),
  completeCard: document.getElementById('completeCard'),
  completionSummary: document.getElementById('completionSummary')
};

// --- Hospital floor map layout (percentages of the map container) ---
const ROOMS = {
  Entrance: { left: 4, top: 78, width: 16, height: 16, anchor: { x: 12, y: 86 } },
  Corridor: { left: 24, top: 78, width: 40, height: 16, anchor: { x: 44, y: 86 } },
  ICU: { left: 24, top: 8, width: 20, height: 20, anchor: { x: 34, y: 28 } },
  Lab: { left: 50, top: 8, width: 18, height: 20, anchor: { x: 59, y: 28 } },
  OT: { left: 72, top: 40, width: 22, height: 20, anchor: { x: 83, y: 60 } },
  Pharmacy: { left: 68, top: 78, width: 20, height: 16, anchor: { x: 78, y: 86 } },
  'Ward-A': { left: 72, top: 8, width: 20, height: 20, anchor: { x: 82, y: 28 } },
  'Waste Disposal': { left: 4, top: 8, width: 16, height: 20, anchor: { x: 12, y: 28 } }
};

const STATUS_LABELS = {
  REQUESTED: 'Request received',
  DISPATCHED: 'Robot dispatched',
  TRAVELLING: 'Robot travelling to destination…',
  ARRIVED: 'Robot arrived at station',
  WAITING_FOR_IMAGE: 'Waiting for waste image',
  ANALYZING: 'Analyzing waste image…',
  CLASSIFIED: 'Waste classified',
  SEGREGATING: 'Segregating waste…',
  COMPLETED: 'Collection completed',
  FAILED: 'Mission failed'
};

const STATUS_BADGE_CLASS = {
  REQUESTED: 'badge--neutral',
  DISPATCHED: 'badge--info',
  TRAVELLING: 'badge--info',
  ARRIVED: 'badge--info',
  WAITING_FOR_IMAGE: 'badge--warning',
  ANALYZING: 'badge--warning',
  CLASSIFIED: 'badge--warning',
  SEGREGATING: 'badge--warning',
  COMPLETED: 'badge--success',
  FAILED: 'badge--danger'
};

const PROGRESS_STEPS = [
  { key: 'REQUESTED', label: 'Request received' },
  { key: 'DISPATCHED', label: 'Robot dispatched' },
  { key: 'TRAVELLING', label: 'Travelling' },
  { key: 'ARRIVED', label: 'Arrived' },
  { key: 'WAITING_FOR_IMAGE', label: 'Waste analysis' },
  { key: 'SEGREGATING', label: 'Segregation' },
  { key: 'COMPLETED', label: 'Completed' }
];

const STATUS_TO_STEP = {
  REQUESTED: 0,
  DISPATCHED: 1,
  TRAVELLING: 2,
  ARRIVED: 3,
  WAITING_FOR_IMAGE: 4,
  ANALYZING: 4,
  CLASSIFIED: 4,
  SEGREGATING: 5,
  COMPLETED: 6
};

const CATEGORY_COLORS = {
  Red: '#d64545',
  Yellow: '#d9a62a',
  White: '#c9c7b8',
  Blue: '#3c7dd9'
};

let selectedImageDataUrl = null;
let selectedImageFilename = null;
let hasAnimatedSegregation = false;
let lastKnownStatus = null;
let pollTimer = null;

function showError(el, message) {
  if (!message) {
    el.classList.remove('is-visible');
    el.textContent = '';
    return;
  }
  el.textContent = message;
  el.classList.add('is-visible');
}

function setConnected(isConnected) {
  els.connectionDot.className = `dot ${isConnected ? 'dot--online' : 'dot--offline'}`;
  els.connectionLabel.textContent = isConnected ? 'System online' : 'Connection lost';
}

// --- Floor map rendering ---

function buildFloorMap() {
  els.floorMap.innerHTML = '';

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.style.position = 'absolute';
  svg.style.inset = '0';
  svg.style.width = '100%';
  svg.style.height = '100%';
  svg.id = 'floorMapSvg';
  els.floorMap.appendChild(svg);

  Object.entries(ROOMS).forEach(([name, room]) => {
    const div = document.createElement('div');
    div.className = 'room';
    div.dataset.room = name;
    div.style.left = `${room.left}%`;
    div.style.top = `${room.top}%`;
    div.style.width = `${room.width}%`;
    div.style.height = `${room.height}%`;
    div.textContent = name;
    els.floorMap.appendChild(div);
  });

  const marker = document.createElement('div');
  marker.className = 'robot-marker';
  marker.id = 'robotMarker';
  marker.textContent = 'R';
  marker.style.left = `${ROOMS.Entrance.anchor.x}%`;
  marker.style.top = `${ROOMS.Entrance.anchor.y}%`;
  els.floorMap.appendChild(marker);
}

function drawPathLines(destinationKey, progress, isMoving) {
  const svg = document.getElementById('floorMapSvg');
  if (!svg) return;
  svg.innerHTML = '';

  const start = ROOMS.Entrance.anchor;
  const mid = ROOMS.Corridor.anchor;
  const end = (ROOMS[destinationKey] || ROOMS.ICU).anchor;

  const svgNs = 'http://www.w3.org/2000/svg';

  const seg1 = document.createElementNS(svgNs, 'line');
  seg1.setAttribute('x1', start.x);
  seg1.setAttribute('y1', start.y);
  seg1.setAttribute('x2', mid.x);
  seg1.setAttribute('y2', mid.y);
  seg1.setAttribute('class', `corridor-path ${progress > 0 ? 'is-travelled' : ''}`);
  svg.appendChild(seg1);

  const seg2 = document.createElementNS(svgNs, 'line');
  seg2.setAttribute('x1', mid.x);
  seg2.setAttribute('y1', mid.y);
  seg2.setAttribute('x2', end.x);
  seg2.setAttribute('y2', end.y);
  seg2.setAttribute('class', `corridor-path ${progress >= 50 ? 'is-travelled' : ''}`);
  svg.appendChild(seg2);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function updateRobotPosition(collection) {
  const marker = document.getElementById('robotMarker');
  if (!marker) return;

  const destinationKey = ROOMS[collection.location] ? collection.location : 'ICU';
  const start = ROOMS.Entrance.anchor;
  const mid = ROOMS.Corridor.anchor;
  const end = ROOMS[destinationKey].anchor;

  let x;
  let y;
  const progress = collection.progress || 0;

  if (collection.status === 'REQUESTED' || collection.status === 'DISPATCHED') {
    x = start.x;
    y = start.y;
  } else if (collection.status === 'TRAVELLING') {
    if (progress <= 50) {
      const t = progress / 50;
      x = lerp(start.x, mid.x, t);
      y = lerp(start.y, mid.y, t);
    } else {
      const t = (progress - 50) / 50;
      x = lerp(mid.x, end.x, t);
      y = lerp(mid.y, end.y, t);
    }
  } else if (collection.status === 'COMPLETED') {
    x = ROOMS['Waste Disposal'].anchor.x;
    y = ROOMS['Waste Disposal'].anchor.y;
  } else {
    // ARRIVED, WAITING_FOR_IMAGE, ANALYZING, CLASSIFIED, SEGREGATING
    x = end.x;
    y = end.y;
  }

  marker.style.left = `${x}%`;
  marker.style.top = `${y}%`;
  marker.classList.toggle('is-moving', collection.status === 'TRAVELLING');

  drawPathLines(destinationKey, collection.status === 'TRAVELLING' ? progress : (progress >= 0 && collection.status !== 'REQUESTED' && collection.status !== 'DISPATCHED' ? 100 : 0), collection.status === 'TRAVELLING');

  document.querySelectorAll('.room').forEach((roomEl) => {
    const isDestination = roomEl.dataset.room === destinationKey && collection.status !== 'COMPLETED';
    const isDisposal = roomEl.dataset.room === 'Waste Disposal' && collection.status === 'COMPLETED';
    roomEl.classList.toggle('is-active-destination', isDestination || isDisposal);
  });
}

// --- Progress checklist ---

function renderProgressSteps(collection) {
  const currentStep = collection.status === 'FAILED'
    ? (STATUS_TO_STEP[lastKnownStatus] ?? 0)
    : STATUS_TO_STEP[collection.status] ?? 0;
  const isComplete = collection.status === 'COMPLETED';

  els.progressSteps.innerHTML = PROGRESS_STEPS
    .map((step, idx) => {
      let state = '';
      if (isComplete || idx < currentStep) state = 'is-complete';
      else if (idx === currentStep) state = 'is-active';

      const marker = state === 'is-complete' ? '✓' : idx + 1;
      return `
        <li class="progress-step ${state}">
          <div class="progress-step__marker">${marker}</div>
          <div class="progress-step__label">${step.label}</div>
        </li>
      `;
    })
    .join('');
}

// --- Section visibility per state ---

function updateSectionsForStatus(collection) {
  const status = collection.status;

  els.uploadCard.style.display = status === 'WAITING_FOR_IMAGE' ? 'block' : 'none';
  els.analyzingCard.style.display = status === 'ANALYZING' ? 'block' : 'none';
  els.resultCard.style.display = ['CLASSIFIED', 'SEGREGATING', 'COMPLETED'].includes(status) ? 'block' : 'none';
  els.segregatingCard.style.display = ['SEGREGATING', 'COMPLETED'].includes(status) ? 'block' : 'none';
  els.completeCard.style.display = status === 'COMPLETED' ? 'block' : 'none';

  if (['CLASSIFIED', 'SEGREGATING', 'COMPLETED'].includes(status) && collection.wasteType) {
    const color = CATEGORY_COLORS[collection.category] || '#999';
    els.resultSwatch.style.background = color;
    els.resultType.textContent = collection.wasteType;
    els.resultDetail.textContent = `${collection.category} category · ${collection.confidence}% confidence · ${collection.destinationCompartment}`;
  }

  if (status === 'SEGREGATING' && !hasAnimatedSegregation) {
    hasAnimatedSegregation = true;
    document.querySelectorAll('.compartment').forEach((c) => {
      c.classList.toggle('is-target', c.dataset.category === collection.category);
    });
    els.wastePacket.style.background = CATEGORY_COLORS[collection.category] || '#999';
    els.wastePacket.classList.remove('is-dropping');
    // Force reflow so the animation can be re-triggered.
    void els.wastePacket.offsetWidth;
    els.wastePacket.classList.add('is-dropping');
    els.sortingLabel.textContent = `Sorting into ${collection.destinationCompartment}…`;
  }

  if (status === 'COMPLETED') {
    els.sortingLabel.textContent = `✓ Waste deposited in ${collection.destinationCompartment}`;
    els.completionSummary.textContent =
      `${collection.wasteType} (${collection.category} category) collected from ${collection.location} ` +
      `and logged as mission ${collection.missionCode}.`;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = setInterval(pollMission, POLL_INTERVAL_MS * 3); // slow down once done
    }
  }

  if (status === 'FAILED') {
    showError(els.missionError, collection.errorMessage || 'This mission could not be completed.');
  } else {
    showError(els.missionError, null);
  }
}

// --- Header / meta rendering ---

function renderHeader(collection, robot) {
  els.missionIdLabel.textContent = `Mission ${collection.missionCode}`;
  els.missionCode.textContent = `Mission ${collection.missionCode} · ${collection.location} / ${collection.station}`;
  els.statusBadge.className = `badge ${STATUS_BADGE_CLASS[collection.status] || 'badge--neutral'}`;
  els.statusBadge.textContent = collection.status.replace(/_/g, ' ');
  els.statusHeadline.textContent = STATUS_LABELS[collection.status] || collection.status;

  els.metaRobotId.textContent = collection.robotId;
  els.metaBattery.textContent = robot ? `${robot.battery}%` : '—';
  els.metaLocation.textContent = robot ? robot.currentLocation : '—';
  els.metaDestination.textContent = `${collection.location} (${collection.station})`;
}

// --- Upload handling ---

els.wasteImageInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    selectedImageDataUrl = reader.result;
    selectedImageFilename = file.name;
    els.uploadPreview.src = selectedImageDataUrl;
    els.uploadPreview.classList.add('is-visible');
    els.uploadPrompt.style.display = 'none';
    els.analyzeBtn.disabled = false;
    showError(els.uploadError, null);
  };
  reader.readAsDataURL(file);
});

els.analyzeBtn.addEventListener('click', async () => {
  if (!selectedImageDataUrl) {
    showError(els.uploadError, 'Please upload a waste image.');
    return;
  }

  els.analyzeBtn.disabled = true;
  els.analyzeBtn.textContent = 'Analyzing…';

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        collectionId,
        image: selectedImageDataUrl,
        filename: selectedImageFilename
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unable to classify waste. Please retry.');

    // The next poll tick will pick up CLASSIFIED / SEGREGATING state and
    // render the result + animation from the database, not from this
    // response directly - keeping a single source of truth.
  } catch (err) {
    showError(els.uploadError, err.message);
    els.analyzeBtn.disabled = false;
    els.analyzeBtn.textContent = 'Analyze Waste';
  }
});

// --- Polling loop ---

async function pollMission() {
  try {
    const res = await fetch(`/api/collections/${collectionId}`);
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Mission not found.');

    setConnected(true);
    const { collection, robot } = data;

    renderHeader(collection, robot);
    renderProgressSteps(collection);
    updateRobotPosition(collection);
    updateSectionsForStatus(collection);

    lastKnownStatus = collection.status;
  } catch (err) {
    setConnected(false);
    showError(els.missionError, 'Unable to reach the server. Check that the backend and MongoDB are running.');
  }
}

// --- Init ---

if (!collectionId) {
  els.noMissionState.style.display = 'block';
  els.missionState.style.display = 'none';
} else {
  els.noMissionState.style.display = 'none';
  els.missionState.style.display = 'block';
  buildFloorMap();
  pollMission();
  pollTimer = setInterval(pollMission, POLL_INTERVAL_MS);
}
