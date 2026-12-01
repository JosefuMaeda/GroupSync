<?php
// Signs the user out: clears the session data AND deletes the session cookie.
require_once __DIR__ . '/bootstrap.php';

$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $p = session_get_cookie_params();
    setcookie(session_name(), '', [
        'expires'  => time() - 42000,
        'path'     => $p['path'] ?: '/',
        'domain'   => $p['domain'],
        'secure'   => $p['secure'],
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}
if (session_status() === PHP_SESSION_ACTIVE) {
    session_destroy();
}
header('Clear-Site-Data: "cache"');
json_out(['success' => true]);
