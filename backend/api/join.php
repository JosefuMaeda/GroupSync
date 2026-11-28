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
    $owners = q($conn, "SELECT user_id FROM project_members WHERE project_id = ? AND role = 'Owner'", 'i', [$pid]);
    foreach ($owners as $o) {
        run($conn, 'INSERT INTO notifications (user_id, project_id, title, message) VALUES (?, ?, ?, ?)', 'iiss',
            [(int) $o['user_id'], $pid, 'New member', $me . ' joined ' . $rows[0]['project_name'] . '.']);
    }
}

json_out(['success' => true, 'project' => $rows[0]['project_name']]);
