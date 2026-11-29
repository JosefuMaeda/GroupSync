<?php
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail('Invalid request method.', 405);
}

$data = body();
$name = trim($data['name'] ?? '');
$email = strtolower(trim($data['email'] ?? ''));
$password = $data['password'] ?? '';

if ($name === '' || $email === '' || $password === '') {
    fail('All fields are required.');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fail('Enter a valid email address.');
}

if (q($conn, 'SELECT user_id FROM users WHERE email = ?', 's', [$email])) {
    fail('Email is already registered.', 409);
}

$hash = password_hash($password, PASSWORD_DEFAULT);
[$newId] = run($conn, "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'Member')", 'sss',
    [mb_substr($name, 0, 100), $email, $hash]);

json_out(['success' => true, 'message' => 'Account created successfully.', 'user_id' => $newId]);
