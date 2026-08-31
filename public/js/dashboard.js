const REFRESH_INTERVAL_MS = 4000;

const els = {
  connectionDot: document.getElementById('connectionDot'),
  connectionLabel: document.getElementById('connectionLabel'),
  dashboardError: document.getElementById('dashboardError'),
  robotCard: document.getElementById('robotCard'),
  statTotal: document.getElementById('statTotal'),
  statToday: document.getElementById('statToday'),
  statPending: document.getElementById('statPending'),
  statWeight: document.getElementById('statWeight'),
  recentTableBody: document.getElementById('recentTableBody'),
  categoryBreakdown: document.getElementById('categoryBreakdown'),
  requestForm: document.getElementById('requestForm'),
  requestError: document.getElementById('requestError'),
  requestBtn: document.getElementById('requestBtn'),
  locationSelect: document.getElementById('locationSelect'),
  stationSelect: document.getElementById('stationSelect')
};

const CATEGORY_COLORS = {
  Red: '#d64545',
  Yellow: '#d9a62a',
  White: '#c9c7b8',
  Blue: '#3c7dd9'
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

function batteryFillClass(battery) {
  if (battery <= 20) return 'is-low';
  if (battery <= 50) return 'is-medium';
  return '';
}

function formatTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderRobot(robot) {
  if (!robot) {
    els.robotCard.innerHTML = '<p class="text-muted mb-0">No robot registered yet.</p>';
    return;
  }

  els.robotCard.innerHTML = `
    <div class="robot-card">
      <div class="robot-card__avatar">${robot.robotId}</div>
      <div class="robot-card__body">
        <div class="flex flex--between">
          <div class="robot-card__id">Robot ${robot.robotId}</div>
          <span class="badge ${robot.status === 'ACTIVE' ? 'badge--success' : robot.status === 'BUSY' ? 'badge--info' : 'badge--neutral'}">${robot.status}</span>
        </div>
        <div class="robot-card__meta">
          <div>
            <div class="robot-meta-item__label">Location</div>
            <div class="robot-meta-item__value">${robot.currentLocation}</div>
          </div>
          <div>
            <div class="robot-meta-item__label">Mission</div>
            <div class="robot-meta-item__value">${robot.currentMission ? 'Waste Collection' : 'Idle'}</div>
          </div>
          <div style="grid-column: span 2;">
            <div class="robot-meta-item__label">Battery — ${robot.battery}%</div>
            <div class="battery-bar">
              <div class="battery-bar__fill ${batteryFillClass(robot.battery)}" style="width:${robot.battery}%"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderStats(stats) {
  els.statTotal.textContent = stats.totalCollections;
  els.statToday.textContent = stats.collectedToday;
  els.statPending.textContent = stats.pending;
  els.statWeight.innerHTML = `${stats.totalWasteKg} <small>kg</small>`;

  const categories = Object.entries(stats.wasteByCategory || {});
  if (categories.length === 0) {
    els.categoryBreakdown.innerHTML = '<p class="text-muted mb-0">No completed collections yet.</p>';
    return;
  }
  const max = Math.max(...categories.map(([, count]) => count), 1);
  els.categoryBreakdown.innerHTML = categories
    .map(([category, count]) => {
      const color = CATEGORY_COLORS[category] || '#999';
      const pct = Math.round((count / max) * 100);
      return `
        <div class="category-row">
          <span class="category-row__swatch" style="background:${color}"></span>
          <span class="category-row__label">${category}</span>
          <span class="category-row__track"><span class="category-row__fill" style="width:${pct}%; background:${color}"></span></span>
          <span class="category-row__count">${count}</span>
        </div>
      `;
    })
    .join('');
}

function renderRecent(collections) {
  if (!collections || collections.length === 0) {
    els.recentTableBody.innerHTML = '<tr class="empty-row"><td colspan="7">No collections yet. Request one to get started.</td></tr>';
    return;
  }

  els.recentTableBody.innerHTML = collections
    .map((c) => {
      const badgeClass = STATUS_BADGE_CLASS[c.status] || 'badge--neutral';
      return `
        <tr>
          <td class="mono">${c.missionCode || '—'}</td>
          <td>${c.location}</td>
          <td>${c.wasteType || '—'}</td>
          <td>${c.category || '—'}</td>
          <td class="mono">${c.robotId}</td>
          <td>${formatTime(c.completedAt || c.requestedAt)}</td>
          <td><span class="badge ${badgeClass}">${c.status.replace(/_/g, ' ')}</span></td>
        </tr>
      `;
    })
    .join('');
}

async function loadDashboard() {
  try {
    const res = await fetch('/api/dashboard');
    if (!res.ok) throw new Error('Dashboard request failed.');
    const data = await res.json();

    setConnected(true);
    showError(els.dashboardError, null);

    renderRobot(data.robots && data.robots[0]);
    renderStats(data.stats);
    renderRecent(data.recentCollections);
  } catch (err) {
    setConnected(false);
    showError(els.dashboardError, 'Unable to reach the server. Check that the backend and MongoDB are running.');
  }
}

els.requestForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  showError(els.requestError, null);
  els.requestBtn.disabled = true;
  els.requestBtn.textContent = 'Dispatching…';

  try {
    const res = await fetch('/api/collections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        location: els.locationSelect.value,
        station: els.stationSelect.value
      })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Unable to dispatch robot. Please try again.');
    }

    window.location.href = `/robot-mission.html?id=${data.collection._id}`;
  } catch (err) {
    showError(els.requestError, err.message);
    els.requestBtn.disabled = false;
    els.requestBtn.textContent = 'Request Collection';
  }
});

loadDashboard();
setInterval(loadDashboard, REFRESH_INTERVAL_MS);
