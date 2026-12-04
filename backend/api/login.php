<?php
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail('Invalid request method.', 405);
}

const MAX_FAILS_PER_ACCOUNT = 5;    // wrong passwords for one email from one IP
const MAX_FAILS_PER_IP      = 20;   // wrong passwords from one IP, any email
const LOCK_MINUTES          = 15;

$data = body();
$email = is_string($data['email'] ?? null) ? trim($data['email']) : '';
$password = is_string($data['password'] ?? null) ? $data['password'] : '';

if ($email === '' || $password === '') {
    fail('Email and password are required.');
}

// ---- brute-force protection (fails open: if this breaks, login still works) ----
$emailKey = hash('sha256', strtolower($email));
$ip = substr((string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'), 0, 45);

function login_limit_ready($conn) {
    try {
        $conn->query("CREATE TABLE IF NOT EXISTS login_attempts (
            attempt_id   INT NOT NULL AUTO_INCREMENT,
            email_hash   CHAR(64) CHARACTER SET ascii NOT NULL,
            ip           VARCHAR(45) CHARACTER SET ascii NOT NULL,
            attempted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (attempt_id),
            KEY email_ip_time (email_hash, ip, attempted_at),
            KEY ip_time (ip, attempted_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        return true;
    } catch (Throwable $e) {
        error_log('GroupSync login_attempts: ' . $e->getMessage());
        return false;
    }
}

function login_is_locked($conn, $emailKey, $ip) {
    try {
        $w = 'attempted_at > (NOW() - INTERVAL ' . LOCK_MINUTES . ' MINUTE)';
        $a = (int) q($conn, "SELECT COUNT(*) AS c FROM login_attempts WHERE email_hash = ? AND ip = ? AND $w", 'ss', [$emailKey, $ip])[0]['c'];
        $b = (int) q($conn, "SELECT COUNT(*) AS c FROM login_attempts WHERE ip = ? AND $w", 's', [$ip])[0]['c'];
        return $a >= MAX_FAILS_PER_ACCOUNT || $b >= MAX_FAILS_PER_IP;
    } catch (Throwable $e) {
        error_log('GroupSync login_is_locked: ' . $e->getMessage());
        return false;
    }
}

$limitOn = login_limit_ready($conn);
if ($limitOn && login_is_locked($conn, $emailKey, $ip)) {
    fail('Too many failed attempts. Please try again in ' . LOCK_MINUTES . ' minutes.', 429);
}

$rows = q($conn, 'SELECT user_id, name, email, password, role FROM users WHERE email = ?', 's', [$email]);

if (!$rows || !password_verify($password, $rows[0]['password'])) {
    if ($limitOn) {
        try {
            run($conn, 'INSERT INTO login_attempts (email_hash, ip) VALUES (?, ?)', 'ss', [$emailKey, $ip]);
            run($conn, 'DELETE FROM login_attempts WHERE attempted_at < (NOW() - INTERVAL 1 DAY)');
        } catch (Throwable $e) {
            error_log('GroupSync login_attempts insert: ' . $e->getMessage());
        }
    }
    fail('Invalid email or password.', 401);
}

if ($limitOn) {
    try {
        run($conn, 'DELETE FROM login_attempts WHERE email_hash = ? AND ip = ?', 'ss', [$emailKey, $ip]);
    } catch (Throwable $e) {
        error_log('GroupSync login_attempts clear: ' . $e->getMessage());
    }
}

$user = $rows[0];
unset($user['password']);

session_regenerate_id(true);
$_SESSION['user_id'] = (int) $user['user_id'];

json_out(['success' => true, 'message' => 'Login successful.', 'user' => $user]);
