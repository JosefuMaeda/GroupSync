import { container } from '../../../main/container.js';

const { workspaceService, calculations, ui } = container;

// Turns user text into safe text before it goes into HTML.
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!(await workspaceService.init())) return;
  ui.initShell('tasks');

  let activeTab = 'All';

  function populateDropdowns() {
    const data = workspaceService.getData();
    const opt = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;
    document.getElementById('filterProject').innerHTML =
      opt('All', 'Project: All') + data.projects.map((p) => opt(p.name, p.name)).join('');
    document.getElementById('newTaskProject').innerHTML = data.projects.length
      ? data.projects.map((p) => opt(p.name, p.name)).join('')
      : opt('', 'No projects yet - create one first');
    document.getElementById('newTaskProject').required = true;
    fillAssignees();
  }

  function fillAssignees() {
    const data = workspaceService.getData();
    const proj = data.projects.find((p) => p.name === document.getElementById('newTaskProject').value);
    document.getElementById('newTaskAssignee').innerHTML =
      workspaceService.getProjectMembers(data, proj)
        .map((m) => `<option value="${esc(m.name)}">${esc(m.name)}</option>`).join('');
  }

  populateDropdowns();
  document.getElementById('newTaskProject').addEventListener('change', fillAssignees);

  (function applyUrlFilters() {
    const params = new URLSearchParams(window.location.search);
    const data = workspaceService.getData();
    const proj = data.projects.find((p) => p.id === params.get('project'));
    if (proj) document.getElementById('filterProject').value = proj.name;
    if (params.get('q')) document.getElementById('taskSearch').value = params.get('q');
  })();

  function getStatusBadgeClass(status) {
    if (status === 'In Progress') return 'badge-in-progress';
    if (status === 'Completed' || status === 'Done') return 'badge-completed';
    return 'badge-pending';
  }

  function renderTasks() {
    const data = workspaceService.getData();
    const search = document.getElementById('taskSearch').value.toLowerCase();
    const projVal = document.getElementById('filterProject').value;
    const prioVal = document.getElementById('filterPriority').value;
    const statVal = document.getElementById('filterStatus').value;

    const visiblePool = data.tasks;
    const isDone = (t) => t.status === 'Completed' || t.status === 'Done';
    const tabCounts = {
      'All': visiblePool.length,
      'Pending': visiblePool.filter((t) => t.status === 'Pending').length,
      'In Progress': visiblePool.filter((t) => t.status === 'In Progress').length,
      'Completed': visiblePool.filter(isDone).length
    };

    document.querySelectorAll('#taskStatusTabs .tab-btn').forEach((btn) => {
      btn.textContent = `${btn.dataset.tab} (${tabCounts[btn.dataset.tab]})`;
    });

    const filtered = visiblePool.filter((t) => {
      const matchesSearch = t.title.toLowerCase().includes(search) || t.assignee.toLowerCase().includes(search);
      const matchesProj = projVal === 'All' || t.project === projVal;
      const matchesPrio = prioVal === 'All' || calculations.effectivePriority(t) === prioVal;
      const matchesStat = statVal === 'All' || t.status === statVal;
      const matchesTab = activeTab === 'All' ||
        t.status === activeTab ||
        (activeTab === 'Completed' && t.status === 'Done');
      return matchesSearch && matchesProj && matchesPrio && matchesStat && matchesTab;
    });

    document.getElementById('tasksTableBody').innerHTML = !filtered.length
      ? '<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:24px;">No tasks yet.</td></tr>'
      : filtered.map((task) => {
          const priority = calculations.effectivePriority(task);
          return `
            <tr>
              <td><strong>${esc(task.title)}</strong></td>
              <td>${esc(task.project)}</td>
              <td>${esc(task.assignee)}</td>
              <td><span class="badge badge-${esc(String(priority).toLowerCase())}">${esc(priority)}</span></td>
              <td>${esc(task.dueDate)}</td>
              <td>
                <button class="badge ${getStatusBadgeClass(task.status)}" style="border:none; cursor:pointer;" title="Click to update status" data-action="cycle" data-id="${esc(task.id)}">
                  ${esc(task.status)}
                </button>
              </td>
              <td>
                <button class="action-icon-btn" title="Delete Task" data-action="delete" data-id="${esc(task.id)}" data-title="${esc(task.title)}">
                  <i data-lucide="trash-2" style="width:16px; height:16px;"></i>
                </button>
              </td>
            </tr>
          `;
        }).join('');

    if (window.lucide) window.lucide.createIcons();
  }

  window.cycleTaskStatus = function (id) {
    const order = ['Pending', 'In Progress', 'Completed'];
    const data = workspaceService.getData();
    const task = data.tasks.find((t) => t.id === id);
    if (task) {
      const idx = order.indexOf(task.status === 'Done' ? 'Completed' : task.status);
      task.status = order[(idx + 1) % order.length];
      task.completedAt = task.status === 'Completed' ? new Date().toISOString() : null;
      workspaceService.saveData(data);
      renderTasks();
      ui.showToast(`Updated "${task.title}" to ${task.status}`);
    }
  };

  const pendingTaskDeletes = new Set();

  window.deleteTask = async function (id, title) {
    if (pendingTaskDeletes.has(id)) return;
    if (!confirm(`Are you sure you want to delete "${title}"?`)) return;

    pendingTaskDeletes.add(id);
    try {
      const data = workspaceService.getData();
      data.tasks = data.tasks.filter((t) => t.id !== id);
      const saved = await workspaceService.saveData(data);
      renderTasks();
      if (saved) ui.showToast(`Deleted "${title}"`);
    } finally {
      pendingTaskDeletes.delete(id);
    }
  };

  // Buttons in the table use data-* attributes (no inline onclick), so task text can never run as code.
  document.getElementById('tasksTableBody').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'cycle') window.cycleTaskStatus(btn.dataset.id);
    else if (btn.dataset.action === 'delete') window.deleteTask(btn.dataset.id, btn.dataset.title);
  });

  renderTasks();

  document.querySelectorAll('#taskStatusTabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#taskStatusTabs .tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeTab = btn.dataset.tab;
      renderTasks();
    });
  });

  ['taskSearch', 'filterProject', 'filterPriority', 'filterStatus'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderTasks);
    document.getElementById(id).addEventListener('change', renderTasks);
  });

  const modal = document.getElementById('addTaskModal');
  document.getElementById('openAddTaskBtn').addEventListener('click', () => modal.classList.add('open'));
  document.getElementById('closeAddTaskBtn').addEventListener('click', () => modal.classList.remove('open'));

  document.getElementById('addTaskForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const dueDateInput = document.getElementById('newTaskDue');
    const dueDateError = document.getElementById('dueDateError');

    if (!dueDateInput.value || !dueDateInput.checkValidity()) {
      dueDateError.style.display = 'block';
      dueDateInput.style.borderColor = '#DC2626';
      dueDateInput.focus();
      return;
    }

    dueDateError.style.display = 'none';
    dueDateInput.style.borderColor = '';

    const data = workspaceService.getData();
    data.tasks.unshift({
      id: 'task-' + Date.now(),
      title: document.getElementById('newTaskTitle').value,
      project: document.getElementById('newTaskProject').value,
      assignee: document.getElementById('newTaskAssignee').value,
      priority: document.getElementById('newTaskPriority').value,
      dueDate: dueDateInput.value,
      status: 'Pending',
      boardColumn: 'To Do',
      completedAt: null
    });

    const saved = await workspaceService.saveData(data);
    renderTasks();
    if (!saved) return;

    modal.classList.remove('open');
    e.target.reset();
    ui.showToast('Task created and assigned!');
  });
});