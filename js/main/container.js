import * as Calculations from '../domain/services/calculations.js';
import { createSupabaseClient } from '../adapters/outbound/supabase/client.js';
import { SupabaseWorkspaceRepo } from '../adapters/outbound/supabase/SupabaseWorkspaceRepo.js';
import { BrowserNotifier } from '../adapters/outbound/browser/BrowserNotifier.js';
import { WorkspaceService } from '../application/use-cases/WorkspaceService.js';
import { computeWorkspaceOps } from '../domain/workspace.js';
import { createUI } from '../adapters/inbound/ui.js';

window.GroupSync = window.GroupSync || {};

const sb = createSupabaseClient(window.GROUPSYNC_CONFIG || {});
const workspaceRepo = new SupabaseWorkspaceRepo(sb);
const notifier = new BrowserNotifier();
const workspaceService = new WorkspaceService(workspaceRepo, notifier);
const ui = createUI(workspaceService);

// Legacy globals preserved for zero-breakage migration
window.GroupSync.sb = sb;
window.GroupSync.Calculations = Calculations;
window.GroupSync.UI = ui;
window.GroupSync.Storage = {
  get lastError() { return workspaceService.lastError; },
  set lastError(val) { workspaceService.lastError = val; },
  init: () => workspaceService.init(),
  getData: () => workspaceService.getData(),
  saveData: (data) => workspaceService.saveData(data),
  resetDemoData: () => workspaceService.resetDemoData(),
  getProjectMembers: (data, proj) => workspaceService.getProjectMembers(data, proj),
  currentMemberId: (data) => workspaceService.currentMemberId(data),
  _computeOps: computeWorkspaceOps
};

export const container = {
  sb,
  workspaceService,
  calculations: Calculations,
  ui
};