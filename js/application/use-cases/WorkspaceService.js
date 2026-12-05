import {
  cloneWorkspace,
  createEmptyWorkspace,
  computeWorkspaceOps,
  getProjectMembers,
  currentMemberId
} from '../../domain/workspace.js';

export class WorkspaceService {
  constructor(workspaceRepo, notifier) {
    this.repo = workspaceRepo;
    this.notifier = notifier;
    this.cache = null;
    this.snapshot = null;
    this.initPromise = null;
    this.lastError = null;
  }

  async hasActiveSession() {
    return this.repo.hasActiveSession();
  }

  async signUp(name, email, password) {
    return this.repo.signUp(name, email, password);
  }

  async signIn(email, password) {
    return this.repo.signIn(email, password);
  }

  async searchWorkspace(query, scope = 'all', limit = 8) {
    const res = await this.repo.searchWorkspace(query, scope, limit);
    if (res && res.unauthorized) {
      await this.repo.signOut();
      this.notifier.redirect('index.html');
      return [];
    }
    return Array.isArray(res) ? res : (res && res.suggestions) || [];
  }

  init() {
    if (!this.initPromise) this.initPromise = this._load();
    return this.initPromise;
  }

  getData() {
    if (!this.cache) {
      console.warn('GroupSync: call await Storage.init() before getData().');
      this.cache = createEmptyWorkspace();
      this.snapshot = cloneWorkspace(this.cache);
    }
    return this.cache;
  }

  async saveData(data) {
    this.lastError = null;
    const ops = computeWorkspaceOps(this.snapshot, data);

    if (ops.length) {
      const { deletedFiles, error } = await this.repo.applyOps(ops);
      if (error) {
        this.lastError = error;
        this.notifier.showError(error);
      } else if (deletedFiles && deletedFiles.length) {
        await this.repo.removeResourceFiles(deletedFiles);
      }
    }

    await this._load();
    return !this.lastError;
  }

  async uploadFileResource(payload) {
    const res = await this.repo.uploadFileResource(payload);
    if (res && res.success) {
      await this._load();
    }
    return res || { success: false, message: 'Upload failed.' };
  }

  async getResourceDownloadUrl(resourceId) {
    return this.repo.getResourceDownloadUrl(resourceId);
  }

  async getProjectActivity(projectId) {
    return this.repo.getProjectActivity(projectId);
  }

  async deleteProject(projectId) {
    const res = await this.repo.deleteProject(projectId);
    if (res && res.success) {
      await this._load();
    }
    return res;
  }

  async getReport(projectId = 'all', filter = '') {
    const res = await this.repo.getReport(projectId, filter);
    if (res && res.unauthorized) {
      await this.repo.signOut();
      this.notifier.redirect('index.html');
      return null;
    }
    if (!res || res.success === false) {
      if (res && res.message) this.notifier.showError(res.message);
      return null;
    }
    return res;
  }

  async resetDemoData() {
    await this._load();
    return this.cache;
  }

  getProjectMembers(data, proj) {
    return getProjectMembers(data, proj);
  }

  currentMemberId(data) {
    return currentMemberId(data);
  }

  async logout() {
    try {
      await this.repo.signOut();
    } catch {
      // ignore sign-out errors and redirect anyway
    } finally {
      this.notifier.redirect('index.html');
    }
  }

  async respondInvitation(id, action) {
    const res = await this.repo.respondInvitation(id, action);
    return (res && res.message) || (action === 'accept' ? 'You joined the project!' : 'Invitation declined.');
  }

  async getNotifications() {
    return this.repo.getNotifications();
  }

  async markNotificationsRead() {
    await this.repo.markNotificationsRead();
  }

  async clearNotifications() {
    await this.repo.clearNotifications();
  }

  async _load() {
    let ok = false;
    try {
      const signedIn = await this.repo.hasActiveSession();
      if (!signedIn) {
        this.cache = createEmptyWorkspace();
        this.snapshot = cloneWorkspace(this.cache);
        this.notifier.redirect('index.html');
        return false;
      }

      const { data, error, unauthorized } = await this.repo.fetchWorkspace();
      if (error) {
        if (unauthorized) {
          await this.repo.signOut();
          this.notifier.redirect('index.html');
        } else {
          this.notifier.showError(error);
        }
        this.cache = createEmptyWorkspace();
      } else {
        this.cache = data;
        ok = true;
      }
    } catch (e) {
      this.notifier.showError(e.message || 'Cannot reach Supabase. Check your internet connection.');
      this.cache = createEmptyWorkspace();
    }

    this.snapshot = cloneWorkspace(this.cache);
    return ok;
  }
}