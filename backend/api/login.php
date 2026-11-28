<?php
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail('Invalid request method.', 405);
}

$data = body();
$email = trim($data['email'] ?? '');
$password = $data['password'] ?? '';

if ($email === '' || $password === '') {
    fail('Email and password are required.');
}

$rows = q($conn, 'SELECT user_id, name, email, password, role FROM users WHERE email = ?', 's', [$email]);

if (!$rows || !password_verify($password, $rows[0]['password'])) {
    fail('Invalid email or password.', 401);
}

$user = $rows[0];
unset($user['password']);

session_regenerate_id(true);
$_SESSION['user_id'] = (int) $user['user_id'];

json_out(['success' => true, 'message' => 'Login successful.', 'user' => $user]);
