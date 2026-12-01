<?php
// Upload a real file from the person's computer (multipart/form-data).
//   POST fields:  project_id (required), file (required), title (optional), category (optional)
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail('Invalid request method.', 405);
}
$uid = require_login();

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;   // 25 MB (also limited by php.ini upload_max_filesize / post_max_size)
const ALLOWED_EXT = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
                     'txt', 'csv', 'zip', 'rar', '7z', 'odt', 'ods', 'odp', 'mp3', 'mp4'];
const DOCUMENT_EXT = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'txt', 'odt', 'odp'];

// If the file is bigger than post_max_size, PHP throws away the whole request.
if (empty($_FILES) && empty($_POST) && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
    fail('That file is too large. The server allows up to ' . ini_get('post_max_size') . '.', 413);
}

$pid = (int) ($_POST['project_id'] ?? 0);
if (!$pid || !my_role($conn, $pid, $uid)) {
    fail('Choose a project you belong to.', 403);
}

$f = $_FILES['file'] ?? null;
if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
    fail('Choose a file to upload.');
}
if ($f['error'] !== UPLOAD_ERR_OK) {
    $msg = [
        UPLOAD_ERR_INI_SIZE   => 'That file is too large. The server allows up to ' . ini_get('upload_max_filesize') . '.',
        UPLOAD_ERR_FORM_SIZE  => 'That file is too large.',
        UPLOAD_ERR_PARTIAL    => 'The upload was interrupted. Please try again.',
        UPLOAD_ERR_NO_TMP_DIR => 'The server has no temporary folder for uploads.',
        UPLOAD_ERR_CANT_WRITE => 'The server could not save the file.',
        UPLOAD_ERR_EXTENSION  => 'A server extension blocked the upload.',
    ][$f['error']] ?? 'The upload failed.';
    fail($msg, $f['error'] === UPLOAD_ERR_INI_SIZE ? 413 : 400);
}
if ($f['size'] > MAX_UPLOAD_BYTES) {
    fail('That file is too large. The limit is ' . format_bytes(MAX_UPLOAD_BYTES) . '.', 413);
}
if (!is_uploaded_file($f['tmp_name'])) {
    fail('The upload failed.');
}

// keep only a safe version of the original name
$original = preg_replace('/[\x00-\x1F\x7F\\\\\/:*?"<>|]+/u', '_', basename((string) $f['name']));
$original = mb_substr(trim($original), 0, 200);
$ext = strtolower(pathinfo($original, PATHINFO_EXTENSION));
if (!in_array($ext, ALLOWED_EXT, true)) {
    fail('This file type is not allowed. Allowed: ' . strtoupper(implode(', ', ALLOWED_EXT)) . '.', 415);
}

$title = mb_substr(trim($_POST['title'] ?? ''), 0, 100);
if ($title === '') {
    $title = mb_substr(pathinfo($original, PATHINFO_FILENAME), 0, 100) ?: 'Untitled file';
}
$category = trim($_POST['category'] ?? '');
if (!in_array($category, ['Documents', 'Files', 'Links'], true) || $category === 'Links') {
    $category = in_array($ext, DOCUMENT_EXT, true) ? 'Documents' : 'Files';
}

$mime = 'application/octet-stream';
if (function_exists('finfo_open')) {
    $fi = finfo_open(FILEINFO_MIME_TYPE);
    $detected = $fi ? finfo_file($fi, $f['tmp_name']) : false;
    if ($fi) finfo_close($fi);
    if ($detected) $mime = substr($detected, 0, 100);
}

$stored = bin2hex(random_bytes(16)) . '.' . $ext;
$dest = upload_dir() . '/' . $stored;
if (!move_uploaded_file($f['tmp_name'], $dest)) {
    fail('The server could not save the file. Check that backend/uploads is writable.', 500);
}

try {
    $label = strtoupper($ext);
    $meta = $label . ' • ' . format_bytes($f['size']);
    [$rid] = run($conn,
        "INSERT INTO resources (project_id, uploaded_by, resources_name, resource_type, type_label, category,
                                resource_url, meta, file_path, file_name, mime_type, file_size)
         VALUES (?, ?, ?, 'File', ?, ?, '', ?, ?, ?, ?, ?)", 'iisssssssi',
        [$pid, $uid, $title, $label, $category, $meta, $stored, $original, $mime, (int) $f['size']]);
    $url = 'backend/api/download.php?id=' . $rid;
    run($conn, 'UPDATE resources SET resource_url = ? WHERE resource_id = ?', 'si', [$url, $rid]);

    $me = q($conn, 'SELECT name FROM users WHERE user_id = ?', 'i', [$uid])[0]['name'];
    notify_project($conn, $pid, [$uid], 'New resource', $me . ' shared "' . $title . '".');
<<<<<<< HEAD
    log_activity($conn, $pid, $uid, 'resource_added', $me . ' uploaded the file "' . $title . '".');
=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
} catch (Throwable $e) {
    @unlink($dest);
    fail('Server error: ' . $e->getMessage(), 500);
}

json_out([
    'success' => true,
    'resource' => [
        'id' => (string) $rid, 'projectId' => (string) $pid, 'title' => $title, 'type' => $label,
        'meta' => $meta, 'category' => $category, 'uploadedBy' => $me, 'url' => $url,
        'hasFile' => true, 'fileName' => $original, 'fileSize' => (int) $f['size'],
    ],
]);
