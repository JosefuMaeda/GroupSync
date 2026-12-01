window.GroupSync = window.GroupSync || {};

(function () {
  function doLogout() {
    localStorage.removeItem('groupsync_user');
    fetch('backend/api/logout.php', { method: 'POST', cache: 'no-store' })
      .catch(() => {})
      .finally(() => { window.location.replace('index.html'); });   // replace: Back cannot return to the dashboard
  }

  // Search box with suggestions. fetchItems(text) -> Promise of [{label, sublabel, onPick}]
  function attachSuggest(input, fetchItems) {
    const box = input.closest('.search-box') || input.parentNode;
    const list = document.createElement('div');
    list.className = 'suggest-list';
    box.appendChild(list);
    let timer = null, items = [], active = -1, seq = 0;
    const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function draw() {
      if (!items.length) { list.innerHTML = '<div class="suggest-empty">No matches.</div>'; }
      else {
        list.innerHTML = items.map((it, i) =>
          `<div class="suggest-item${i === active ? ' active' : ''}" data-i="${i}"><span>${esc(it.label)}</span><small>${esc(it.sublabel || '')}</small></div>`).join('');
      }
      list.classList.add('open');
    }
    function pick(i) {
      if (!items[i]) return;
      list.classList.remove('open');
      items[i].onPick(items[i]);
    }
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const text = input.value.trim();
      if (!text) { list.classList.remove('open'); items = []; return; }
      timer = setTimeout(() => {
        const mine = ++seq;
        Promise.resolve(fetchItems(text)).then(res => {
          if (mine !== seq) return;      // an older answer arrived late
          items = res || []; active = -1; draw();
        }).catch(() => {});
      }, 150);
    });
    input.addEventListener('keydown', (e) => {
      if (!list.classList.contains('open')) return;
      if (e.key === 'ArrowDown') { active = Math.min(active + 1, items.length - 1); draw(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { active = Math.max(active - 1, 0); draw(); e.preventDefault(); }
      else if (e.key === 'Enter' && items.length) { pick(active >= 0 ? active : 0); e.preventDefault(); }
      else if (e.key === 'Escape') list.classList.remove('open');
    });
    list.addEventListener('mousedown', (e) => {
      const el = e.target.closest('.suggest-item');
      if (el) { e.preventDefault(); pick(Number(el.dataset.i)); }
    });
    input.addEventListener('focus', () => { if (items.length && input.value.trim()) list.classList.add('open'); });
    document.addEventListener('click', (e) => { if (!box.contains(e.target)) list.classList.remove('open'); });
  }

<<<<<<< HEAD
  // ---- project invitations (accept / decline) ----
  const escHtml = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function inviteCard(inv) {
    return `
      <div class="invite-card" data-invite="${escHtml(inv.id)}" style="padding:12px; border:1px solid var(--border-color); border-radius:10px; margin-bottom:10px; background:var(--card-bg);">
        <div style="font-size:0.9rem; line-height:1.4;">
          <strong>${escHtml(inv.invitedBy)}</strong> invited you to join
          <strong>${escHtml(inv.project)}</strong> as ${escHtml(inv.role)}.
        </div>
        <div style="display:flex; gap:8px; margin-top:10px;">
          <button type="button" class="btn btn-primary btn-sm" data-invite-action="accept" data-invite-id="${escHtml(inv.id)}">Accept</button>
          <button type="button" class="btn btn-outline btn-sm" data-invite-action="decline" data-invite-id="${escHtml(inv.id)}">Decline</button>
        </div>
      </div>`;
  }

  function answerInvite(id, action, buttons) {
    buttons.forEach(b => { b.disabled = true; });
    fetch('backend/api/invitations.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, action: action })
    })
      .then(r => r.json())
      .then(res => {
        showToast(res.message || (res.success ? 'Done.' : 'Something went wrong.'));
        setTimeout(() => location.reload(), 900);
      })
      .catch(() => {
        buttons.forEach(b => { b.disabled = false; });
        showToast('Cannot reach the server. Try again.');
      });
  }

  // one click handler for every Accept / Decline button on the page
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('[data-invite-action]');
    if (!btn) return;
    e.stopPropagation();
    const card = btn.closest('.invite-card');
    answerInvite(btn.dataset.inviteId, btn.dataset.inviteAction,
      card ? Array.from(card.querySelectorAll('button')) : [btn]);
  }, true);

=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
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

<<<<<<< HEAD
    // Bell = project invitations only (Accept / Decline)
    const bellBtn = document.getElementById('notifBellBtn');
    const dropdown = document.getElementById('notifDropdown');
    if (bellBtn && dropdown) {
      const invites = data.invitations || [];
      dropdown.innerHTML = `
        <div style="font-weight:700; margin-bottom:8px; font-size:0.95rem;">Invitations</div>
        ${invites.length
          ? invites.map(inviteCard).join('')
          : '<div style="font-size:0.85rem; color:var(--text-muted);">No invitations right now.</div>'}
      `;

      // red dot only while an invitation is waiting for an answer
      const dot = bellBtn.querySelector('.notif-dot');
      if (dot && !invites.length) dot.style.display = 'none';
=======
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

      // red dot only when something is unread
      const dot = bellBtn.querySelector('.notif-dot');
      const unread = typeof data.unreadNotifications === 'number'
        ? data.unreadNotifications
        : data.notifications.length;
      if (dot && !unread) dot.style.display = 'none';
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d

      bellBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('.avatar-menu.open').forEach(m => m.classList.remove('open'));
<<<<<<< HEAD
        dropdown.classList.toggle('open');
      });

      dropdown.addEventListener('click', (e) => e.stopPropagation());
=======
        const opening = !dropdown.classList.contains('open');
        dropdown.classList.toggle('open');
        if (opening && unread && dot && dot.style.display !== 'none') {
          dot.style.display = 'none';
          fetch('backend/api/notifications.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'markRead' })
          }).catch(() => {});
        }
      });

>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
      document.addEventListener('click', () => dropdown.classList.remove('open'));
    }

    // Avatar menu (click the circle with your initials)
    if (avatarEl && data.currentUser) {
      const menu = document.createElement('div');
      menu.className = 'avatar-menu';
      menu.id = 'avatarMenu';
      const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      menu.innerHTML = `
        <div class="am-head"><strong>${esc(data.currentUser.name)}</strong><span>${esc(data.currentUser.email)}</span></div>
        <a href="settings.html"><i data-lucide="settings" style="width:16px;height:16px;"></i> Settings</a>
        <a href="#" id="avatarLogout"><i data-lucide="log-out" style="width:16px;height:16px;"></i> Log Out</a>`;
      avatarEl.parentNode.appendChild(menu);
      avatarEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (dropdown) dropdown.classList.remove('open');
        menu.classList.toggle('open');
      });
      menu.addEventListener('click', (e) => e.stopPropagation());
      document.addEventListener('click', () => menu.classList.remove('open'));
      menu.querySelector('#avatarLogout').addEventListener('click', (e) => {
        e.preventDefault();
        doLogout();
      });
    }

    // Logout binding
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        doLogout();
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

  window.GroupSync.UI = { initShell, showToast, attachSuggest, doLogout };
})();