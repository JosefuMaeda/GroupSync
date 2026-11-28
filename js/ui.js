window.GroupSync = window.GroupSync || {};

(function () {
  function initShell(activePage) {
    const data = window.GroupSync.Storage.getData();

    // Apply Dark Mode if enabled
    if (data.settings && data.settings.darkMode) {
      document.body.classList.add('dark-mode');
    }

    // Highlight active nav item
    document.querySelectorAll('.nav-item[data-page]').forEach(link => {
      if (link.dataset.page === activePage) {
        link.classList.add('active');
      }
    });

    // Populate user initials
    const avatarEl = document.getElementById('topbarAvatar');
    if (avatarEl && data.currentUser) {
      avatarEl.textContent = data.currentUser.initials;
    }

    // Notification dropdown toggle
    const bellBtn = document.getElementById('notifBellBtn');
    const dropdown = document.getElementById('notifDropdown');
    if (bellBtn && dropdown) {
      dropdown.innerHTML = `
        <div style="font-weight:700; margin-bottom:8px; font-size:0.95rem;">Notifications</div>
        ${data.notifications.length ? data.notifications.map(n => `
          <div class="notif-item">
            <div>${n.text}</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${n.time}</div>
          </div>
        `).join('') : '<div style="font-size:0.85rem; color:var(--text-muted);">No notifications yet.</div>'}
      `;

      bellBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdown.classList.toggle('open');
      });

      document.addEventListener('click', () => dropdown.classList.remove('open'));
    }

    // Logout binding
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('groupsync_user');
        fetch('backend/api/logout.php', { method: 'POST' })
          .catch(() => {})
          .finally(() => { window.location.href = 'index.html'; });
      });
    }

    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  function showToast(message) {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  window.GroupSync.UI = { initShell, showToast };
})();