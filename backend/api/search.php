<?php
// Search suggestions while typing.
//   GET search.php?q=Group                -> projects, tasks, members, resources that match
//   GET search.php?q=Group&scope=projects -> only projects   (projects | tasks | members | resources | all)
//   optional: &limit=8 (max 20)
// Only things from projects the signed-in user belongs to are returned.
require_once __DIR__ . '/bootstrap.php';

$uid = require_login();
$qtext = trim((string) ($_GET['q'] ?? ''));
$scope = $_GET['scope'] ?? 'all';
$limit = max(1, min(20, (int) ($_GET['limit'] ?? 8)));

if ($qtext === '') {
    json_out(['success' => true, 'query' => '', 'suggestions' => []]);
}

// escape % and _ so the person's text is matched literally
$esc = addcslashes(mb_substr($qtext, 0, 60), '%_\\');
$any = '%' . $esc . '%';
$starts = $esc . '%';
$out = [];

try {
    if ($scope === 'all' || $scope === 'projects') {
        $rows = q($conn,
            'SELECT p.project_id, p.project_name, p.subtitle
               FROM projects p JOIN project_members pm ON pm.project_id = p.project_id AND pm.user_id = ?
              WHERE p.project_name LIKE ? OR p.subtitle LIKE ?
              ORDER BY (p.project_name LIKE ?) DESC, p.project_name LIMIT ' . $limit,
            'isss', [$uid, $any, $any, $starts]);
        foreach ($rows as $r) {
            $out[] = ['type' => 'project', 'id' => (string) $r['project_id'], 'label' => $r['project_name'],
                      'sublabel' => $r['subtitle'] ?? '',
                      'url' => 'project-details.html?id=' . $r['project_id'],
                      'reportUrl' => 'reports.html?project=' . $r['project_id']];
        }
    }
    if ($scope === 'all' || $scope === 'tasks') {
        $rows = q($conn,
            'SELECT t.task_id, t.task_name, p.project_name, p.project_id
               FROM tasks t JOIN projects p ON p.project_id = t.project_id
               JOIN project_members pm ON pm.project_id = p.project_id AND pm.user_id = ?
              WHERE t.task_name LIKE ?
              ORDER BY (t.task_name LIKE ?) DESC, t.task_name LIMIT ' . $limit,
            'iss', [$uid, $any, $starts]);
        foreach ($rows as $r) {
            $out[] = ['type' => 'task', 'id' => (string) $r['task_id'], 'label' => $r['task_name'],
                      'sublabel' => $r['project_name'],
                      'url' => 'tasks.html?project=' . $r['project_id'] . '&q=' . rawurlencode($r['task_name'])];
        }
    }
    if ($scope === 'all' || $scope === 'members') {
        $rows = q($conn,
            'SELECT u.user_id, u.name, u.email, MIN(pm2.project_id) AS project_id
               FROM users u
               JOIN project_members pm2 ON pm2.user_id = u.user_id
               JOIN project_members me ON me.project_id = pm2.project_id AND me.user_id = ?
              WHERE u.name LIKE ? OR u.email LIKE ?
              GROUP BY u.user_id, u.name, u.email
              ORDER BY (u.name LIKE ?) DESC, u.name LIMIT ' . $limit,
            'isss', [$uid, $any, $any, $starts]);
        foreach ($rows as $r) {
            $out[] = ['type' => 'member', 'id' => (string) $r['user_id'], 'label' => $r['name'],
                      'sublabel' => $r['email'],
                      'url' => 'members.html?project=' . $r['project_id'] . '&q=' . rawurlencode($r['name'])];
        }
    }
    if ($scope === 'all' || $scope === 'resources') {
        $rows = q($conn,
            'SELECT r.resource_id, r.resources_name, p.project_name
               FROM resources r JOIN projects p ON p.project_id = r.project_id
               JOIN project_members pm ON pm.project_id = p.project_id AND pm.user_id = ?
              WHERE r.resources_name LIKE ?
              ORDER BY (r.resources_name LIKE ?) DESC, r.resources_name LIMIT ' . $limit,
            'iss', [$uid, $any, $starts]);
        foreach ($rows as $r) {
            $out[] = ['type' => 'resource', 'id' => (string) $r['resource_id'], 'label' => $r['resources_name'],
                      'sublabel' => $r['project_name'],
                      'url' => 'resources.html?q=' . rawurlencode($r['resources_name'])];
        }
    }
    json_out(['success' => true, 'query' => $qtext, 'suggestions' => $out]);
} catch (Throwable $e) {
    fail('Server error: ' . $e->getMessage(), 500);
}
