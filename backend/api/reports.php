<?php
// Report numbers for ONE project (or all of them).
//   GET reports.php                      -> all projects together + the list of every project
//   GET reports.php?project_id=3         -> report of project 3
//   GET reports.php?q=Group              -> the project list is filtered by name (for the search box)
require_once __DIR__ . '/bootstrap.php';

$uid = require_login();
$pidParam = $_GET['project_id'] ?? 'all';
$filter = trim((string) ($_GET['q'] ?? ''));

try {
    // every project the person belongs to, each with its own progress
    $projects = q($conn,
        "SELECT p.project_id, p.project_name, p.subtitle, COUNT(t.task_id) AS total,
                COALESCE(SUM(t.status = 'Completed'), 0) AS done
           FROM projects p
           JOIN project_members pm ON pm.project_id = p.project_id AND pm.user_id = ?
           LEFT JOIN tasks t ON t.project_id = p.project_id
          GROUP BY p.project_id, p.project_name, p.subtitle
          ORDER BY p.project_name", 'i', [$uid]);

    $list = [];
    foreach ($projects as $p) {
        if ($filter !== '' && mb_stripos($p['project_name'], $filter) === false) continue;
        $total = (int) $p['total'];
        $done = (int) $p['done'];
        $list[] = ['id' => (string) $p['project_id'], 'name' => $p['project_name'], 'subtitle' => $p['subtitle'] ?? '',
                   'total' => $total, 'completed' => $done, 'progress' => $total ? (int) round($done / $total * 100) : 0];
    }

    // which projects does this report cover?
    $ids = array_map(fn($p) => (int) $p['project_id'], $projects);
    $title = 'All projects';
    if ($pidParam !== 'all' && $pidParam !== '') {
        $pid = (int) $pidParam;
        if (!in_array($pid, $ids, true)) fail('Project not found.', 404);
        $ids = [$pid];
        foreach ($projects as $p) if ((int) $p['project_id'] === $pid) $title = $p['project_name'];
    }
    $in = $ids ? implode(',', $ids) : '0';   // integers only, safe to inline

    $tasks = q($conn,
        "SELECT t.status, t.updated_at, t.due_date, t.assigned_to, u.name AS assignee
           FROM tasks t LEFT JOIN users u ON u.user_id = t.assigned_to
          WHERE t.project_id IN ($in)");

    $total = count($tasks);
    $done = $inProgress = $pending = $overdue = 0;
    $today = date('Y-m-d');
    $monday = strtotime('monday this week 00:00:00');
    $weekly = [0, 0, 0, 0, 0];
    $byPerson = [];

    foreach ($tasks as $t) {
        if ($t['status'] === 'Completed') {
            $done++;
            $idx = (int) floor((strtotime($t['updated_at']) - $monday) / 86400);
            if ($idx >= 0 && $idx < 5) $weekly[$idx]++;
            $who = $t['assignee'] ?: 'Unassigned';
            $byPerson[$who] = ($byPerson[$who] ?? 0) + 1;
        } else {
            if ($t['status'] === 'In Progress') $inProgress++; else $pending++;
            if ($t['due_date'] && $t['due_date'] < $today) $overdue++;
        }
    }

    $contribution = [];
    foreach ($byPerson as $name => $count) {
        $contribution[] = ['name' => $name, 'completed' => $count, 'share' => $done ? (int) round($count / $done * 100) : 0];
    }
    usort($contribution, fn($a, $b) => $b['completed'] <=> $a['completed']);

    json_out([
        'success' => true,
        'projects' => $list,
        'selected' => ['id' => count($ids) === 1 && $pidParam !== 'all' ? (string) $ids[0] : 'all', 'name' => $title],
        'report' => [
            'progress' => $total ? (int) round($done / $total * 100) : 0,
            'total' => $total,
            'completed' => $done,
            'pending' => $total - $done,        // everything not completed (same meaning the page uses now)
            'toDo' => $pending,
            'inProgress' => $inProgress,
            'overdue' => $overdue,
            'weekly' => ['labels' => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], 'counts' => $weekly],
            'contribution' => $contribution,
        ],
    ]);
} catch (Throwable $e) {
    fail('Server error: ' . $e->getMessage(), 500);
}
