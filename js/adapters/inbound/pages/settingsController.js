import { container } from '../../../main/container.js';

const { workspaceService, ui } = container;

document.addEventListener('DOMContentLoaded', async () => {
  if (!(await workspaceService.init())) return;
  ui.initShell('settings');

  const data = workspaceService.getData();
  document.getElementById('profileAvatar').textContent = data.currentUser.initials;
  document.getElementById('profileNameDisplay').textContent = data.currentUser.name;
  document.getElementById('profileEmailInput').value = data.currentUser.email;

  function syncThemeUI(isDark) {
    document.body.classList.toggle('dark-mode', isDark);
    document.getElementById('lightModeBtn').classList.toggle('selected', !isDark);
    document.getElementById('darkModeBtn').classList.toggle('selected', isDark);
    document.getElementById('lightSub').textContent = !isDark ? '(Selected)' : '';
    document.getElementById('darkSub').textContent = isDark ? '(Selected)' : '';
  }

  syncThemeUI(Boolean(data.settings.darkMode));

  document.getElementById('lightModeBtn').addEventListener('click', () => {
    const d = workspaceService.getData();
    d.settings.darkMode = false;
    workspaceService.saveData(d);
    syncThemeUI(false);
    ui.showToast('Switched to Light Mode');
  });

  document.getElementById('darkModeBtn').addEventListener('click', () => {
    const d = workspaceService.getData();
    d.settings.darkMode = true;
    workspaceService.saveData(d);
    syncThemeUI(true);
    ui.showToast('Switched to Dark Mode');
  });

  document.querySelectorAll('.toggle-pill[data-setting]').forEach((btn) => {
    const key = btn.dataset.setting;
    const updateBtn = (val) => {
      btn.classList.toggle('off', !val);
      btn.querySelector('span').textContent = val ? 'ON' : 'OFF';
    };
    updateBtn(data.settings[key]);

    btn.addEventListener('click', () => {
      const d = workspaceService.getData();
      d.settings[key] = !d.settings[key];
      workspaceService.saveData(d);
      updateBtn(d.settings[key]);
      ui.showToast('Preference updated');
    });
  });

  document.getElementById('profileForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const d = workspaceService.getData();
    d.currentUser.email = document.getElementById('profileEmailInput').value.trim();
    workspaceService.saveData(d);
    ui.showToast('Profile changes saved!');
  });
});