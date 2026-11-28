<?php
// Shared helpers used by every API file.
require_once __DIR__ . '/../db.php';   // creates $conn

date_default_timezone_set('Asia/Manila');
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
