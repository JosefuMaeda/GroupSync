<?php
// Sends an uploaded file to the browser as a real download.
//   GET download.php?id=RESOURCE_ID
// Only people who belong to the resource's project can download it.
require_once __DIR__ . '/bootstrap.php';

$uid = require_login();
$id = (int) ($_GET['id'] ?? 0);

$rows = q($conn, 'SELECT project_id, resources_name, resource_type, resource_url, file_path, file_name, mime_type, file_size
                    FROM resources WHERE resource_id = ?', 'i', [$id]);
if (!$rows || !my_role($conn, (int) $rows[0]['project_id'], $uid)) {
    fail('Resource not found.', 404);
}
$r = $rows[0];
session_write_close();   // do not keep the session locked while a big file is sent

// A link: just go there.
if (empty($r['file_path'])) {
    if (preg_match('#^https?://#i', (string) $r['resource_url'])) {
        header_remove('Content-Type');
        header('Location: ' . $r['resource_url'], true, 302);
        exit;
    }
    fail('This resource has no file attached.', 404);
}

$path = upload_dir() . '/' . basename($r['file_path']);
if (!is_file($path)) {
    fail('The file is missing on the server.', 404);
}

$ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
$name = $r['file_name'] ?: ($r['resources_name'] . '.' . $ext);
if (strtolower(pathinfo($name, PATHINFO_EXTENSION)) !== $ext) $name .= '.' . $ext;
$ascii = preg_replace('/[^A-Za-z0-9._-]+/', '_', $name);

while (ob_get_level() > 0) ob_end_clean();
header_remove('Content-Type');
header('Content-Type: ' . ($r['mime_type'] ?: 'application/octet-stream'));
header('Content-Disposition: attachment; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode($name));
header('Content-Length: ' . filesize($path));
header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, no-store');
readfile($path);
exit;
