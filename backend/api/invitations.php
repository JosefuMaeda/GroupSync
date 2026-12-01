<?php
// Answer a project invitation: accept it (join the project) or decline it.
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail('Invalid request method.', 405);
}

$uid = require_login();
$b = body();
$id = (int) ($b['id'] ?? 0);
$action = $b['action'] ?? '';

if (!$id || !in_array($action, ['accept', 'decline'], true)) {
    fail('Invalid request.');
}

try {
    $conn->begin_transaction();

    // only the invited person can answer, and only while it is still pending
    $inv = q($conn,
        "SELECT i.project_id, i.invited_by, i.role, p.project_name
           FROM project_invitations i
           JOIN projects p ON p.project_id = i.project_id
          WHERE i.invitation_id = ? AND i.invited_user_id = ? AND i.status = 'Pending'",
        'ii', [$id, $uid]);
    if (!$inv) {
        throw new UserError('This invitation is no longer available.');
    }
    $inv = $inv[0];
    $pid = (int) $inv['project_id'];

    $me = q($conn, 'SELECT name FROM users WHERE user_id = ?', 'i', [$uid])[0]['name'];

    if ($action === 'accept') {
        if (!my_role($conn, $pid, $uid)) {
            $role = $inv['role'] === 'Owner' ? 'Owner' : 'Member';
            run($conn, 'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)', 'iis', [$pid, $uid, $role]);
        }
        run($conn, "UPDATE project_invitations SET status = 'Accepted', responded_at = NOW() WHERE invitation_id = ?", 'i', [$id]);
        notify($conn, (int) $inv['invited_by'], $pid, 'Invitation accepted',
            $me . ' accepted your invitation to ' . $inv['project_name'] . '.', 'projectUpdates');
        log_activity($conn, $pid, $uid, 'invite_accepted',
            $me . ' accepted ' . name_of($conn, (int) $inv['invited_by']) . '\'s invitation and joined as ' . $inv['role'] . '.', (int) $inv['invited_by']);
        $conn->commit();
        json_out(['success' => true, 'message' => 'You joined ' . $inv['project_name'] . '!']);
    }

    run($conn, "UPDATE project_invitations SET status = 'Declined', responded_at = NOW() WHERE invitation_id = ?", 'i', [$id]);
    notify($conn, (int) $inv['invited_by'], $pid, 'Invitation declined',
        $me . ' declined your invitation to ' . $inv['project_name'] . '.', 'projectUpdates');
    log_activity($conn, $pid, $uid, 'invite_declined',
        $me . ' declined ' . name_of($conn, (int) $inv['invited_by']) . '\'s invitation.', (int) $inv['invited_by']);
    $conn->commit();
    json_out(['success' => true, 'message' => 'Invitation declined.']);
} catch (UserError $e) {
    $conn->rollback();
    fail($e->getMessage());
} catch (Throwable $e) {
    $conn->rollback();
    fail('Server error: ' . $e->getMessage(), 500);
}
