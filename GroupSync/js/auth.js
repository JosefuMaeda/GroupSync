window.GroupSync = window.GroupSync || {};

(function () {
  function login(name, email) {
    const data = window.GroupSync.Storage.getData();
    const cleanName = name.trim() || 'Admin';
    const initials = cleanName
      .split(' ')
      .map(part => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    data.currentUser = {
      name: cleanName,
      initials: initials || 'A',
      role: 'Owner/Admin',
      email: email.trim() || 'admin@groupsync.com'
    };
    window.GroupSync.Storage.saveData(data);
    localStorage.setItem('groupsync_logged_in', 'true');
    window.location.href = 'dashboard.html';
  }

  function joinWithCode(groupCode, memberName) {
    const data = window.GroupSync.Storage.getData();
    const matched = data.projects.find(
      p => p.groupCode.toLowerCase() === groupCode.trim().toLowerCase()
    );
    if (!matched) {
      return false;
    }
    login(memberName || 'Student Member', 'student@groupsync.com');
    return true;
  }

  function logout() {
    localStorage.removeItem('groupsync_logged_in');
    window.location.href = 'index.html';
  }

  window.GroupSync.Auth = { login, joinWithCode, logout };
})();