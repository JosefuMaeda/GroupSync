import { container } from '../../../main/container.js';

const { workspaceService, calculations, ui } = container;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function canDeleteProject(data, proj) {
  if (!data || !proj) return false;
  const me = (data.members || []).find((m) => String(m.id) === String(data.currentUser?.id));
  if (me && me.roles && me.roles[proj.id] === 'Owner') return true;
  return (
    String(proj.createdBy) === String(data.currentUser?.id) ||
    String(proj.createdBy) === String(data.currentUser?.name)
  );
}

function getProjectStats(data, proj) {
  const tasks = (data.tasks || []).filter(
    (t) => String(t.projectId) === String(proj.id) || t.project === proj.name
  );
  const total = tasks.length;
  const done = tasks.filter((t) => {
    const s = String(t.status || '').toLowerCase();
    return s === 'done' || s === 'completed';
  }).length;
  const pct =
    typeof calculations?.calculateProjectProgress === 'function'
      ? calculations.calculateProjectProgress(data.tasks || [], proj.name)
      : total > 0
        ? Math.round((done / total) * 100)
        : 0;
  return { total, done, pct };
}

function renderProjects(data, query = '') {
  const grid = document.getElementById('projectsGrid');
  if (!grid) return;

  const q = query.trim().toLowerCase();
  const projects = (data.projects || []).filter((p) => {
    if (!q) return true;
    const name = (p.name || '').toLowerCase();
    const sub = (p.subtitle || p.sub || '').toLowerCase();
    return name.includes(q) || sub.includes(q);
  });

  if (!projects.length) {
    grid.innerHTML = `
      <div class="card" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px;">
        <h3 style="margin-bottom: 6px;">${q ? 'No matching projects' : 'No projects yet'}</h3>
        <p style="color: var(--text-muted); font-size: 0.9rem;">
          ${q ? 'Try a different search term.' : 'Click "Create Project" to start collaborating with your group.'}
        </p>
      </div>
    `;
    return;
  }

  const palette = ['#2563EB', '#0D9488', '#7C3AED', '#D97706', '#E11D48'];

  grid.innerHTML = projects
    .map((proj, idx) => {
      const { total, done, pct } = getProjectStats(data, proj);
      const members = workspaceService.getProjectMembers
        ? workspaceService.getProjectMembers(data, proj)
        : [];
      const memberCount = members.length || (proj.memberIds || []).length || proj.membersCount || 1;
      const accent = proj.color || palette[idx % palette.length];
      const subtitle = proj.subtitle || proj.sub || 'Group Project';
      const deadline = proj.deadline || 'No deadline';
      const deletable = canDeleteProject(data, proj);

      return `
        <article class="project-card" data-project-id="${esc(proj.id)}">
          <div class="proj-card-top">
            <div style="display:flex; align-items:center; gap:14px;">
              <div class="proj-icon-box" style="background:${esc(accent)}1A; color:${esc(accent)};">
                <i data-lucide="folder"></i>
              </div>
              <div>
                <h2 style="font-size:1.1rem; font-weight:700; margin-bottom:2px;">${esc(proj.name)}</h2>
                <p style="font-size:0.86rem; color:var(--text-muted);">${esc(subtitle)}</p>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="badge" style="font-size:0.78rem; font-weight:600;">${pct}%</span>
              ${deletable ? `
                <button
                  type="button"
                  class="action-icon-btn delete-proj-btn"
                  data-project-id="${esc(proj.id)}"
                  data-project-name="${esc(proj.name)}"
                  title="Delete Project"
                  aria-label="Delete ${esc(proj.name)}"
                  style="color:#DC2626;"
                >
                  <i data-lucide="trash-2" style="width:16px; height:16px;"></i>
                </button>
              ` : ''}
            </div>
          </div>

          <div class="proj-progress-row">
            <div class="progress-track" style="flex:1;">
              <div class="progress-fill" style="width:${pct}%; background:${esc(accent)};"></div>
            </div>
          </div>

          <div class="proj-card-meta">
            <span>${done}/${total} tasks completed</span>
            <span>Due: ${esc(deadline)}</span>
          </div>

          <div class="proj-card-bottom">
            <span style="color:var(--text-muted);">
              ${memberCount} ${memberCount === 1 ? 'member' : 'members'}
            </span>
            <span style="color:var(--primary-blue); font-weight:600;">Open Board &rarr;</span>
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('.delete-proj-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.projectId;
      const name = btn.dataset.projectName;
      if (!confirm(`Delete "${name}"? All tasks, resources, and activity in this project will be permanently removed.`)) {
        return;
      }

      btn.disabled = true;
      const res = await workspaceService.deleteProject(id);
      if (!res || !res.success) {
        ui.showToast(res?.message || 'Could not delete project.');
        btn.disabled = false;
        return;
      }

      const searchVal = document.getElementById('projectSearch')?.value || '';
      renderProjects(workspaceService.getData(), searchVal);
      ui.showToast(res.message || `Deleted "${name}"`);
    });
  });

  grid.querySelectorAll('.project-card').forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.dataset.projectId;
      window.location.href = `project-details.html?id=${encodeURIComponent(id)}`;
    });
  });

  if (window.lucide) window.lucide.createIcons();
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!(await workspaceService.init())) return;
  ui.initShell('projects');

  renderProjects(workspaceService.getData());

  const searchInput = document.getElementById('projectSearch');
  searchInput?.addEventListener('input', (e) => {
    renderProjects(workspaceService.getData(), e.target.value);
  });

  const modal = document.getElementById('createProjModal');
  const openBtn = document.getElementById('openCreateProjBtn');
  const closeBtn = document.getElementById('closeCreateProjBtn');
  const form = document.getElementById('createProjForm');

  openBtn?.addEventListener('click', () => modal?.classList.add('open'));
  closeBtn?.addEventListener('click', () => {
    modal?.classList.remove('open');
    form?.reset();
  });
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.remove('open');
      form?.reset();
    }
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('projName')?.value.trim();
    const subtitle = document.getElementById('projSub')?.value.trim();
    const deadline = document.getElementById('projDeadline')?.value.trim();
    if (!name) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const data = workspaceService.getData();
      data.projects.push({
        id: 'proj-' + Date.now(),
        name,
        subtitle,
        description: 'New student group project workspace.',
        deadline,
        memberIds: [workspaceService.currentMemberId(data)].filter(Boolean),
        membersCount: 1,
        progress: 0,
        status: 'In Progress',
        color: '#2563EB',
        icon: 'folder',
        createdBy: data.currentUser.name
      });

      const saved = await workspaceService.saveData(data);
      renderProjects(workspaceService.getData(), searchInput?.value || '');
      if (!saved) return;

      modal?.classList.remove('open');
      form.reset();
      ui.showToast('Project created successfully!');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  if (window.lucide) window.lucide.createIcons();
});