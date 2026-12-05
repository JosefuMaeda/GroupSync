import { container } from '../../../main/container.js';

const { workspaceService, ui } = container;

document.addEventListener('DOMContentLoaded', async () => {
  if (!(await workspaceService.init())) return;
  ui.initShell('reports');

  const COLORS = ['#2563EB', '#F43F5E', '#F59E0B', '#10B981', '#8B5CF6', '#0EA5E9'];
  const CIRC = 351.86;
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const projSelect = document.getElementById('reportProject');

  function drawReport(rep) {
    const pct = rep.progress;
    document.getElementById('kpiProgressVal').textContent = `${pct}%`;
    document.getElementById('progressRing').setAttribute('stroke-dashoffset', (219.9 * (1 - pct / 100)).toFixed(1));
    document.getElementById('kpiCompletedVal').textContent = `${rep.completed} / ${rep.total}`;
    document.getElementById('kpiPendingVal').textContent = String(rep.pending);

    const counts = rep.weekly.counts;
    const maxDay = Math.max(...counts, 1);
    document.querySelectorAll('#weeklyBarChart .bar-fill').forEach((bar, i) => {
      bar.style.height = `${((counts[i] || 0) / maxDay) * 100}%`;
    });

    const slices = document.getElementById('donutSlices');
    const legend = document.getElementById('legendList');
    slices.innerHTML = '';
    if (!rep.contribution.length) {
      legend.innerHTML = '<div class="legend-item"><span>No completed tasks yet.</span></div>';
      return;
    }

    let offset = 0;
    legend.innerHTML = rep.contribution.map((c, i) => {
      const share = c.completed / rep.completed;
      const color = COLORS[i % COLORS.length];
      slices.insertAdjacentHTML('beforeend',
        `<circle cx="82.5" cy="82.5" r="56" fill="none" stroke="${color}" stroke-width="26" ` +
        `stroke-dasharray="${(share * CIRC).toFixed(2)} ${CIRC}" stroke-dashoffset="${(-offset).toFixed(2)}" ` +
        `transform="rotate(-90 82.5 82.5)" />`);
      offset += share * CIRC;
      return `<div class="legend-item"><span class="legend-swatch" style="background:${color};"></span>` +
             `<span>${esc(c.name)} — ${c.share}%</span></div>`;
    }).join('');
  }

  async function loadReport(projectId) {
    const out = await workspaceService.getReport(projectId);
    if (!out) return;
    projSelect.innerHTML = '<option value="all">All projects</option>' +
      out.projects.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} (${p.progress}%)</option>`).join('');
    projSelect.value = out.selected.id;
    drawReport(out.report);
  }

  projSelect.addEventListener('change', () => loadReport(projSelect.value));

  const searchInput = document.getElementById('reportSearch');
  ui.attachSuggest(searchInput, async (text) => {
    const suggestions = await workspaceService.searchWorkspace(text, 'projects', 8);
    return suggestions.map((s) => ({
      label: s.label,
      sublabel: s.sublabel || 'Project',
      onPick: () => {
        searchInput.value = s.label;
        loadReport(s.id);
      }
    }));
  });

  searchInput.addEventListener('keydown', async (e) => {
    if (e.key !== 'Enter' || e.defaultPrevented) return;
    const suggestions = await workspaceService.searchWorkspace(searchInput.value.trim(), 'projects', 1);
    if (suggestions.length) {
      searchInput.value = suggestions[0].label;
      loadReport(suggestions[0].id);
    } else {
      ui.showToast('No project matches that search.');
    }
  });

  const wanted = new URLSearchParams(window.location.search).get('project');
  loadReport(wanted || 'all');

  document.getElementById('timeframeSelect').addEventListener('change', (e) => {
    loadReport(projSelect.value);
    ui.showToast(`Showing reports for ${e.target.value === 'week' ? 'This Week' : 'This Month'}`);
  });
});