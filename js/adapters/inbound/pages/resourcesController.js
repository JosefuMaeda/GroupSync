import { container } from '../../../main/container.js';

const { workspaceService, ui } = container;

document.addEventListener('DOMContentLoaded', async () => {
  if (!(await workspaceService.init())) return;
  ui.initShell('resources');
  let activeCat = 'All';
  let activeProject = 'all';

  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function getIconDetails(type) {
    if (type === 'PDF') return { cls: 'type-pdf', icon: 'file-text', pill: '' };
    if (type === 'PNG' || type === 'JPG' || type === 'JPEG' || type === 'GIF' || type === 'WEBP') return { cls: 'type-png', icon: 'image', pill: '' };
    if (type === 'XLSX' || type === 'XLS' || type === 'CSV') return { cls: 'type-xlsx', icon: 'sheet', pill: `<span class="type-pill pill-xlsx">${esc(type)}</span>` };
    if (type === 'LINK') return { cls: 'type-link', icon: 'link', pill: '<span class="type-pill pill-link">LINK</span>' };
    return { cls: 'type-pdf', icon: 'file', pill: '' };
  }

  function canDelete(data, res) {
    if (res.uploadedBy === data.currentUser.name) return true;
    const me = data.members.find((m) => m.id === data.currentUser.id);
    return !!(me && me.roles && me.roles[res.projectId] === 'Owner');
  }

  function renderResources() {
    const data = workspaceService.getData();
    const search = document.getElementById('resourceSearch').value.toLowerCase();

    const projectName = (id) => {
      const p = data.projects.find((x) => String(x.id) === String(id));
      return p ? p.name : 'Unknown project';
    };

    const filtered = data.resources.filter((r) => {
      const matchesCat = activeCat === 'All' || r.category === activeCat;
      const matchesProject = activeProject === 'all' || String(r.projectId) === activeProject;
      const matchesSearch = r.title.toLowerCase().includes(search) || r.type.toLowerCase().includes(search)
        || projectName(r.projectId).toLowerCase().includes(search);
      return matchesCat && matchesProject && matchesSearch;
    });

    document.getElementById('resourcesGrid').innerHTML = filtered.length ? filtered.map((res) => {
      const info = getIconDetails(res.type);
      const isLink = res.type === 'LINK';
      return `
        <article class="resource-card">
          <div class="res-badge-row">
            <div class="file-icon-box ${info.cls}">
              <i data-lucide="${info.icon}" style="width:18px; height:18px; margin-bottom:2px;"></i>
              <span>${esc(res.type)}</span>
            </div>
            ${info.pill}
          </div>

          <div class="res-footer">
            <div>
              <h2 style="font-size:1.1rem; font-weight:700;">${esc(res.title)}</h2>
              <div style="font-size:0.84rem; color:var(--text-muted); margin-top:3px;">${esc(res.meta)}</div>
              <div style="font-size:0.84rem; color:var(--text-muted); margin-top:2px;">Project: <strong style="color:var(--text-main);">${esc(projectName(res.projectId))}</strong></div>
              <div style="font-size:0.84rem; color:var(--text-muted); margin-top:2px;">Uploaded by ${esc(res.uploadedBy)}</div>
            </div>
            <div class="res-actions">
              <button class="btn btn-outline btn-sm" data-action="${isLink ? 'open' : 'download'}" data-id="${esc(res.id)}">
                ${isLink ? 'Open Link' : '<i data-lucide="download" style="width:14px; height:14px;"></i> Download'}
              </button>
              ${canDelete(data, res) ? `
              <button class="btn btn-outline btn-sm btn-delete" data-action="delete" data-id="${esc(res.id)}" title="Delete" aria-label="Delete ${esc(res.title)}">
                <i data-lucide="trash-2" style="width:14px; height:14px;"></i> Delete
              </button>` : ''}
            </div>
          </div>
        </article>
      `;
    }).join('') : '<p style="color:var(--text-muted);">No resources yet.</p>';

    if (window.lucide) window.lucide.createIcons();
  }

  document.getElementById('resourcesGrid').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const res = workspaceService.getData().resources.find((r) => r.id === btn.dataset.id);
    if (!res) return;

    if (btn.dataset.action === 'delete') {
      if (!confirm(`Delete "${res.title}"? This cannot be undone.`)) return;
      const data = workspaceService.getData();
      data.resources = data.resources.filter((r) => r.id !== res.id);
      await workspaceService.saveData(data);
      renderResources();
      if (!workspaceService.lastError) ui.showToast(`Deleted "${res.title}"`);
    } else if (btn.dataset.action === 'open') {
      if (res.url && /^https?:\/\//i.test(res.url)) {
        window.open(res.url, '_blank', 'noopener');
      } else {
        ui.showToast('This link has no valid address.');
      }
    } else {
      ui.showToast(`Preparing ${res.title}...`);
      const { url, error } = await workspaceService.getResourceDownloadUrl(res.id);
      if (error || !url) {
        ui.showToast(error || 'This resource has no file attached.');
        return;
      }
      window.location.href = url;
    }
  });

  const projectFilter = document.getElementById('resourceProject');
  (function fillProjectFilter() {
    const d = workspaceService.getData();
    projectFilter.innerHTML = '<option value="all">All projects</option>' +
      d.projects.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
    const wanted = new URLSearchParams(window.location.search).get('project');
    if (wanted && d.projects.some((p) => String(p.id) === wanted)) {
      projectFilter.value = wanted;
      activeProject = wanted;
    }
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) document.getElementById('resourceSearch').value = q;
  })();

  projectFilter.addEventListener('change', () => {
    activeProject = projectFilter.value;
    renderResources();
  });

  renderResources();

  document.querySelectorAll('#resourceTabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#resourceTabs .tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeCat = btn.dataset.cat;
      renderResources();
    });
  });

  document.getElementById('resourceSearch').addEventListener('input', renderResources);

  const modal = document.getElementById('uploadModal');
  const urlInput = document.getElementById('resUrl');
  const fileInput = document.getElementById('resFile');
  const catSel = document.getElementById('resCategory');

  function fillProjects() {
    const data = workspaceService.getData();
    document.getElementById('resProject').innerHTML = data.projects.length
      ? data.projects.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')
      : '<option value="">No projects yet</option>';
  }

  urlInput.addEventListener('input', () => {
    if (urlInput.value.trim()) {
      fileInput.value = '';
      catSel.value = 'Links';
    } else if (catSel.value === 'Links') {
      catSel.value = 'Documents';
    }
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length) {
      urlInput.value = '';
      if (catSel.value === 'Links') catSel.value = 'Documents';
    }
  });

  document.getElementById('openUploadBtn').addEventListener('click', () => {
    fillProjects();
    modal.classList.add('open');
  });
  document.getElementById('closeUploadBtn').addEventListener('click', () => modal.classList.remove('open'));

  document.getElementById('uploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const projectId = document.getElementById('resProject').value;
    const title = document.getElementById('resTitle').value.trim();
    if (!projectId) { ui.showToast('Create or join a project first.'); return; }

    const rawUrl = urlInput.value.trim();
    const pickedFile = fileInput.files[0];
    if (!rawUrl && !pickedFile) { ui.showToast('Paste a link or choose a file.'); return; }
    if (rawUrl && pickedFile) { ui.showToast('Add either a link or a file, not both.'); return; }

    if (rawUrl) {
      let url = rawUrl;
      if (!title) { ui.showToast('Enter a resource name.'); return; }
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      const data = workspaceService.getData();
      data.resources.push({
        id: 'res-' + Date.now(),
        projectId,
        title,
        type: 'LINK',
        meta: 'LINK • ' + url.replace(/^https?:\/\//, ''),
        category: 'Links',
        uploadedBy: data.currentUser.name,
        url
      });
      await workspaceService.saveData(data);
      if (workspaceService.lastError) return;
    } else {
      const file = pickedFile;
      const btn = document.getElementById('uploadSubmitBtn');
      btn.disabled = true;
      btn.textContent = 'Uploading...';
      try {
        const ALLOWED = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
                         'txt', 'csv', 'zip', 'rar', '7z', 'odt', 'ods', 'odp', 'mp3', 'mp4'];
        const DOCS = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'txt', 'odt', 'odp'];
        const ext = (file.name.split('.').pop() || '').toLowerCase();
        if (file.size > 25 * 1024 * 1024) { ui.showToast('That file is too large. The limit is 25 MB.'); return; }
        if (!ALLOWED.includes(ext)) { ui.showToast('This file type is not allowed.'); return; }

        let category = catSel.value;
        if (category !== 'Documents' && category !== 'Files') category = DOCS.includes(ext) ? 'Documents' : 'Files';
        const niceTitle = title || file.name.replace(/\.[^.]+$/, '') || 'Untitled file';

        const out = await workspaceService.uploadFileResource({
          projectId,
          title: niceTitle,
          category,
          file,
          ext
        });
        if (!out.success) {
          ui.showToast(out.message || 'Upload failed.');
          return;
        }
      } catch {
        ui.showToast('Cannot reach the server.');
        return;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Add';
      }
    }

    modal.classList.remove('open');
    form.reset();
    renderResources();
    ui.showToast(rawUrl ? 'Link added successfully!' : 'Resource uploaded successfully!');
  });
});