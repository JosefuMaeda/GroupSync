window.GroupSync = window.GroupSync || {};

(function () {
  // Formula from presentation: Done tasks ÷ All tasks
  function calculateProjectProgress(tasks, projectName = 'GroupSync') {
    const projectTasks = tasks.filter(t => t.project === projectName);
    if (projectTasks.length === 0) return 0;
    const doneTasks = projectTasks.filter(
      t => t.status === 'Completed' || t.status === 'Done' || t.boardColumn === 'Done'
    );
    return Math.round((doneTasks.length / projectTasks.length) * 100);
  }

  // Formula from presentation: Member's Done tasks ÷ All Done tasks
  function calculateMemberShare(members) {
    const totalCompleted = members.reduce((sum, m) => sum + (m.completed || 0), 0);
    if (totalCompleted === 0) return members.map(m => ({ ...m, share: 0 }));
    return members.map(m => ({
      ...m,
      share: Math.round(((m.completed || 0) / totalCompleted) * 100)
    }));
  }

  function parseDueDate(value) {
    if (!value) return null;
    const text = String(value).trim();
    const d = new Date(/\d{4}/.test(text) ? text : `${text}, ${new Date().getFullYear()}`);
    return isNaN(d) ? null : d;
  }

  function daysUntil(value) {
    const due = parseDueDate(value);
    if (!due) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);
    return Math.round((due - today) / 86400000);
  }

  function effectivePriority(task) {
    const done = task.status === 'Completed' || task.status === 'Done';
    if (!done) {
      const days = daysUntil(task.dueDate);
      if (days !== null && days <= 1) return 'High';
    }
    return task.priority;
  }

  window.GroupSync.Calculations = {
    calculateProjectProgress,
    calculateMemberShare,
    parseDueDate,
    daysUntil,
    effectivePriority
  };
})();