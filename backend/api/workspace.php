<?php
// Returns everything the signed-in user can see, in the shape the pages already use.
require_once __DIR__ . '/bootstrap.php';

$uid = require_login();

try {
    $me = q($conn, 'SELECT user_id, name, email, role, color, settings FROM users WHERE user_id = ?', 'i', [$uid]);
    if (!$me) {
        $_SESSION = [];
        fail('Please sign in first.', 401);
    }
    $me = $me[0];

    $saved = json_decode($me['settings'] ?? '', true);
    $settings = array_merge(default_settings(), is_array($saved) ? $saved : []);

    // Create "due today / tomorrow / overdue" notifications (only if that toggle is ON)
    generate_deadline_reminders($conn, $uid);

    $projectRows = q($conn,
        'SELECT p.*, u.name AS creator
           FROM projects p
           JOIN project_members pm ON pm.project_id = p.project_id AND pm.user_id = ?
           JOIN users u ON u.user_id = p.created_by
          ORDER BY p.created_at, p.project_id', 'i', [$uid]);

    $projectIds = array_map('intval', array_column($projectRows, 'project_id'));
    $in = $projectIds ? implode(',', $projectIds) : '0';   // integers only, safe to inline

    $memberRows = q($conn,
        "SELECT pm.project_id, pm.user_id, pm.role, pm.joined_at, u.name, u.email, u.color
           FROM project_members pm
           JOIN users u ON u.user_id = pm.user_id
          WHERE pm.project_id IN ($in)
          ORDER BY pm.joined_at, pm.user_id");

    $taskRows = q($conn,
        "SELECT t.*, p.project_name, u.name AS assignee_name
           FROM tasks t
           JOIN projects p ON p.project_id = t.project_id
           LEFT JOIN users u ON u.user_id = t.assigned_to
          WHERE t.project_id IN ($in)
          ORDER BY t.created_at DESC, t.task_id DESC");

    $resourceRows = q($conn,
        "SELECT r.*, u.name AS uploader
           FROM resources r
           JOIN users u ON u.user_id = r.uploaded_by
          WHERE r.project_id IN ($in)
          ORDER BY r.created_at DESC, r.resource_id DESC");

    $notifRows = q($conn,
        'SELECT notification_id, title, message, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC, notification_id DESC LIMIT 20',
        'i', [$uid]);

    // ---- members (one entry per person, with their role in each project) ----
    $members = [];
    $memberIdsByProject = [];
    foreach ($memberRows as $r) {
        $id = (string) $r['user_id'];
        $pid = (string) $r['project_id'];
        $memberIdsByProject[$pid][] = $id;
        if (!isset($members[$id])) {
            $members[$id] = [
                'id' => $id,
                'initials' => initials_of($r['name']),
                'name' => $r['name'],
                'email' => $r['email'],
                'role' => $r['role'],
                'roles' => [],
                'assigned' => 0,
                'completed' => 0,
                'joined' => fmt_date($r['joined_at']),
                'color' => $r['color'] ?: '#2563EB',
            ];
        }
        $members[$id]['roles'][$pid] = $r['role'];
    }

    // ---- tasks ----
    $columnOf = ['Pending' => 'To Do', 'In Progress' => 'Doing', 'Completed' => 'Done'];
    $tasks = [];
    $totals = [];
    $dones = [];
    foreach ($taskRows as $t) {
        $pid = (string) $t['project_id'];
        $done = $t['status'] === 'Completed';
        $totals[$pid] = ($totals[$pid] ?? 0) + 1;
        if ($done) $dones[$pid] = ($dones[$pid] ?? 0) + 1;

        $aid = $t['assigned_to'] !== null ? (string) $t['assigned_to'] : '';
        if ($aid !== '' && isset($members[$aid])) {
            $members[$aid]['assigned']++;
            if ($done) $members[$aid]['completed']++;
        }

        $tasks[] = [
            'id' => (string) $t['task_id'],
            'projectId' => $pid,
            'title' => $t['task_name'],
            'project' => $t['project_name'],
            'assignee' => $t['assignee_name'] ?? '',
            'assigneeId' => $aid,
            'priority' => $t['priority'],
            'dueDate' => fmt_date($t['due_date']),
            'status' => $t['status'],
            'boardColumn' => $columnOf[$t['status']] ?? 'To Do',
            'completedAt' => $done ? date('c', strtotime($t['updated_at'])) : null,
        ];
    }

    // ---- projects ----
    $projects = [];
    foreach ($projectRows as $p) {
        $pid = (string) $p['project_id'];
        $ids = $memberIdsByProject[$pid] ?? [];
        $total = $totals[$pid] ?? 0;
        $projects[] = [
            'id' => $pid,
            'name' => $p['project_name'],
            'subtitle' => $p['subtitle'] ?? '',
            'description' => $p['description'] ?? '',
            'deadline' => fmt_date($p['deadline'], 'F j, Y'),
            'membersCount' => count($ids),
            'memberIds' => $ids,
            'progress' => $total ? (int) round((($dones[$pid] ?? 0) / $total) * 100) : 0,
            'status' => $p['status'],
            'color' => '#2563EB',
            'icon' => 'folder',
            'createdBy' => $p['creator'],
            'groupCode' => $p['group_code'],
        ];
    }

<<<<<<< HEAD
    // ---- invitations ----
    $invitations = [];
    try {
    foreach (q($conn,
        "SELECT i.invitation_id, i.role, p.project_name, u.name AS inviter
           FROM project_invitations i
           JOIN projects p ON p.project_id = i.project_id
           JOIN users u ON u.user_id = i.invited_by
          WHERE i.invited_user_id = ? AND i.status = 'Pending'
          ORDER BY i.created_at DESC, i.invitation_id DESC", 'i', [$uid]) as $i) {
        $invitations[] = [
            'id' => (string) $i['invitation_id'],
            'project' => $i['project_name'],
            'invitedBy' => $i['inviter'],
            'role' => $i['role'],
        ];
    }
    } catch (Throwable $e) {
        error_log('GroupSync invitations: ' . $e->getMessage());
    }

    // pending invitations other people still have to answer (shown to project owners)
    $sentInvites = [];
    if ($projectIds) {
        foreach (q($conn,
            "SELECT i.invitation_id, i.project_id, i.role, u.name, u.email
               FROM project_invitations i
               JOIN users u ON u.user_id = i.invited_user_id
              WHERE i.project_id IN ($in) AND i.status = 'Pending'
              ORDER BY i.created_at DESC", '') as $i) {
            $sentInvites[] = [
                'id' => (string) $i['invitation_id'],
                'projectId' => (string) $i['project_id'],
                'name' => $i['name'],
                'email' => $i['email'],
                'role' => $i['role'],
            ];
        }
    }

=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
    // ---- resources ----
    $resources = [];
    foreach ($resourceRows as $r) {
        $hasFile = !empty($r['file_path']);
        $resources[] = [
            'id' => (string) $r['resource_id'],
            'projectId' => (string) $r['project_id'],
            'title' => $r['resources_name'],
            'type' => $r['type_label'] ?: strtoupper($r['resource_type']),
            'meta' => $r['meta'] ?? '',
            'category' => $r['category'] ?? '',
            'uploadedBy' => $r['uploader'],
            // uploaded files point to the download endpoint; links keep their own address
            'url' => $hasFile ? 'backend/api/download.php?id=' . (int) $r['resource_id'] : ($r['resource_url'] ?? ''),
            'hasFile' => $hasFile,
            'fileName' => $r['file_name'] ?? '',
            'fileSize' => $r['file_size'] !== null ? (int) $r['file_size'] : null,
        ];
    }

    // ---- notifications ----
    $notifications = [];
    foreach ($notifRows as $n) {
        $notifications[] = [
            'id' => (string) $n['notification_id'],
            'title' => $n['title'],
            'text' => $n['message'],
            'time' => fmt_date($n['created_at'], 'M j, g:i A'),
            'read' => (bool) $n['is_read'],
        ];
    }

    json_out([
        'success' => true,
        'data' => [
            'currentUser' => [
                'id' => (string) $me['user_id'],
                'name' => $me['name'],
                'initials' => initials_of($me['name']),
                'role' => $me['role'] === 'Admin' ? 'Owner/Admin' : 'Member',
                'email' => $me['email'],
            ],
            'projects' => $projects,
            'tasks' => $tasks,
            'members' => array_values($members),
            'resources' => $resources,
<<<<<<< HEAD
            // the bell only shows invitations now, so no activity notifications are sent to the page
            'notifications' => [],
            'invitations' => $invitations,
            'sentInvites' => $sentInvites,
            'unreadNotifications' => 0,
=======
            'notifications' => $notifications,
            'unreadNotifications' => count(array_filter($notifications, fn($n) => !$n['read'])),
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
            'settings' => $settings,
        ],
    ]);
} catch (Throwable $e) {
    fail('Server error: ' . $e->getMessage(), 500);
}
