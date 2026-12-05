export function createEmptyWorkspace() {
  return {
    currentUser: {
      id: '',
      name: '',
      initials: 'U',
      email: ''
    },
    projects: [],
    tasks: [],
    members: [],
    resources: [],
    settings: {
      darkMode: false,
      deadlineReminders: true,
      taskAssignments: true,
      projectUpdates: true,
      accountVisibility: true,
      projectVisibility: true
    }
  };
}

export function cloneWorkspace(workspace) {
  return JSON.parse(JSON.stringify(workspace || createEmptyWorkspace()));
}

export function currentMemberId(data) {
  if (!data || !data.currentUser) return null;
  if (data.currentUser.id) return data.currentUser.id;
  const me = (data.members || []).find(
    (m) => m.email === data.currentUser.email || m.name === data.currentUser.name
  );
  return me ? me.id : null;
}

export function getProjectMembers(data, proj) {
  if (!data || !Array.isArray(data.members)) return [];
  if (!proj) return data.members;
  const ids = new Set((proj.memberIds || []).map(String));
  return data.members.filter((m) => ids.has(String(m.id)));
}

function resolveProjectId(task, workspace) {
  if (task.projectId !== undefined && task.projectId !== null && task.projectId !== '') {
    return task.projectId;
  }
  if (!task.project) return null;
  const match = (workspace.projects || []).find(
    (p) => String(p.name).trim().toLowerCase() === String(task.project).trim().toLowerCase()
  );
  return match ? match.id : null;
}

function resolveAssigneeId(task, workspace) {
  if (task.assigneeId !== undefined) {
    return task.assigneeId || null;
  }
  if (!task.assignee) return null;
  const match = (workspace.members || []).find(
    (m) => String(m.name).trim().toLowerCase() === String(task.assignee).trim().toLowerCase()
  );
  return match ? match.id : null;
}

export function computeWorkspaceOps(prev, next) {
  const before = prev || createEmptyWorkspace();
  const after = next || createEmptyWorkspace();
  const ops = [];

  // 1. Projects (createProject)
  const prevProjects = new Map((before.projects || []).map((p) => [String(p.id), p]));
  for (const proj of after.projects || []) {
    if (!prevProjects.has(String(proj.id))) {
      ops.push({
        op: 'createProject',
        name: proj.name || '',
        subtitle: proj.subtitle || proj.sub || '',
        description: proj.description || '',
        deadline: proj.deadline || ''
      });
    }
  }

  // 2. Members (inviteMember, removeMember, updateRole)
  const prevMembers = new Map((before.members || []).map((m) => [String(m.id), m]));
  for (const member of after.members || []) {
    const oldMember = prevMembers.get(String(member.id));
    if (!oldMember) {
      const targetProj = (after.projects || []).find((p) =>
        (p.memberIds || []).map(String).includes(String(member.id))
      );
      ops.push({
        op: 'inviteMember',
        projectId: targetProj ? targetProj.id : null,
        email: member.email || '',
        role:
          (targetProj && member.roles && member.roles[targetProj.id]) ||
          member.role ||
          'Member'
      });
    } else {
      const oldRoles = oldMember.roles || {};
      const newRoles = member.roles || {};
      for (const projId of Object.keys(newRoles)) {
        if (prevProjects.has(String(projId)) && oldRoles[projId] !== newRoles[projId]) {
          ops.push({
            op: 'updateRole',
            projectId: projId,
            userId: member.id,
            role: newRoles[projId]
          });
        }
      }
    }
  }

  for (const proj of after.projects || []) {
    const oldProj = prevProjects.get(String(proj.id));
    if (!oldProj) continue;

    const oldIds = new Set((oldProj.memberIds || []).map(String));
    const nextIds = new Set((proj.memberIds || []).map(String));

    // Existing member added to an existing project
    for (const nextId of nextIds) {
      if (!oldIds.has(nextId) && prevMembers.has(nextId)) {
        const existingMember = prevMembers.get(nextId);
        ops.push({
          op: 'inviteMember',
          projectId: proj.id,
          email: existingMember.email || '',
          role:
            (existingMember.roles && existingMember.roles[proj.id]) ||
            existingMember.role ||
            'Member'
        });
      }
    }

    // Member removed from an existing project
    for (const oldId of oldIds) {
      if (!nextIds.has(oldId) && prevMembers.has(oldId)) {
        ops.push({
          op: 'removeMember',
          projectId: proj.id,
          userId: oldId
        });
      }
    }
  }

  // 3. Tasks (createTask, updateTask, deleteTask)
  const prevTasks = new Map((before.tasks || []).map((t) => [String(t.id), t]));
  const nextTasks = new Map((after.tasks || []).map((t) => [String(t.id), t]));

  for (const task of after.tasks || []) {
    const oldTask = prevTasks.get(String(task.id));
    if (!oldTask) {
      ops.push({
        op: 'createTask',
        projectId: resolveProjectId(task, after),
        title: task.title || '',
        assigneeId: resolveAssigneeId(task, after),
        priority: task.priority || 'Medium',
        dueDate: task.dueDate || '',
        status: task.status || 'Pending'
      });
    } else {
      const patch = { op: 'updateTask', id: task.id };
      let changed = false;

      if (oldTask.title !== task.title) {
        patch.title = task.title;
        changed = true;
      }
      if (oldTask.status !== task.status) {
        patch.status = task.status;
        changed = true;
      }
      if (oldTask.priority !== task.priority) {
        patch.priority = task.priority;
        changed = true;
      }
      if ((oldTask.dueDate || '') !== (task.dueDate || '')) {
        patch.dueDate = task.dueDate || null;
        changed = true;
      }

      const oldAssigneeId = resolveAssigneeId(oldTask, before);
      const newAssigneeId = resolveAssigneeId(task, after);
      if (String(oldAssigneeId || '') !== String(newAssigneeId || '')) {
        patch.assigneeId = newAssigneeId;
        changed = true;
      }

      if (changed) {
        ops.push(patch);
      }
    }
  }

  for (const [id] of prevTasks) {
    if (!nextTasks.has(id)) {
      ops.push({ op: 'deleteTask', id });
    }
  }

  // 4. Resources (createResource, deleteResource)
  const prevResources = new Map((before.resources || []).map((r) => [String(r.id), r]));
  const nextResources = new Map((after.resources || []).map((r) => [String(r.id), r]));

  for (const res of after.resources || []) {
    if (!prevResources.has(String(res.id))) {
      ops.push({
        op: 'createResource',
        projectId: res.projectId,
        title: res.title || '',
        type: res.type || 'LINK',
        url: res.url || '',
        category: res.category || '',
        meta: res.meta || '',
        filePath: res.filePath || '',
        fileName: res.fileName || '',
        mimeType: res.mimeType || '',
        fileSize: res.fileSize ?? null
      });
    }
  }

  for (const [id] of prevResources) {
    if (!nextResources.has(id)) {
      ops.push({ op: 'deleteResource', id });
    }
  }

  // 5. User settings & profile (saveSettings, updateProfile)
  if (JSON.stringify(before.settings || {}) !== JSON.stringify(after.settings || {})) {
    ops.push({
      op: 'saveSettings',
      settings: after.settings
    });
  }

  if ((before.currentUser?.email || '') !== (after.currentUser?.email || '')) {
    ops.push({
      op: 'updateProfile',
      email: after.currentUser.email
    });
  }

  return ops;
}