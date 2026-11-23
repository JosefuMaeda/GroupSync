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

  window.GroupSync.Calculations = {
    calculateProjectProgress,
    calculateMemberShare
  };
})();