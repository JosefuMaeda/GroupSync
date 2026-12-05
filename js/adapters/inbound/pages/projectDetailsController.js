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

function normalizeColumn(status) {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'done' || s === 'completed') return 'Done';
  if (s === 'doing' || s === 'in progress') return 'Doing';
  return 'To Do';
}

function toCanonicalStatus(column) {
  if (column === 'Done') return 'Completed';
  if (column === 'Doing') return 'In Progress';
  return 'Pending';
}

function renderKanban(data, proj) {
  const tasks = (data.tasks || []).filter(
    (t) => String(t.projectId) === String(proj.id) || t.project === proj.name
  );
  const membersById = new Map((data.members || []).map((m) => [String(m.id), m]));

  const todo = tasks.filter((t) => normalizeColumn(t.status) === 'To Do');
  const doing = tasks.filter((t) => normalizeColumn(t.status) === 'Doing');
  const done = tasks.filter((t) => normalizeColumn(t.status) === 'Done');

  const pct =
    typeof calculations?.calculateProjectProgress === 'function'
      ? calculations.calculateProjectProgress(data.tasks || [], proj.name)
      : tasks.length > 0
        ? Math.round((done.length / tasks.length) * 100)
        : 0;

  const progressText = document.getElementById('projProgressText');
  const progressBar = document.getElementById('projProgressBar');
  if (progressText) progressText.textContent = `${pct}% Complete`;
  if (progressBar) progressBar.style.width = `${pct}%`;

  const countTodo = document.getElementById('countTodo');
  const countDoing = document.getElementById('countDoing');
  const countDone = document.getElementById('countDone');
  if (countTodo) countTodo.textContent = String(todo.length);
  if (countDoing) countDoing.textContent = String(doing.length);
  if (countDone) countDone.textContent = String(done.length);

  function renderCard(task) {
    const col = normalizeColumn(task.status);
    const assignee = membersById.get(String(task.assigneeId));
    const assigneeLabel = assignee ? assignee.name : task.assignee || 'Unassigned';

    const moves = [];
    if (col !== 'To Do') moves.push(`<button type="button" class="move-btn" data-task-id="${esc(task.id)}" data-next="To Do">&larr; To Do</button>`);
    if (col !== 'Doing') moves.push(`<button type="button" class="move-btn" data-task-id="${esc(task.id)}" data-next="Doing">Doing</button>`);
    if (col !== 'Done') moves.push(`<button type="button" class="move-btn" data-task-id="${esc(task.id)}" data-next="Done">Done &rarr;</button>`);

    return `
      <div class="kanban-card">
        <div class="kanban-card-title">${esc(task.title)}</div>
        ${task.dueDate ? `<div style="font-size:0.78rem; color:var(--text-muted); margin-top:4px;">Due ${esc(task.dueDate)}</div>` : ''}
        <div class="kanban-card-actions">
          <span>${esc(assigneeLabel)}</span>
          <div style="display:flex; gap:4px;">${moves.join('')}</div>
        </div>
      </div>
    `;
  }

  const colTodo = document.getElementById('colTodoList');
  const colDoing = document.getElementById('colDoingList');
  const colDone = document.getElementById('colDoneList');

  if (colTodo) colTodo.innerHTML = todo.length ? todo.map(renderCard).join('') : `<p style="font-size:0.84rem; color:var(--text-muted);">No tasks</p>`;
  if (colDoing) colDoing.innerHTML = doing.length ? doing.map(renderCard).join('') : `<p style="font-size:0.84rem; color:var(--text-muted);">No tasks</p>`;
  if (colDone) colDone.innerHTML = done.length ? done.map(renderCard).join('') : `<p style="font-size:0.84rem; color:var(--text-muted);">No tasks</p>`;

  document.querySelectorAll('.move-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const taskId = btn.dataset.taskId;
      const nextCol = btn.dataset.next;
      const current = workspaceService.getData();
      const target = (current.tasks || []).find((t) => String(t.id) === String(taskId));
      if (!target) return;

      target.status = toCanonicalStatus(nextCol);
      target.completedAt = target.status === 'Completed' ? new Date().toISOString() : null;
      btn.disabled = true;

      await workspaceService.saveData(current);
      const fresh = workspaceService.getData();
      const freshProj = (fresh.projects || []).find((p) => String(p.id) === String(proj.id)) || proj;
      renderKanban(fresh, freshProj);
    });
  });
}

function renderActivityLogs(logs, filter = 'all') {
  const listEl = document.getElementById('actList');
  if (!listEl) return;

  const filtered = (logs || []).filter((log) => {
    if (filter === 'all') return true;
    const type = String(log.type || log.category || '').toLowerCase();
    return type.includes(filter);
  });

  if (!filtered.length) {
    listEl.innerHTML = '<div class="act-empty">No activity recorded for this filter yet.</div>';
    return;
  }

  const groups = new Map();
  for (const item of filtered) {
    const dt = item.created_at || item.createdAt ? new Date(item.created_at || item.createdAt) : null;
    const dayLabel = dt && !Number.isNaN(dt.getTime())
      ? dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
      : 'Recent';
    if (!groups.has(dayLabel)) groups.set(dayLabel, []);
    groups.get(dayLabel).push({ item, dt });
  }

  let html = '';
  for (const [day, entries] of groups) {
    html += `<div class="act-day">${esc(day)}</div>`;
    for (const { item, dt } of entries) {
      const actor = item.actor_name || item.actor || 'Member';
      const initials = actor.slice(0, 2).toUpperCase();
      const text = item.message || item.description || item.action || 'Updated project';
      const timeStr = dt && !Number.isNaN(dt.getTime())
        ? dt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
        : '';

      html += `
        <div class="act-item">
          <div class="act-ico" style="background:var(--primary-blue);">${esc(initials)}</div>
          <div class="act-text">
            <div>${esc(text)}</div>
            ${timeStr ? `<span class="act-time">${esc(timeStr)}</span>` : ''}
          </div>
        </div>
      `;
    }
  }
  listEl.innerHTML = html;
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!(await workspaceService.init())) return;
  ui.initShell('projects');

  const data = workspaceService.getData();
  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get('id');
  const projects = data.projects || [];
  const proj = requestedId
    ? projects.find((p) => String(p.id) === String(requestedId))
    : projects[0];

  if (!proj) {
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  const membersById = new Map((data.members || []).map((m) => [String(m.id), m]));
  const creator = membersById.get(String(proj.createdBy));
  const creatorName = creator ? creator.name : proj.createdBy || data.currentUser?.name || 'Project Lead';

  document.title = `GroupSync — ${proj.name}`;
  const titleEl = document.getElementById('projTitle');
  const subEl = document.getElementById('projSubtitle');
  const dueEl = document.getElementById('projDueText');
  const descEl = document.getElementById('projDesc');
  const deadlineFullEl = document.getElementById('projDeadlineFull');
  const creatorEl = document.getElementById('projCreator');
  const creatorAvatarEl = document.getElementById('projCreatorAvatar');
  const membersTabLink = document.getElementById('membersTabLink');

  if (titleEl) titleEl.textContent = proj.name;
  if (subEl) subEl.textContent = proj.subtitle || proj.sub || '';
  if (dueEl) dueEl.textContent = proj.deadline ? `Due ${proj.deadline}` : '';
  if (descEl) descEl.textContent = proj.description || proj.subtitle || 'No description provided.';
  if (deadlineFullEl) deadlineFullEl.textContent = proj.deadline || '-';
  if (creatorEl) creatorEl.textContent = creatorName;
  if (creatorAvatarEl) creatorAvatarEl.textContent = creatorName[0].toUpperCase();
  if (membersTabLink) membersTabLink.href = `members.html?project=${encodeURIComponent(proj.id)}`;

  // Add Delete Project action inside the About This Project card for owners/creators
  const aboutCard = descEl?.closest('.card');
  if (aboutCard && canDeleteProject(data, proj) && !document.getElementById('deleteProjectBtn')) {
    const footer = document.createElement('div');
    footer.style.cssText = 'margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--border-color);';
    footer.innerHTML = `
      <button
        type="button"
        id="deleteProjectBtn"
        class="btn btn-outline"
        style="width:100%; color:#DC2626; border-color:#FECACA; justify-content:center;"
      >
        <i data-lucide="trash-2" style="width:15px; height:15px;"></i> Delete Project
      </button>
    `;
    aboutCard.appendChild(footer);

    footer.querySelector('#deleteProjectBtn').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      if (!confirm(`Delete "${proj.name}"? All tasks, resources, and activity in this project will be permanently removed.`)) {
        return;
      }

      btn.disabled = true;
      const res = await workspaceService.deleteProject(proj.id);
      if (!res || !res.success) {
        ui.showToast(res?.message || 'Could not delete project.');
        btn.disabled = false;
        return;
      }

      ui.showToast(res.message || 'Project deleted.');
      window.location.href = 'projects.html';
    });
  }

  renderKanban(data, proj);

  const tabOverview = document.getElementById('tabOverview');
  const tabActivity = document.getElementById('tabActivity');
  const detailsLayout = document.querySelector('.details-layout');
  const activityPanel = document.getElementById('activityPanel');

  let cachedLogs = null;
  let activeFilter = 'all';

  tabOverview?.addEventListener('click', () => {
    tabOverview.classList.add('active');
    tabActivity?.classList.remove('active');
    if (detailsLayout) detailsLayout.style.display = '';
    if (activityPanel) activityPanel.style.display = 'none';
  });

  tabActivity?.addEventListener('click', async () => {
    tabActivity.classList.add('active');
    tabOverview?.classList.remove('active');
    if (detailsLayout) detailsLayout.style.display = 'none';
    if (activityPanel) activityPanel.style.display = 'block';

    if (cachedLogs === null) {
      const res = await workspaceService.getProjectActivity(proj.id);
      cachedLogs = Array.isArray(res) ? res : res?.logs || [];
    }
    renderActivityLogs(cachedLogs, activeFilter);
  });

  document.querySelectorAll('#actFilters .act-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#actFilters .act-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      activeFilter = chip.dataset.f || 'all';
      renderActivityLogs(cachedLogs || [], activeFilter);
    });
  });

  if (window.lucide) window.lucide.createIcons();
});