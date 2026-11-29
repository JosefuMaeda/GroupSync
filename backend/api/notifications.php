<?php
// POST {"action":"markRead"}            -> marks all of my notifications as read
// POST {"action":"markRead","id":12}    -> marks one as read
// POST {"action":"clear"}               -> deletes all of my notifications
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail('Invalid request method.', 405);
}
$uid = require_login();
$d = body();

switch ($d['action'] ?? '') {
    case 'markRead':
        if (!empty($d['id'])) {
            run($conn, 'UPDATE notifications SET is_read = 1 WHERE user_id = ? AND notification_id = ?', 'ii', [$uid, (int) $d['id']]);
        } else {
            run($conn, 'UPDATE notifications SET is_read = 1 WHERE user_id = ?', 'i', [$uid]);
        }
        break;
    case 'clear':
        run($conn, 'DELETE FROM notifications WHERE user_id = ?', 'i', [$uid]);
        break;
    default:
        fail('Unknown action.');
}
json_out(['success' => true]);
