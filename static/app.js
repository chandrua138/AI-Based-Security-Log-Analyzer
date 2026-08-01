const state = {
  results: [],
  selectedFile: null,
  chart: null,
  theme: localStorage.getItem('threatlens-theme') || 'dark'
};

const elements = {
  dropzone: document.getElementById('dropzone'),
  fileInput: document.getElementById('file-input'),
  selectedFile: document.getElementById('selected-file'),
  progressFill: document.getElementById('progress-fill'),
  progressLabel: document.getElementById('progress-label'),
  analyzeBtn: document.getElementById('analyze-btn'),
  heroAnalyzeBtn: document.getElementById('hero-analyze'),
  trainBtn: document.getElementById('train-btn'),
  heroTrainBtn: document.getElementById('hero-train'),
  resultsBody: document.getElementById('results-body'),
  timeline: document.getElementById('timeline'),
  incidentFeed: document.getElementById('incident-feed'),
  summaryValues: {
    total: document.getElementById('stat-total'),
    safe: document.getElementById('stat-safe'),
    warning: document.getElementById('stat-warning'),
    critical: document.getElementById('stat-critical')
  },
  heroSignal: document.getElementById('hero-signal'),
  searchInput: document.getElementById('search-input'),
  severityFilter: document.getElementById('severity-filter'),
  sortFilter: document.getElementById('sort-filter'),
  settingsPanel: document.getElementById('settings-panel'),
  settingsOverlay: document.getElementById('settings-overlay'),
  toggleSettings: document.getElementById('toggle-settings'),
  closeSettings: document.getElementById('close-settings'),
  themeToggle: document.getElementById('theme-toggle'),
  themeLabel: document.getElementById('theme-label'),
  refreshBtn: document.getElementById('refresh-btn')
};

function showToast(message, type = 'info') {
  const container = document.querySelector('.toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('show');
  }, 10);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 250);
  }, 2800);
}

function setProgress(value, label) {
  elements.progressFill.style.width = `${value}%`;
  elements.progressLabel.textContent = label;
}

function setLoading(isLoading) {
  const buttons = [elements.analyzeBtn, elements.heroAnalyzeBtn, elements.trainBtn, elements.heroTrainBtn];
  buttons.forEach((button) => {
    button.disabled = isLoading;
    button.classList.toggle('loading', isLoading);
  });
}

function computeDerivedSummary(results) {
  const total = results.length;
  const safe = results.filter((item) => item.label !== 'suspicious').length;
  const warning = results.filter(
    (item) => item.label === 'suspicious' && ['low', 'medium'].includes(String(item.severity || '').toLowerCase())
  ).length;
  const critical = results.filter(
    (item) => item.label === 'suspicious' && String(item.severity || '').toLowerCase() === 'high'
  ).length;

  return { total, safe, warning, critical };
}

function updateSummary(summary) {
  const derived = computeDerivedSummary(state.results);
  elements.summaryValues.total.textContent = derived.total;
  elements.summaryValues.safe.textContent = derived.safe;
  elements.summaryValues.warning.textContent = derived.warning;
  elements.summaryValues.critical.textContent = derived.critical;

  const heroSignal = derived.total ? Math.round((derived.critical / derived.total) * 100) : 0;
  elements.heroSignal.textContent = `${heroSignal}%`;

  if (summary && typeof summary.total === 'number') {
    elements.summaryValues.total.textContent = summary.total;
    elements.summaryValues.safe.textContent = summary.normal || derived.safe;
  }
}

function renderTimeline() {
  const suspicious = state.results.filter((item) => item.label === 'suspicious').slice(0, 5);
  if (!suspicious.length) {
    elements.timeline.innerHTML = '<li class="empty-item">No critical events yet. Your environment looks calm.</li>';
    return;
  }

  elements.timeline.innerHTML = suspicious
    .map((item) => {
      const time = item.timestamp || 'Unknown time';
      return `<li><div class="timeline-badge"></div><div><strong>${item.source || 'System'}</strong><p>${item.message || 'No message available'}</p><span>${time}</span></div></li>`;
    })
    .join('');
}

function renderIncidents() {
  const incidents = state.results.filter((item) => item.label === 'suspicious');

  if (!incidents.length) {
    elements.incidentFeed.innerHTML = '<div class="empty-item">No active incidents. The environment appears stable.</div>';
    return;
  }

  elements.incidentFeed.innerHTML = incidents
    .slice(0, 6)
    .map((item) => {
      const severity = String(item.severity || 'low').toLowerCase();
      const statusClass = severity === 'high' ? 'critical' : 'normal';
      const title = severity === 'high' ? 'Critical escalation' : 'Suspicious behavior';
      return `
        <article class="incident-card">
          <div class="incident-status ${statusClass}">● ${title}</div>
          <h4>${item.source || 'Unknown source'}</h4>
          <p>${item.message || 'No message available'}</p>
          <div class="incident-meta">
            <span>${item.timestamp || 'Unknown time'}</span>
            <span>${item.severity || 'low'}</span>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderResults() {
  const searchText = elements.searchInput.value.trim().toLowerCase();
  const severityFilter = elements.severityFilter.value;
  const sortOrder = elements.sortFilter.value;

  let filtered = [...state.results];

  if (searchText) {
    filtered = filtered.filter((item) => `${item.message} ${item.source}`.toLowerCase().includes(searchText));
  }

  if (severityFilter !== 'all') {
    filtered = filtered.filter((item) => String(item.severity || '').toLowerCase() === severityFilter);
  }

  if (sortOrder === 'severity') {
    filtered.sort((a, b) => String(b.severity || '').localeCompare(String(a.severity || '')));
  } else if (sortOrder === 'time') {
    filtered.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  } else if (sortOrder === 'label') {
    filtered.sort((a, b) => String(a.label || '').localeCompare(String(b.label || '')));
  }

  if (!filtered.length) {
    elements.resultsBody.innerHTML = '<tr><td colspan="4" class="empty-row">No logs match your current filter.</td></tr>';
    return;
  }

  elements.resultsBody.innerHTML = filtered
    .map((item) => {
      const severityClass = String(item.severity || '').toLowerCase();
      const labelClass = item.label === 'suspicious' ? 'danger' : 'safe';
      return `
        <tr>
          <td><span class="pill ${labelClass}">${item.label || 'normal'}</span></td>
          <td>${item.source || 'Unknown'}</td>
          <td><span class="pill severity ${severityClass}">${item.severity || 'low'}</span></td>
          <td>${item.message || 'No message available'}</td>
        </tr>
      `;
    })
    .join('');
}

function initializeChart() {
  const ctx = document.getElementById('threatChart');
  if (!ctx) return;

  const safeCount = state.results.filter((item) => item.label !== 'suspicious').length;
  const suspiciousCount = state.results.filter((item) => item.label === 'suspicious').length;

  state.chart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Safe', 'Suspicious'],
      datasets: [
        {
          data: [safeCount, suspiciousCount],
          backgroundColor: ['#4ade80', '#f97316'],
          borderColor: ['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.12)'],
          borderWidth: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#e2e8f0' } }
      }
    }
  });
}

function updateChart() {
  if (!state.chart) {
    initializeChart();
    return;
  }

  const safeCount = state.results.filter((item) => item.label !== 'suspicious').length;
  const suspiciousCount = state.results.filter((item) => item.label === 'suspicious').length;
  state.chart.data.datasets[0].data = [safeCount, suspiciousCount];
  state.chart.update();
}

async function analyzeLogs() {
  setLoading(true);
  setProgress(20, 'Preparing upload');

  const formData = new FormData();
  if (state.selectedFile) {
    formData.append('file', state.selectedFile);
  }

  try {
    setProgress(50, 'Analyzing logs');
    const response = await fetch('/analyze', { method: 'POST', body: formData });
    const data = await response.json();

    state.results = data.results || [];
    updateSummary(data.summary || {});
    renderTimeline();
    renderIncidents();
    renderResults();
    updateChart();
    setProgress(100, 'Analysis complete');
    showToast('Log analysis completed successfully', 'success');
  } catch (error) {
    console.error(error);
    setProgress(0, 'Analysis failed');
    showToast('Unable to analyze logs right now', 'error');
  } finally {
    setLoading(false);
  }
}

async function trainModel() {
  setLoading(true);
  try {
    const response = await fetch('/train');
    const data = await response.json();
    showToast(`Model trained and saved to ${data.saved_to}`, 'success');
  } catch (error) {
    console.error(error);
    showToast('Training failed', 'error');
  } finally {
    setLoading(false);
  }
}

function exportCsv() {
  if (!state.results.length) {
    showToast('No logs available to export', 'error');
    return;
  }

  const rows = state.results.map((item) => [
    item.timestamp || '',
    item.source || '',
    item.severity || '',
    item.label || '',
    item.message || ''
  ]);
  const csv = [['timestamp', 'source', 'severity', 'label', 'message'], ...rows]
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'security-log-report.csv';
  link.click();
  URL.revokeObjectURL(link.href);
  showToast('CSV exported', 'success');
}

function exportPdf() {
  if (!state.results.length) {
    showToast('No logs available to export', 'error');
    return;
  }

  if (window.jspdf && window.jspdf.jsPDF) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('ThreatLens Security Report', 14, 14);
    doc.setFontSize(11);
    doc.text(`Total logs: ${state.results.length}`, 14, 26);
    doc.text(`Suspicious logs: ${state.results.filter((item) => item.label === 'suspicious').length}`, 14, 34);
    state.results.slice(0, 12).forEach((item, index) => {
      const line = `${index + 1}. ${item.timestamp || 'Unknown'} | ${item.source || 'System'} | ${item.label || 'normal'}`;
      doc.text(line, 14, 46 + index * 8);
    });
    doc.save('security-log-report.pdf');
  } else {
    window.print();
  }
  showToast('PDF export started', 'success');
}

function applyTheme(theme) {
  document.body.dataset.theme = theme;
  elements.themeToggle.checked = theme === 'dark';
  elements.themeLabel.textContent = theme === 'dark' ? 'Dark' : 'Light';
  localStorage.setItem('threatlens-theme', theme);
}

function toggleSettings(open) {
  elements.settingsPanel.classList.toggle('open', open);
  elements.settingsOverlay.classList.toggle('open', open);
}

function attachEvents() {
  elements.dropzone.addEventListener('click', () => elements.fileInput.click());
  elements.dropzone.addEventListener('dragover', (event) => {
    event.preventDefault();
    elements.dropzone.classList.add('dragover');
  });
  elements.dropzone.addEventListener('dragleave', () => elements.dropzone.classList.remove('dragover'));
  elements.dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    elements.dropzone.classList.remove('dragover');
    const file = event.dataTransfer.files[0];
    if (file) {
      state.selectedFile = file;
      elements.selectedFile.textContent = file.name;
      showToast(`Selected ${file.name}`, 'success');
    }
  });

  elements.fileInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (file) {
      state.selectedFile = file;
      elements.selectedFile.textContent = file.name;
      showToast(`Selected ${file.name}`, 'success');
    }
  });

  // Initialize custom dropdown interactions that sync with hidden selects
  initCustomDropdowns();

  elements.analyzeBtn.addEventListener('click', analyzeLogs);
  elements.heroAnalyzeBtn.addEventListener('click', analyzeLogs);
  elements.trainBtn.addEventListener('click', trainModel);
  elements.heroTrainBtn.addEventListener('click', trainModel);
  elements.searchInput.addEventListener('input', renderResults);
  elements.severityFilter.addEventListener('change', renderResults);
  elements.sortFilter.addEventListener('change', renderResults);
  elements.toggleSettings.addEventListener('click', () => toggleSettings(true));
  elements.closeSettings.addEventListener('click', () => toggleSettings(false));
  elements.settingsOverlay.addEventListener('click', () => toggleSettings(false));
  elements.themeToggle.addEventListener('change', (event) => {
    applyTheme(event.target.checked ? 'dark' : 'light');
  });

  document.getElementById('export-csv').addEventListener('click', exportCsv);
  document.getElementById('export-pdf').addEventListener('click', exportPdf);
  elements.refreshBtn.addEventListener('click', () => {
    analyzeLogs();
  });
}

function initCustomDropdowns() {
  const dropdowns = document.querySelectorAll('.custom-dropdown');
  dropdowns.forEach((dd) => {
    const targetId = dd.getAttribute('data-target');
    const select = document.getElementById(targetId);
    const button = dd.querySelector('.custom-dropdown-button');
    const list = dd.querySelector('.custom-dropdown-list');

    // set initial label from select and disable native focus/pointer to avoid native menus
    if (select) {
      const opt = select.options[select.selectedIndex];
      if (opt) button.textContent = opt.text;
      try {
        // prevent native select from receiving clicks/focus in all browsers
        select.tabIndex = -1;
        select.style.pointerEvents = 'none';
        select.setAttribute('aria-hidden', 'true');
      } catch (e) {
        // ignore styling errors in odd browsers
      }
    }

    // ensure list has role and is labelled for screen readers
    try {
      const listId = list.id || `${targetId}-list`;
      list.id = listId;
      list.setAttribute('role', 'listbox');
      button.setAttribute('aria-controls', listId);
    } catch (e) {}

    // toggle
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = dd.classList.toggle('open');
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

      // option selection + keyboard support
      const items = list.querySelectorAll('li');
      items.forEach((li, idx) => {
        // make focusable
        li.tabIndex = 0;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        // ensure each option has an id for aria-activedescendant
        if (!li.id) li.id = `${list.id}-option-${idx + 1}`;

        // when option receives focus, set aria-activedescendant and announce active item
        li.addEventListener('focus', () => {
          try { button.setAttribute('aria-activedescendant', li.id); } catch (e) {}
          try {
            const live = document.getElementById('live-region');
            if (live) live.textContent = `${li.textContent} focused`;
          } catch (e) {}
        });

        li.addEventListener('click', (ev) => {
          const value = li.getAttribute('data-value');
          const label = li.textContent;
          if (select) {
            select.value = value;
            // update visible label
            button.textContent = label;
            // update aria-selected on items
            items.forEach((other) => other.setAttribute('aria-selected', 'false'));
            li.setAttribute('aria-selected', 'true');
            // dispatch change so existing listeners run
            select.dispatchEvent(new Event('change', { bubbles: true }));
            // announce change to screen readers
            const live = document.getElementById('live-region');
            if (live) live.textContent = `${label} selected`;
          }
          dd.classList.remove('open');
          button.setAttribute('aria-expanded', 'false');
          // return focus to button for keyboard flow
          button.focus();
        });

        li.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            li.click();
            return;
          }
          if (ev.key === 'ArrowDown') {
            ev.preventDefault();
            const next = items[idx + 1] || items[0];
            next.focus();
          }
          if (ev.key === 'ArrowUp') {
            ev.preventDefault();
            const prev = items[idx - 1] || items[items.length - 1];
            prev.focus();
          }
          if (ev.key === 'Escape') {
            dd.classList.remove('open');
            button.setAttribute('aria-expanded', 'false');
            button.focus();
          }
        });
      });

      // keyboard support for button
      button.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowDown') {
          ev.preventDefault();
          dd.classList.add('open');
          button.setAttribute('aria-expanded', 'true');
          const first = list.querySelector('li');
          if (first) first.focus();
        } else if (ev.key === 'ArrowUp') {
          ev.preventDefault();
          dd.classList.add('open');
          button.setAttribute('aria-expanded', 'true');
          const itemsAll = list.querySelectorAll('li');
          const last = itemsAll[itemsAll.length - 1];
          if (last) last.focus();
        } else if (ev.key === 'Escape') {
          dd.classList.remove('open');
          button.setAttribute('aria-expanded', 'false');
          // clear active descendant when closed
          try { button.removeAttribute('aria-activedescendant'); } catch (e) {}
        } else if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          // toggle
          const open = dd.classList.toggle('open');
          button.setAttribute('aria-expanded', open ? 'true' : 'false');
          if (open) {
            const first = list.querySelector('li');
            if (first) first.focus();
          }
        }
      });
    });

    // close on outside click
    document.addEventListener('click', () => {
      document.querySelectorAll('.custom-dropdown.open').forEach((openDd) => {
        openDd.classList.remove('open');
        const btn = openDd.querySelector('.custom-dropdown-button');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });
    });
  }

function bootstrap() {
  applyTheme(state.theme);
  attachEvents();
  updateSummary({ total: 0, normal: 0 });
  renderTimeline();
  renderIncidents();
  renderResults();
  initializeChart();
  setProgress(0, 'Ready for analysis');
  showToast('ThreatLens dashboard ready', 'info');
}

document.addEventListener('DOMContentLoaded', bootstrap);
