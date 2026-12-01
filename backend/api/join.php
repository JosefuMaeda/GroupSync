<?php
// Join a project with its group code (the user must be signed in).
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail('Invalid request method.', 405);
}

$uid = require_login();
$code = strtoupper(trim(body()['code'] ?? ''));

if ($code === '') {
    fail('Enter a group code.');
}

$rows = q($conn, 'SELECT project_id, project_name FROM projects WHERE group_code = ?', 's', [$code]);
if (!$rows) {
    fail('That group code was not found.', 404);
}

$pid = (int) $rows[0]['project_id'];
$already = q($conn, 'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?', 'ii', [$pid, $uid]);
if (!$already) {
    run($conn, "INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Member')", 'ii', [$pid, $uid]);

    $me = q($conn, 'SELECT name FROM users WHERE user_id = ?', 'i', [$uid])[0]['name'];
    // everyone already in the project hears about it (if their Project Updates toggle is ON)
    notify_project($conn, $pid, [$uid], 'New member', $me . ' joined ' . $rows[0]['project_name'] . '.');
<<<<<<< HEAD
    log_activity($conn, $pid, $uid, 'member_joined', $me . ' joined the project with the group code.');
=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
}

json_out(['success' => true, 'project' => $rows[0]['project_name']]);
