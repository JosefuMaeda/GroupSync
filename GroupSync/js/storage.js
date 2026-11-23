window.GroupSync = window.GroupSync || {};

(function () {
  const STORAGE_KEY = 'groupsync_data_v1';

  const defaultData = {
    currentUser: {
      name: 'Admin',
      initials: 'A',
      role: 'Owner/Admin',
      email: 'admin@groupsync.com'
    },
    projects: [
      {
        id: 'proj-1',
        name: 'GroupSync',
        subtitle: 'Web Development System',
        description: 'A platform to help groups monitor tasks, deadlines, and progress in one place.',
        deadline: 'Dec 1, 2026',
        membersCount: 4,
        progress: 68,
        status: 'In Progress',
        color: '#2563EB',
        icon: 'code-2',
        createdBy: 'Admin',
        groupCode: 'GS-3103'
      },
      {
        id: 'proj-2',
        name: 'StudySync',
        subtitle: 'Academic Study Planner',
        description: 'Collaborative study schedule and reviewer tracker for finals week.',
        deadline: 'Dec 15, 2026',
        membersCount: 4,
        progress: 32,
        status: 'In Progress',
        color: '#8B5CF6',
        icon: 'bar-chart-2',
        createdBy: 'Admin',
        groupCode: 'SS-2026'
      },
      {
        id: 'proj-3',
        name: 'Food Roulette',
        subtitle: 'Food Decision App',
        description: 'Interactive group meal picker for indecisive student teams.',
        deadline: 'Dec 20, 2026',
        membersCount: 4,
        progress: 75,
        status: 'In Progress',
        color: '#10B981',
        icon: 'shopping-cart',
        createdBy: 'John D.',
        groupCode: 'FR-8841'
      },
      {
        id: 'proj-4',
        name: 'TeamConnect',
        subtitle: 'Group Collaboration Tool',
        description: 'Real-time student check-ins and sprint planning companion.',
        deadline: 'Dec 30, 2026',
        membersCount: 6,
        progress: 40,
        status: 'In Progress',
        color: '#F59E0B',
        icon: 'users',
        createdBy: 'Maria J.',
        groupCode: 'TC-4490'
      }
    ],
    tasks: [
      {
        id: 'task-1',
        title: 'Design the dashboard UI',
        project: 'GroupSync',
        assignee: 'Admin',
        priority: 'High',
        dueDate: 'Nov 20',
        status: 'In Progress',
        boardColumn: 'To Do'
      },
      {
        id: 'task-2',
        title: 'Set up database',
        project: 'GroupSync',
        assignee: 'John D.',
        priority: 'Medium',
        dueDate: 'Nov 22',
        status: 'Completed',
        boardColumn: 'To Do'
      },
      {
        id: 'task-3',
        title: 'Write documentation',
        project: 'GroupSync',
        assignee: 'Maria J.',
        priority: 'Low',
        dueDate: 'Nov 25',
        status: 'Pending',
        boardColumn: 'To Do'
      },
      {
        id: 'task-4',
        title: 'Test features',
        project: 'GroupSync',
        assignee: 'Ralph L.',
        priority: 'Medium',
        dueDate: 'Nov 24',
        status: 'Done',
        boardColumn: 'Doing'
      },
      {
        id: 'task-5',
        title: 'Prepare presentation',
        project: 'GroupSync',
        assignee: 'Admin',
        priority: 'High',
        dueDate: 'Dec 1',
        status: 'Pending',
        boardColumn: 'Doing'
      },
      {
        id: 'task-6',
        title: 'Project proposal',
        project: 'GroupSync',
        assignee: 'John D.',
        priority: 'High',
        dueDate: 'Nov 12',
        status: 'Completed',
        boardColumn: 'Done'
      },
      {
        id: 'task-7',
        title: 'Research features',
        project: 'GroupSync',
        assignee: 'Maria J.',
        priority: 'Medium',
        dueDate: 'Nov 14',
        status: 'Completed',
        boardColumn: 'Done'
      }
    ],
    members: [
      { id: 'mem-1', initials: 'A', name: 'Admin', role: 'Owner', assigned: 6, completed: 4, joined: 'Nov 10, 2026', color: '#2563EB' },
      { id: 'mem-2', initials: 'JD', name: 'John D.', role: 'Member', assigned: 5, completed: 4, joined: 'Nov 10, 2026', color: '#0EA5E9' },
      { id: 'mem-3', initials: 'MJ', name: 'Maria J.', role: 'Member', assigned: 4, completed: 3, joined: 'Nov 10, 2026', color: '#6366F1' },
      { id: 'mem-4', initials: 'RL', name: 'Ralph L.', role: 'Member', assigned: 4, completed: 2, joined: 'Nov 10, 2026', color: '#14B8A6' }
    ],
    resources: [
      { id: 'res-1', title: 'Project Proposal', type: 'PDF', meta: 'PDF • 245 KB', category: 'Documents', uploadedBy: 'Admin', url: '#' },
      { id: 'res-2', title: 'UI Mockup', type: 'PNG', meta: 'PNG • 1.2 MB', category: 'Files', uploadedBy: 'Admin', url: '#' },
      { id: 'res-3', title: 'Project Plan', type: 'XLSX', meta: 'XLSX • 128 KB', category: 'Documents', uploadedBy: 'Admin', url: '#' },
      { id: 'res-4', title: 'Figma Design', type: 'LINK', meta: 'LINK • figma.com', category: 'Links', uploadedBy: 'Admin', url: 'https://figma.com' }
    ],
    notifications: [
      { id: 'n-1', text: 'Finalize UI Design is marked Due Soon (Nov 20)', time: '10 mins ago' },
      { id: 'n-2', text: 'John D. completed "Set up database"', time: '2 hours ago' },
      { id: 'n-3', text: 'Finish API Integration due in 5 days', time: 'Yesterday' }
    ],
    settings: {
      darkMode: false,
      deadlineReminders: true,
      taskAssignments: true,
      projectUpdates: true,
      accountVisibility: true,
      projectVisibility: true
    }
  };

  function getData() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultData));
      return JSON.parse(JSON.stringify(defaultData));
    }
    return JSON.parse(raw);
  }

  function saveData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function resetDemoData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultData));
    return getData();
  }

  window.GroupSync.Storage = { getData, saveData, resetDemoData };
})();