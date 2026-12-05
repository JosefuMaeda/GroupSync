import { WorkspaceRepository } from '../../../application/ports/WorkspaceRepository.js';

export class SupabaseWorkspaceRepo extends WorkspaceRepository {
  constructor(sb) {
    super();
    this.sb = sb;
  }

  async searchWorkspace(query, scope = 'all', limit = 8) {
    const { data } = await this.sb.rpc('search_workspace', {
      p_q: query,
      p_scope: scope,
      p_limit: limit
    });
    return Array.isArray(data) ? data : ((data && data.suggestions) || []);
  }

  async hasActiveSession() {
    if (!this.sb) throw new Error('Supabase is not set up. Check js/main/config.js.');
    const { data } = await this.sb.auth.getSession();
    return Boolean(data && data.session);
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
}