import { container } from '../../../main/container.js';

const { workspaceService, calculations, ui } = container;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!(await workspaceService.init())) return;
  ui.initShell('dashboard');

  const typeLabel = { project: 'Project', task: 'Task', member: 'Member', resource: 'Resource' };
  ui.attachSuggest(document.getElementById('globalSearch'), async (text) => {
    const results = await workspaceService.searchWorkspace(text, 'all', 8);
    return results.map((s) => ({
      label: s.label,
      sublabel: (typeLabel[s.type] || '') + (s.sublabel ? ' \u2022 ' + s.sublabel : ''),
      onPick: () => { window.location.href = s.url; }
    }));
  });

  function renderDashboard(taskFilter = 'All') {
    const data = workspaceService.getData();
    document.getElementById('greetingTitle').textContent = `Good morning, ${data.currentUser.name}!`;

    // Render all projects
    document.getElementById('featuredProjectContainer').innerHTML = data.projects.length
      ? data.projects.map((proj) => {
          const progress = calculations.calculateProjectProgress(data.tasks, proj.name);
          return `
            <div class="featured-project" style="margin-bottom:12px;" onclick="window.location.href='project-details.html?id=${encodeURIComponent(proj.id)}'">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
                <div>
                  <h3 style="font-size:1.05rem;">${esc(proj.name)}</h3>
                  <p style="font-size:0.84rem; color:var(--text-muted);">${esc(proj.subtitle || '')}</p>
                </div>
                <strong style="font-size:0.95rem;">${progress}%</strong>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${progress}%;"></div>
              </div>
              <div class="proj-meta-footer">
                <span>${esc(proj.deadline)}</span>
                <span>${(proj.memberIds || []).length || 1} Members</span>
              </div>
            </div>`;
        }).join('')
      : `<p style="font-size:0.9rem; color:var(--text-muted);">No projects yet. Use "Create Project" to start your first one.</p>`;

    // Match tasks assigned to current user by ID or name
    const myName = (data.currentUser.name || '').trim().toLowerCase();
    const myId = String(data.currentUser.id || '');
    const isMine = (t) =>
      (myId && String(t.assigneeId || '') === myId) ||
      (myName && String(t.assignee || '').trim().toLowerCase() === myName);

    const myTasks = (data.tasks || []).filter(isMine);
    const displayTasks = myTasks.length ? myTasks : (data.tasks || []);
    const mainTasks = displayTasks.slice(0, 5);
    const isDone = (t) => t.status === 'Completed' || t.status === 'Done';

    const tabCounts = {
      'All': mainTasks.length,
      'Pending': mainTasks.filter((t) => t.status === 'Pending').length,
      'In Progress': mainTasks.filter((t) => t.status === 'In Progress').length,
      'Completed': mainTasks.filter(isDone).length
    };

    document.querySelectorAll('#dashTaskTabs .tab-btn').forEach((btn) => {
      btn.textContent = `${btn.dataset.filter} (${tabCounts[btn.dataset.filter]})`;
    });

    const filtered = taskFilter === 'All'
      ? mainTasks
      : mainTasks.filter((t) => t.status === taskFilter || (taskFilter === 'Completed' && t.status === 'Done'));

    document.getElementById('dashTaskList').innerHTML = !filtered.length
      ? '<p style="font-size:0.9rem; color:var(--text-muted); padding:8px 0;">No tasks yet.</p>'
      : filtered.map((task) => {
          const priority = calculations.effectivePriority(task);
          const prioClass = `badge-${priority.toLowerCase()}`;
          return `
            <div class="task-preview-row">
              <div style="display:flex; align-items:center; gap:10px;">
                <input type="checkbox" class="dash-task-check" data-task-id="${esc(task.id)}" ${isDone(task) ? 'checked' : ''} />
                <span>${esc(task.title)}</span>
              </div>
              <div style="display:flex; align-items:center; gap:10px;">
                <span class="badge ${prioClass}">${esc(priority)}</span>
                <span style="font-size:0.8rem; color:var(--text-muted);">Due ${esc(task.dueDate || 'No date')}</span>
              </div>
            </div>`;
        }).join('');

    document.querySelectorAll('.dash-task-check').forEach((cb) => {
      cb.addEventListener('change', async () => {
        const current = workspaceService.getData();
        const target = (current.tasks || []).find((t) => String(t.id) === String(cb.dataset.taskId));
        if (!target) return;
        target.status = cb.checked ? 'Completed' : 'Pending';
        target.completedAt = cb.checked ? new Date().toISOString() : null;
        await workspaceService.saveData(current);
        renderDashboard(taskFilter);
      });
    });

    // Render Team Members grouped by project
    document.getElementById('dashMembersRow').innerHTML = data.projects.length
      ? data.projects.map((proj) => {
          const people = workspaceService.getProjectMembers(data, proj);
          return `
            <div class="team-group">
              <div class="team-group-head">
                <strong>${esc(proj.name)}</strong>
                <span>${people.length} ${people.length === 1 ? 'member' : 'members'}</span>
              </div>
              <div class="team-chips">
                ${people.map((m) => `
                  <div class="team-chip">
                    <div class="team-chip-avatar" style="background:${esc(m.color)};">${esc(m.initials)}</div>
                    ${esc(m.name)}
                  </div>`).join('')}
              </div>
            </div>`;
        }).join('')
      : '<p style="font-size:0.9rem; color:var(--text-muted);">No projects yet.</p>';

    // Render Upcoming Deadlines (assigned tasks -> workspace tasks -> project deadlines)
    const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const mapTaskItems = (list) =>
      list
        .filter((t) => !isDone(t) && t.dueDate)
        .map((t) => ({
          title: t.title,
          subtitle: t.project || '',
          date: calculations.parseDueDate(t.dueDate),
          days: calculations.daysUntil(t.dueDate)
        }))
        .filter((x) => x.date && x.days !== null);

    let upcoming = mapTaskItems(myTasks);
    if (!upcoming.length) {
      upcoming = mapTaskItems(data.tasks || []);
    }
    if (!upcoming.length) {
      upcoming = (data.projects || [])
        .filter((p) => p.deadline)
        .map((p) => ({
          title: p.name,
          subtitle: 'Project Deadline',
          date: calculations.parseDueDate(p.deadline),
          days: calculations.daysUntil(p.deadline)
        }))
        .filter((x) => x.date && x.days !== null);
    }

    upcoming = upcoming.sort((a, b) => a.date - b.date).slice(0, 3);

    document.getElementById('deadlineList').innerHTML = upcoming.length
      ? upcoming.map(({ title, subtitle, date, days }) => {
          const label =
            days < 0
              ? 'Overdue'
              : days === 0
                ? 'Due Today'
                : days === 1
                  ? 'Due Tomorrow'
                  : days <= 2
                    ? 'Due Soon'
                    : `In ${days} days`;
          const cls = days < 0 ? 'badge-high' : days <= 2 ? 'badge-due-soon' : 'badge-in-progress';
          return `
            <div class="deadline-item">
              <div class="deadline-left">
                <div class="date-box"><span>${MONTHS[date.getMonth()]}</span><strong>${String(date.getDate()).padStart(2, '0')}</strong></div>
                <div>
                  <strong style="font-size:0.92rem; display:block;">${esc(title)}</strong>
                  ${subtitle ? `<span style="font-size:0.78rem; color:var(--text-muted);">${esc(subtitle)}</span>` : ''}
                </div>
              </div>
              <span class="badge ${cls}">${label}</span>
            </div>`;
        }).join('')
      : '<p style="font-size:0.9rem; color:var(--text-muted); padding:8px 0;">No upcoming deadlines.</p>';
  }

  renderDashboard();

  // Task Filter Tabs
  document.querySelectorAll('#dashTaskTabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#dashTaskTabs .tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderDashboard(btn.dataset.filter);
    });
  });

  // Create Project Modal
  const modal = document.getElementById('createProjModal');
  document.getElementById('openCreateProjBtn').addEventListener('click', () => modal.classList.add('open'));
  document.getElementById('closeCreateProjBtn').addEventListener('click', () => modal.classList.remove('open'));

  document.getElementById('createProjForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const deadlineInput = document.getElementById('projDeadline');
    const deadlineError = document.getElementById('projDeadlineError');

    if (!deadlineInput.value || !deadlineInput.checkValidity()) {
      deadlineError.style.display = 'block';
      deadlineInput.style.borderColor = '#DC2626';
      deadlineInput.focus();
      return;
    }

    deadlineError.style.display = 'none';
    deadlineInput.style.borderColor = '';

    const data = workspaceService.getData();
    data.projects.push({
      id: 'proj-' + Date.now(),
      name: document.getElementById('projName').value,
      subtitle: document.getElementById('projSub').value,
      description: 'New student group project workspace.',
      deadline: deadlineInput.value,
      memberIds: [workspaceService.currentMemberId(data)].filter(Boolean),
      membersCount: 1,
      progress: 0,
      status: 'In Progress',
      color: '#2563EB',
      icon: 'folder',
      createdBy: data.currentUser.name,
      groupCode: 'GS-' + Math.floor(1000 + Math.random() * 9000)
    });

    const saved = await workspaceService.saveData(data);
    renderDashboard();

    if (!saved) return;

    modal.classList.remove('open');
    e.target.reset();
    ui.showToast('Project created successfully!');
  });
});