<?php
// Shared helpers used by every API file.
require_once __DIR__ . '/../db_online.php';

// Never print PHP warnings into the JSON (they would break the pages); log them instead.
ini_set('display_errors', '0');
ini_set('log_errors', '1');
error_reporting(E_ALL);

date_default_timezone_set('Asia/Manila');
// Make MySQL use the same clock as PHP, so "today", created_at and updated_at all agree.
try { $conn->query("SET time_zone = '" . date('P') . "'"); } catch (Throwable $e) { error_log('time_zone: ' . $e->getMessage()); }
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
    session_start();
}

class UserError extends Exception {}

function json_out($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail($message, $code = 400) {
    json_out(['success' => false, 'message' => $message], $code);
}

function body() {
    $d = json_decode(file_get_contents('php://input'), true);
    return is_array($d) ? $d : [];
}

function require_login() {
    if (empty($_SESSION['user_id'])) {
        fail('Please sign in first.', 401);
    }
    return (int) $_SESSION['user_id'];
}

// SELECT helper -> array of rows
function q($conn, $sql, $types = '', $params = []) {
    $stmt = $conn->prepare($sql);
    if ($types !== '') {
        $stmt->bind_param($types, ...$params);
    }
    $stmt->execute();
    $res = $stmt->get_result();
    $rows = $res ? $res->fetch_all(MYSQLI_ASSOC) : [];
    $stmt->close();
    return $rows;
}

// INSERT / UPDATE / DELETE helper -> [insert_id, affected_rows]
function run($conn, $sql, $types = '', $params = []) {
    $stmt = $conn->prepare($sql);
    if ($types !== '') {
        $stmt->bind_param($types, ...$params);
    }
    $stmt->execute();
    $out = [$stmt->insert_id, $stmt->affected_rows];
    $stmt->close();
    return $out;
}

function initials_of($name) {
    $letters = '';
    foreach (preg_split('/\s+/', trim((string) $name)) as $word) {
        if ($word !== '') {
            $letters .= mb_strtoupper(mb_substr($word, 0, 1));
        }
    }
    $letters = mb_substr($letters, 0, 2);
    return $letters !== '' ? $letters : '?';
}

function fmt_date($value, $format = 'M j, Y') {
    if (!$value) return '';
    $t = strtotime($value);
    return $t === false ? '' : date($format, $t);
}

function default_settings() {
    return [
        'darkMode' => false,
        'deadlineReminders' => true,
        'taskAssignments' => true,
        'projectUpdates' => true,
        'accountVisibility' => true,
        'projectVisibility' => true,
    ];
}

// ---------------------------------------------------------------------------
// Database upgrade: columns that store uploaded files.
// Runs automatically, so you do NOT have to re-import the SQL file.
// ---------------------------------------------------------------------------
function ensure_schema($conn) {
    static $done = false;
<<<<<<< HEAD
    if ($done) return;
    $done = true;

    // Project invitations (accept / decline). Created first and on its own, so a
    // problem with the resources columns below can never stop it.
    try {
        $conn->query("CREATE TABLE IF NOT EXISTS project_invitations (
            invitation_id   INT NOT NULL AUTO_INCREMENT,
            project_id      INT NOT NULL,
            invited_user_id INT NOT NULL,
            invited_by      INT NOT NULL,
            role            ENUM('Owner','Member') NOT NULL DEFAULT 'Member',
            status          ENUM('Pending','Accepted','Declined') NOT NULL DEFAULT 'Pending',
            created_at      TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            responded_at    TIMESTAMP NULL DEFAULT NULL,
            PRIMARY KEY (invitation_id),
            KEY invited_user_id (invited_user_id, status),
            KEY project_id (project_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    } catch (Throwable $e) {
        error_log('GroupSync ensure_schema invitations: ' . $e->getMessage());
    }

    // Activity log (one history per project, shown on the project's Activity tab).
    try {
        $conn->query("CREATE TABLE IF NOT EXISTS project_logs (
            log_id         INT NOT NULL AUTO_INCREMENT,
            project_id     INT NOT NULL,
            actor_id       INT NULL,
            target_user_id INT NULL,
            action         VARCHAR(40) NOT NULL,
            message        VARCHAR(500) NOT NULL,
            created_at     TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (log_id),
            KEY project_created (project_id, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    } catch (Throwable $e) {
        error_log('GroupSync ensure_schema project_logs: ' . $e->getMessage());
    }

    // Columns that store uploaded files.
=======
    if ($done || (isset($_SESSION['schema_v']) && $_SESSION['schema_v'] >= 2)) return;
    $done = true;
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
    try {
        $have = array_column(q($conn, 'SHOW COLUMNS FROM resources'), 'Field');
        $need = [
            'file_path' => 'VARCHAR(255) NULL',
            'file_name' => 'VARCHAR(255) NULL',
            'mime_type' => 'VARCHAR(100) NULL',
            'file_size' => 'BIGINT NULL',
        ];
        foreach ($need as $col => $def) {
            if (!in_array($col, $have, true)) {
                $conn->query("ALTER TABLE resources ADD COLUMN $col $def");
            }
        }
<<<<<<< HEAD
=======
        $_SESSION['schema_v'] = 2;
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
    } catch (Throwable $e) {
        error_log('GroupSync ensure_schema: ' . $e->getMessage());
    }
}
ensure_schema($conn);

// ---------------------------------------------------------------------------
// Membership + settings + notifications (shared by sync / join / upload / ...)
// ---------------------------------------------------------------------------
function my_role($conn, $pid, $uid) {
    $r = q($conn, 'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', 'ii', [(int) $pid, (int) $uid]);
    return $r ? $r[0]['role'] : null;
}

<<<<<<< HEAD
// Name of a user (for log sentences).
function name_of($conn, $uid) {
    $r = q($conn, 'SELECT name FROM users WHERE user_id = ?', 'i', [(int) $uid]);
    return $r ? $r[0]['name'] : 'Someone';
}

// Writes one line in a project's activity log. Never stops the real action if it fails.
// $action examples: project_created, task_created, task_completed, invite_sent,
// invite_accepted, invite_declined, member_removed, role_changed, resource_added ...
function log_activity($conn, $pid, $actor, $action, $message, $target = null) {
    try {
        run($conn, 'INSERT INTO project_logs (project_id, actor_id, target_user_id, action, message) VALUES (?, ?, ?, ?, ?)',
            'iiiss', [(int) $pid, $actor ? (int) $actor : null, $target ? (int) $target : null, $action, mb_substr($message, 0, 500)]);
    } catch (Throwable $e) {
        error_log('GroupSync log_activity: ' . $e->getMessage());
    }
}

=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
function user_settings($conn, $uid, $fresh = false) {
    static $cache = [];
    $uid = (int) $uid;
    if ($fresh || !isset($cache[$uid])) {
        $row = q($conn, 'SELECT settings FROM users WHERE user_id = ?', 'i', [$uid]);
        $saved = $row ? json_decode($row[0]['settings'] ?? '', true) : null;
        $cache[$uid] = array_merge(default_settings(), is_array($saved) ? $saved : []);
    }
    return $cache[$uid];
}

// Creates a notification. $setting is the toggle in Settings that controls it
// (taskAssignments / projectUpdates / deadlineReminders). If that person turned
// it OFF, nothing is created. Returns true when a notification was saved.
function notify($conn, $toUser, $pid, $title, $message, $setting = null) {
    if ($setting !== null) {
        $s = user_settings($conn, $toUser);
        if (empty($s[$setting])) return false;
    }
    run($conn, 'INSERT INTO notifications (user_id, project_id, title, message) VALUES (?, ?, ?, ?)', 'iiss',
        [(int) $toUser, $pid ? (int) $pid : null, $title, $message]);
    return true;
}

// Notify every member of a project except the people in $skip.
function notify_project($conn, $pid, array $skip, $title, $message, $setting = 'projectUpdates') {
    $skip = array_map('intval', $skip);
    foreach (q($conn, 'SELECT user_id FROM project_members WHERE project_id = ?', 'i', [(int) $pid]) as $m) {
        $id = (int) $m['user_id'];
        if (!in_array($id, $skip, true)) notify($conn, $id, $pid, $title, $message, $setting);
    }
}

// Deadline reminders: there is no background job, so they are created when the
// person opens the app. Each reminder is created only once per day.
function generate_deadline_reminders($conn, $uid) {
    if (empty(user_settings($conn, $uid)['deadlineReminders'])) return;

    $today = date('Y-m-d');
    $limit = date('Y-m-d', strtotime('+2 days'));
    $tasks = q($conn,
        "SELECT t.task_name, t.due_date, t.project_id, p.project_name
           FROM tasks t JOIN projects p ON p.project_id = t.project_id
          WHERE t.assigned_to = ? AND t.status <> 'Completed'
            AND t.due_date IS NOT NULL AND t.due_date <= ?
          ORDER BY t.due_date LIMIT 25", 'is', [(int) $uid, $limit]);

    foreach ($tasks as $t) {
        $days = (int) round((strtotime($t['due_date']) - strtotime($today)) / 86400);
        $name = '"' . $t['task_name'] . '" (' . $t['project_name'] . ')';
        if ($days < 0) {
            $msg = $name . ' was due ' . fmt_date($t['due_date']) . ' and is not done yet.';
            $since = '1970-01-01 00:00:00';                    // overdue: remind only once
        } else {
            $when = $days === 0 ? 'today' : ($days === 1 ? 'tomorrow' : 'in 2 days');
            $msg = 'Reminder: ' . $name . ' is due ' . $when . '.';
            $since = $today . ' 00:00:00';                     // upcoming: once per day
        }
        $exists = q($conn, "SELECT 1 FROM notifications WHERE user_id = ? AND title = 'Deadline reminder' AND message = ? AND created_at >= ? LIMIT 1",
                    'iss', [(int) $uid, $msg, $since]);
        if (!$exists) notify($conn, $uid, (int) $t['project_id'], 'Deadline reminder', $msg);
    }
}

// ---------------------------------------------------------------------------
// Uploaded files
// ---------------------------------------------------------------------------
function upload_dir() {
    $dir = __DIR__ . '/../uploads';
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    // Files can only be fetched through download.php (which checks the login + project).
    if (is_dir($dir) && !is_file($dir . '/.htaccess')) {
        @file_put_contents($dir . '/.htaccess',
            "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
    }
    return $dir;
}

function format_bytes($n) {
    $n = (float) $n;
    if ($n >= 1048576) return round($n / 1048576, 1) . ' MB';
    if ($n >= 1024) return round($n / 1024) . ' KB';
    return (int) $n . ' B';
}
