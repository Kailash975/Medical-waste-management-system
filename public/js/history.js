const els = {
  connectionDot: document.getElementById('connectionDot'),
  connectionLabel: document.getElementById('connectionLabel'),
  historyTableBody: document.getElementById('historyTableBody'),
  statusFilter: document.getElementById('statusFilter')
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

function setConnected(isConnected) {
  els.connectionDot.className = `dot ${isConnected ? 'dot--online' : 'dot--offline'}`;
  els.connectionLabel.textContent = isConnected ? 'System online' : 'Connection lost';
}

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function renderRows(collections) {
  if (!collections || collections.length === 0) {
    els.historyTableBody.innerHTML = '<tr class="empty-row"><td colspan="10">No collections match this filter.</td></tr>';
    return;
  }

  els.historyTableBody.innerHTML = collections
    .map((c) => {
      const badgeClass = STATUS_BADGE_CLASS[c.status] || 'badge--neutral';
      return `
        <tr>
          <td class="mono">${c.missionCode || '—'}</td>
          <td>${c.location}</td>
          <td>${c.station}</td>
          <td>${c.wasteType || '—'}</td>
          <td>${c.category || '—'}</td>
          <td>${c.weight ? `${c.weight} kg` : '—'}</td>
          <td class="mono">${c.robotId}</td>
          <td>${formatDateTime(c.requestedAt)}</td>
          <td>${formatDateTime(c.completedAt)}</td>
          <td><span class="badge ${badgeClass}">${c.status.replace(/_/g, ' ')}</span></td>
        </tr>
      `;
    })
    .join('');
}

async function loadHistory() {
  try {
    const status = els.statusFilter.value;
    const query = status ? `?status=${encodeURIComponent(status)}&limit=200` : '?limit=200';
    const res = await fetch(`/api/collections${query}`);
    if (!res.ok) throw new Error('Unable to load history.');
    const data = await res.json();

    setConnected(true);
    renderRows(data.collections);
  } catch (err) {
    setConnected(false);
    els.historyTableBody.innerHTML = '<tr class="empty-row"><td colspan="10">Unable to reach the server.</td></tr>';
  }
}

els.statusFilter.addEventListener('change', loadHistory);

loadHistory();
setInterval(loadHistory, 5000);
