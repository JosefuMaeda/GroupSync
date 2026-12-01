<?php
// GET ?project_id=ID  ->  the activity log of ONE project (newest first).
// Only people who belong to that project can read it.
require_once __DIR__ . '/bootstrap.php';

$uid = require_login();
$pid = (int) ($_GET['project_id'] ?? 0);
if (!$pid || !my_role($conn, $pid, $uid)) {
    fail('You are not a member of this project.', 403);
}

try {
    $today = date('Y-m-d');
    $yesterday = date('Y-m-d', strtotime('-1 day'));
    $logs = [];
    foreach (q($conn,
        "SELECT l.log_id, l.action, l.message, l.created_at, u.name AS actor
           FROM project_logs l
           LEFT JOIN users u ON u.user_id = l.actor_id
          WHERE l.project_id = ?
          ORDER BY l.created_at DESC, l.log_id DESC
          LIMIT 300", 'i', [$pid]) as $r) {
        $day = fmt_date($r['created_at'], 'Y-m-d');
        $logs[] = [
            'id'     => (string) $r['log_id'],
            'action' => $r['action'],
            'text'   => $r['message'],
            'actor'  => $r['actor'] ?? '',
            'time'   => fmt_date($r['created_at'], 'g:i A'),
            'day'    => $day === $today ? 'Today' : ($day === $yesterday ? 'Yesterday' : fmt_date($r['created_at'], 'M j, Y')),
        ];
    }
    json_out(['success' => true, 'logs' => $logs]);
} catch (Throwable $e) {
    fail('Could not load the activity log.', 500);
}
