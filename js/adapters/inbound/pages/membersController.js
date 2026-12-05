import { container } from '../../../main/container.js';

const { workspaceService, ui } = container;

document.addEventListener('DOMContentLoaded', async () => {
  if (!(await workspaceService.init())) return;
  ui.initShell('members');

  const projSelect = document.getElementById('memberProject');
  (function fillProjectSelect() {
    const data = workspaceService.getData();
    projSelect.innerHTML = data.projects.length
      ? data.projects.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')
      : '<option value="">No projects yet</option>';
    const wanted = new URLSearchParams(window.location.search).get('project');
    if (wanted && data.projects.some((p) => p.id === wanted)) projSelect.value = wanted;
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) document.getElementById('memberSearch').value = q;
  })();

  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function currentProject(data) {
    return data.projects.find((p) => p.id === projSelect.value);
  }

  function renderMembers() {
    const data = workspaceService.getData();
    const query = document.getElementById('memberSearch').value.toLowerCase();
    const proj = currentProject(data);
    const me = data.members.find((x) => x.id === data.currentUser.id);
    const iAmOwner = !!(me && proj && me.roles && me.roles[proj.id] === 'Owner');
    const filtered = workspaceService.getProjectMembers(data, proj).filter((m) =>
      m.name.toLowerCase().includes(query) || m.role.toLowerCase().includes(query)
    );

    document.getElementById('membersTableBody').innerHTML = filtered.map((m) => {
      const role = (m.roles && proj && m.roles[proj.id]) || m.role;
      const isOwner = role === 'Owner';
      const memberTasks = data.tasks.filter((t) => t.assignee === m.name && (!proj || t.projectId === proj.id));
      const assignedCount = memberTasks.length;
      const completedCount = memberTasks.filter((t) => t.status === 'Completed' || t.status === 'Done').length;
      const avatarBg = isOwner ? '#2563EB' : '#DBEAFE';
      const avatarText = isOwner ? '#FFFFFF' : '#1E40AF';
      const canEditRole = iAmOwner && m.id !== data.currentUser.id && proj && proj.createdBy !== m.name;
      const canRemove = canEditRole;
      const roleCell = canEditRole
        ? `<select class="role-select" data-id="${esc(m.id)}" data-name="${esc(m.name)}" aria-label="Role of ${esc(m.name)}">
             <option value="Member" ${!isOwner ? 'selected' : ''}>Member</option>
             <option value="Owner" ${isOwner ? 'selected' : ''}>Owner</option>
           </select>`
        : `<span class="badge ${isOwner ? 'badge-owner' : 'badge-member'}">${esc(role)}</span>`;
      return `
        <tr>
          <td>
            <div class="member-cell">
              <span class="member-avatar-sm" style="background:${avatarBg}; color:${avatarText};">${m.initials}</span>
              <strong>${m.name}</strong>
            </div>
          </td>
          <td>${roleCell}</td>
          <td>${assignedCount}</td>
          <td>${completedCount}</td>
          <td>${m.joined}</td>
          <td>
            ${canRemove ? `
              <button class="remove-btn" title="Remove member" onclick="removeMember('${m.id}', '${m.name.replace(/'/g, "\\'")}')">
                <i data-lucide="user-minus" style="width:16px; height:16px;"></i>
              </button>
            ` : '<span style="color:var(--text-muted); font-size:0.8rem;">—</span>'}
          </td>
        </tr>
      `;
    }).join('');

    if (window.lucide) window.lucide.createIcons();
  }

  window.removeMember = async function (id, name) {
    if (confirm(`Remove ${name} from this project?`)) {
      const data = workspaceService.getData();
      const proj = currentProject(data);
      if (proj) {
        proj.memberIds = proj.memberIds.filter((mid) => mid !== id);
        proj.membersCount = proj.memberIds.length;
      }
      if (!data.projects.some((p) => (p.memberIds || []).includes(id))) {
        data.members = data.members.filter((m) => m.id !== id);
      }
      const saved = await workspaceService.saveData(data);
      renderMembers();
      if (saved) ui.showToast(`${name} removed from project`);
    }
  };

  document.getElementById('membersTableBody').addEventListener('change', async (e) => {
    const sel = e.target.closest('.role-select');
    if (!sel) return;
    const newRole = sel.value;
    const name = sel.dataset.name;
    if (newRole === 'Owner' && !confirm(`Make ${name} an Owner? Owners can invite members, remove members and change roles.`)) {
      renderMembers();
      return;
    }
    const data = workspaceService.getData();
    const proj = currentProject(data);
    const person = data.members.find((m) => m.id === sel.dataset.id);
    if (!proj || !person) return;
    person.roles = person.roles || {};
    person.roles[proj.id] = newRole;
    const saved = await workspaceService.saveData(data);
    renderMembers();
    if (saved) {
      ui.showToast(`${name} is now ${newRole === 'Owner' ? 'an Owner' : 'a Member'}`);
    }
  });

  renderMembers();
  projSelect.addEventListener('change', renderMembers);
  document.getElementById('memberSearch').addEventListener('input', renderMembers);

  const modal = document.getElementById('inviteModal');
  document.getElementById('openInviteBtn').addEventListener('click', () => {
    const p = currentProject(workspaceService.getData());
    document.getElementById('inviteProjectLabel').textContent = p ? 'This person will only be added to "' + p.name + '".' : '';
    modal.classList.add('open');
  });
  document.getElementById('closeInviteBtn').addEventListener('click', () => modal.classList.remove('open'));

  document.getElementById('inviteForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const data = workspaceService.getData();
    const name = document.getElementById('invName').value.trim();
    const initials = name.split(' ').map((p) => p[0]).join('').toUpperCase().slice(0, 2);

    const newId = 'mem-' + Date.now();
    data.members.push({
      id: newId,
      initials: initials || 'M',
      name,
      email: document.getElementById('invEmail').value.trim(),
      role: document.getElementById('invRole').value,
      assigned: 0,
      completed: 0,
      joined: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      color: '#0EA5E9'
    });
    const proj = currentProject(data);
    if (proj) {
      proj.memberIds.push(newId);
      proj.membersCount = proj.memberIds.length;
    }
    const saved = await workspaceService.saveData(data);
    if (!saved) return;
    modal.classList.remove('open');
    form.reset();
    renderMembers();
    ui.showToast(`Invitation sent to ${name}. They must accept it to join.`);
  });
});