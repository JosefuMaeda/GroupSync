export class WorkspaceRepository {
  async hasActiveSession() {
    throw new Error('Not implemented');
  }

  async signUp(name, email, password) {
    throw new Error('Not implemented');
  }

  async signIn(email, password) {
    throw new Error('Not implemented');
  }

  async signOut() {
    throw new Error('Not implemented');
  }

  async fetchWorkspace() {
    throw new Error('Not implemented');
  }

  async applyOps(ops) {
    throw new Error('Not implemented');
  }

  async removeResourceFiles(filePaths) {
    throw new Error('Not implemented');
  }

  async respondInvitation(id, action) {
    throw new Error('Not implemented');
  }

  async getNotifications() {
    throw new Error('Not implemented');
  }

  async markNotificationsRead() {
    throw new Error('Not implemented');
  }

  async clearNotifications() {
    throw new Error('Not implemented');
  }

  async searchWorkspace(query, scope, limit) {
    throw new Error('Not implemented');
  }

  async deleteProject(projectId) {
    throw new Error('Not implemented');
  }

  async getProjectActivity(projectId) {
    throw new Error('Not implemented');
  }

  async getResourceDownloadUrl(resourceId) {
    throw new Error('Not implemented');
  }

  async uploadFileResource(params) {
    throw new Error('Not implemented');
  }

  async getReport(projectId, filter) {
    throw new Error('Not implemented');
  }
}