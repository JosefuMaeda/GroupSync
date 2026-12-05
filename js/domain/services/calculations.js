export function calculateProjectProgress(tasks, projectName = 'GroupSync') {
  const projectTasks = tasks.filter(t => t.project === projectName);
  if (projectTasks.length === 0) return 0;
  const doneTasks = projectTasks.filter(
    t => t.status === 'Completed' || t.status === 'Done' || t.boardColumn === 'Done'
  );
  return Math.round((doneTasks.length / projectTasks.length) * 100);
}

export function calculateMemberShare(members) {
  const totalCompleted = members.reduce((sum, m) => sum + (m.completed || 0), 0);
  if (totalCompleted === 0) return members.map(m => ({ ...m, share: 0 }));
  return members.map(m => ({
    ...m,
    share: Math.round(((m.completed || 0) / totalCompleted) * 100)
  }));
}

export function parseDueDate(value) {
  if (!value) return null;
  const text = String(value).trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) {
    return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  }
  const d = new Date(/\d{4}/.test(text) ? text : `${text}, ${new Date().getFullYear()}`);
  return isNaN(d) ? null : d;
}

export function daysUntil(value) {
  const due = parseDueDate(value);
  if (!due) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return Math.round((due - today) / 86400000);
}

export function effectivePriority(task) {
  const done = task.status === 'Completed' || task.status === 'Done';
  if (!done) {
    const days = daysUntil(task.dueDate);
    if (days !== null && days <= 1) return 'High';
  }
  return task.priority;
}