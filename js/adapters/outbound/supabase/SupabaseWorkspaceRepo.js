import { WorkspaceRepository } from '../../../application/ports/WorkspaceRepository.js';

export class SupabaseWorkspaceRepo extends WorkspaceRepository {
  constructor(sb) {
    super();
    this.sb = sb;
  }

  async hasActiveSession() {
    if (!this.sb) throw new Error('Supabase is not set up. Check js/main/config.js.');
    const { data } = await this.sb.auth.getSession();
    return Boolean(data && data.session);
  }

  async signUp(name, email, password) {
    return this.sb.auth.signUp({
      email,
      password,
      options: { data: { name } }
    });
  }

  async signIn(email, password) {
    return this.sb.auth.signInWithPassword({ email, password });
  }

  async signOut() {
    if (this.sb) await this.sb.auth.signOut();
  }

  async fetchWorkspace() {
    const { data, error, status } = await this.sb.rpc('get_workspace');
    if (error) {
      return {
        data: null,
        error: error.message || 'Could not load your data.',
        unauthorized: error.code === 'PT401' || status === 401
      };
    }
    return { data, error: null, unauthorized: false };
  }

  async applyOps(ops) {
    const { data, error } = await this.sb.rpc('apply_ops', { ops });
    if (error) {
      return { deletedFiles: [], error: error.message || 'Could not save your changes.' };
    }
    return { deletedFiles: (data && data.deletedFiles) || [], error: null };
  }

  async removeResourceFiles(filePaths) {
    try {
      await this.sb.storage.from('resources').remove(filePaths);
    } catch (e) {
      console.warn('Could not remove file from storage:', e);
    }
  }

  async respondInvitation(id, action) {
    const { data, error } = await this.sb.rpc('respond_invitation', {
      p_id: Number(id),
      p_action: action
    });
    if (error) throw error;
    return data;
  }

  async getNotifications() {
    try {
      const { data } = await this.sb.rpc('get_my_notifications');
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  async markNotificationsRead() {
    await this.sb.rpc('mark_notifications_read');
  }

  async clearNotifications() {
    await this.sb.rpc('clear_notifications');
  }

  async searchWorkspace(query, scope = 'all', limit = 8) {
    const { data, error, status } = await this.sb.rpc('search_workspace', {
      p_q: query,
      p_scope: scope,
      p_limit: limit
    });
    if (status === 401) return { suggestions: [], unauthorized: true };
    if (error) return { suggestions: [], error: error.message };
    const list = Array.isArray(data) ? data : ((data && data.suggestions) || []);
    return { suggestions: list, error: null };
  }

  async deleteProject(projectId) {
    const { data: res, error } = await this.sb.rpc('delete_project', {
      p_project_id: Number(projectId)
    });
    if (error || !res || res.success === false) {
      return {
        success: false,
        message: (error && error.message) || (res && res.message) || 'Could not delete the project.'
      };
    }
    if (res.deletedFiles && res.deletedFiles.length) {
      await this.removeResourceFiles(res.deletedFiles);
    }
    return { success: true, message: res.message || 'Project deleted.' };
  }

  async getProjectActivity(projectId) {
    const { data, error } = await this.sb.rpc('get_activity', {
      p_project_id: Number(projectId)
    });
    if (error) return { success: false, message: error.message };
    return data || { success: true, logs: [] };
  }

  async getResourceDownloadUrl(resourceId) {
    const { data: f, error } = await this.sb.rpc('get_resource_file', {
      p_id: Number(resourceId)
    });
    if (error || !f || !f.path) {
      return { url: null, error: 'This resource has no file attached.' };
    }
    const { data: signed, error: signErr } = await this.sb.storage
      .from('resources')
      .createSignedUrl(f.path, 60, { download: f.name || true });
    if (signErr) return { url: null, error: signErr.message };
    return { url: signed.signedUrl, error: null };
  }

  async uploadFileResource({ projectId, title, category, file, ext }) {
    const path = `${projectId}/${crypto.randomUUID()}.${ext}`;
    const up = await this.sb.storage.from('resources').upload(path, file, {
      contentType: file.type || 'application/octet-stream',
      upsert: false
    });
    if (up.error) {
      return { success: false, message: up.error.message || 'Upload failed.' };
    }

    const { data: out, error } = await this.sb.rpc('add_file_resource', {
      p_project_id: Number(projectId),
      p_title: title,
      p_category: category,
      p_path: path,
      p_file_name: file.name,
      p_mime: file.type || 'application/octet-stream',
      p_size: file.size
    });

    if (error || !out || out.success === false) {
      await this.removeResourceFiles([path]);
      return {
        success: false,
        message: (error && error.message) || (out && out.message) || 'Upload failed.'
      };
    }

    return { success: true };
  }

  async getReport(projectId = 'all', filter = '') {
    const { data, error, status } = await this.sb.rpc('get_report', {
      p_project_id: projectId || 'all',
      p_filter: filter || ''
    });
    if (status === 401) return { unauthorized: true };
    if (error) return { success: false, message: error.message };
    return data;
  }
}