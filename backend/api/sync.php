<?php
// Applies a list of changes sent by js/storage.js (create/update/delete).
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail('Invalid request method.', 405);
}

$uid = require_login();
$ops = body()['ops'] ?? [];
if (!is_array($ops)) {
    fail('Nothing to save.');
}

function my_role($conn, $pid, $uid) {
    $r = q($conn, 'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', 'ii', [$pid, $uid]);
    return $r ? $r[0]['role'] : null;
}

function notify($conn, $toUser, $pid, $title, $message) {
    run($conn, 'INSERT INTO notifications (user_id, project_id, title, message) VALUES (?, ?, ?, ?)', 'iiss',
        [$toUser, $pid, $title, $message]);
}

function to_date($s) {
    $s = trim((string) $s);
    if ($s === '') return null;
    $t = strtotime($s);
    return $t === false ? null : date('Y-m-d', $t);
}

function priority_of($v) {
    return in_array($v, ['Low', 'Medium', 'High'], true) ? $v : 'Medium';
}

function status_of($v) {
    if ($v === 'Done') return 'Completed';
    return in_array($v, ['Pending', 'In Progress', 'Completed'], true) ? $v : 'Pending';
}

$myName = q($conn, 'SELECT name FROM users WHERE user_id = ?', 'i', [$uid])[0]['name'];

try {
    $conn->begin_transaction();

    foreach ($ops as $op) {
        switch ($op['op'] ?? '') {

            case 'createProject': {
                $name = mb_substr(trim($op['name'] ?? ''), 0, 100);
                if ($name === '') throw new UserError('Project name is required.');
                $subtitle = mb_substr(trim($op['subtitle'] ?? ''), 0, 150);
                $desc = trim($op['description'] ?? '');
                $deadline = to_date($op['deadline'] ?? '');

                $code = null;
                for ($i = 0; $i < 30 && !$code; $i++) {
                    $c = 'GS-' . random_int(1000, 9999);
                    if (!q($conn, 'SELECT 1 FROM projects WHERE group_code = ?', 's', [$c])) $code = $c;
                }
                if (!$code) throw new UserError('Could not make a group code. Try again.');

                [$pid] = run($conn,
                    "INSERT INTO projects (project_name, subtitle, description, deadline, status, group_code, created_by)
                     VALUES (?, ?, ?, ?, 'In Progress', ?, ?)", 'sssssi',
                    [$name, $subtitle, $desc, $deadline, $code, $uid]);
                run($conn, "INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Owner')", 'ii', [$pid, $uid]);
                break;
            }

            case 'createTask': {
                $pid = (int) ($op['projectId'] ?? 0);
                if (!$pid || !my_role($conn, $pid, $uid)) throw new UserError('Choose a project you belong to.');
                $title = mb_substr(trim($op['title'] ?? ''), 0, 100);
                if ($title === '') throw new UserError('Task title is required.');

                $assignee = !empty($op['assigneeId']) ? (int) $op['assigneeId'] : null;
                if ($assignee && !my_role($conn, $pid, $assignee)) $assignee = null;

                run($conn,
                    'INSERT INTO tasks (project_id, assigned_to, task_name, priority, due_date, status) VALUES (?, ?, ?, ?, ?, ?)',
                    'iissss',
                    [$pid, $assignee, $title, priority_of($op['priority'] ?? ''), to_date($op['dueDate'] ?? ''), status_of($op['status'] ?? '')]);

                if ($assignee && $assignee !== $uid) {
                    notify($conn, $assignee, $pid, 'New task', $myName . ' assigned you "' . $title . '".');
                }
                break;
            }

            case 'updateTask': {
                $id = (int) ($op['id'] ?? 0);
                $t = q($conn, 'SELECT project_id, task_name, assigned_to FROM tasks WHERE task_id = ?', 'i', [$id]);
                if (!$t || !my_role($conn, (int) $t[0]['project_id'], $uid)) throw new UserError('Task not found.');
                $pid = (int) $t[0]['project_id'];

                $sets = [];
                $types = '';
                $vals = [];
                if (isset($op['title'])) {
                    $sets[] = 'task_name = ?'; $types .= 's'; $vals[] = mb_substr(trim($op['title']), 0, 100);
                }
                if (isset($op['status'])) {
                    $sets[] = 'status = ?'; $types .= 's'; $vals[] = status_of($op['status']);
                }
                if (isset($op['priority'])) {
                    $sets[] = 'priority = ?'; $types .= 's'; $vals[] = priority_of($op['priority']);
                }
                if (array_key_exists('dueDate', $op)) {
                    $sets[] = 'due_date = ?'; $types .= 's'; $vals[] = to_date($op['dueDate']);
                }
                if (array_key_exists('assigneeId', $op)) {
                    $a = !empty($op['assigneeId']) ? (int) $op['assigneeId'] : null;
                    if ($a && !my_role($conn, $pid, $a)) $a = null;
                    $sets[] = 'assigned_to = ?'; $types .= 'i'; $vals[] = $a;
                    if ($a && $a !== $uid && $a !== (int) $t[0]['assigned_to']) {
                        notify($conn, $a, $pid, 'New task', $myName . ' assigned you "' . $t[0]['task_name'] . '".');
                    }
                }
                if ($sets) {
                    $types .= 'i';
                    $vals[] = $id;
                    run($conn, 'UPDATE tasks SET ' . implode(', ', $sets) . ', updated_at = NOW() WHERE task_id = ?', $types, $vals);
                }
                break;
            }

            case 'deleteTask': {
                $id = (int) ($op['id'] ?? 0);
                $t = q($conn, 'SELECT project_id FROM tasks WHERE task_id = ?', 'i', [$id]);
                if (!$t || !my_role($conn, (int) $t[0]['project_id'], $uid)) throw new UserError('Task not found.');
                run($conn, 'DELETE FROM tasks WHERE task_id = ?', 'i', [$id]);
                break;
            }

            case 'inviteMember': {
                $pid = (int) ($op['projectId'] ?? 0);
                if (my_role($conn, $pid, $uid) !== 'Owner') throw new UserError('Only the project owner can invite members.');

                $email = strtolower(trim($op['email'] ?? ''));
                if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new UserError('Enter a valid email address.');

                $u = q($conn, 'SELECT user_id FROM users WHERE email = ?', 's', [$email]);
                if (!$u) throw new UserError('No GroupSync account uses that email yet. Ask them to create an account first, or share the project group code.');
                $target = (int) $u[0]['user_id'];
                if (my_role($conn, $pid, $target)) throw new UserError('That person is already in this project.');

                $role = ($op['role'] ?? '') === 'Owner' ? 'Owner' : 'Member';
                run($conn, 'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)', 'iis', [$pid, $target, $role]);

                $pname = q($conn, 'SELECT project_name FROM projects WHERE project_id = ?', 'i', [$pid])[0]['project_name'];
                notify($conn, $target, $pid, 'Added to project', $myName . ' added you to ' . $pname . '.');
                break;
            }

            case 'removeMember': {
                $pid = (int) ($op['projectId'] ?? 0);
                $target = (int) ($op['userId'] ?? 0);
                if (my_role($conn, $pid, $uid) !== 'Owner') throw new UserError('Only the project owner can remove members.');
                if (my_role($conn, $pid, $target) === 'Owner') throw new UserError('The project owner cannot be removed.');
                run($conn, 'DELETE FROM project_members WHERE project_id = ? AND user_id = ?', 'ii', [$pid, $target]);
                run($conn, 'UPDATE tasks SET assigned_to = NULL WHERE project_id = ? AND assigned_to = ?', 'ii', [$pid, $target]);
                break;
            }

            case 'createResource': {
                $pid = (int) ($op['projectId'] ?? 0);
                if (!$pid || !my_role($conn, $pid, $uid)) throw new UserError('Join or create a project before adding resources.');
                $title = mb_substr(trim($op['title'] ?? ''), 0, 100);
                if ($title === '') throw new UserError('Resource title is required.');
                $label = mb_substr(strtoupper(trim($op['type'] ?? 'FILE')), 0, 20);
                $kind = $label === 'LINK' ? 'Link' : 'File';
                run($conn,
                    'INSERT INTO resources (project_id, uploaded_by, resources_name, resource_type, type_label, category, resource_url, meta)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 'iissssss',
                    [$pid, $uid, $title, $kind, $label,
                     mb_substr(trim($op['category'] ?? ''), 0, 40),
                     mb_substr(trim($op['url'] ?? ''), 0, 500),
                     mb_substr(trim($op['meta'] ?? ''), 0, 255)]);
                break;
            }

            case 'deleteResource': {
                $id = (int) ($op['id'] ?? 0);
                $r = q($conn, 'SELECT project_id, uploaded_by FROM resources WHERE resource_id = ?', 'i', [$id]);
                if (!$r) throw new UserError('Resource not found.');
                $role = my_role($conn, (int) $r[0]['project_id'], $uid);
                if (!$role || ((int) $r[0]['uploaded_by'] !== $uid && $role !== 'Owner')) throw new UserError('You cannot delete this resource.');
                run($conn, 'DELETE FROM resources WHERE resource_id = ?', 'i', [$id]);
                break;
            }

            case 'saveSettings': {
                $row = q($conn, 'SELECT settings FROM users WHERE user_id = ?', 'i', [$uid])[0];
                $current = json_decode($row['settings'] ?? '', true);
                $merged = default_settings();
                if (is_array($current)) $merged = array_merge($merged, $current);
                foreach (default_settings() as $key => $_) {
                    if (isset($op['settings'][$key])) $merged[$key] = (bool) $op['settings'][$key];
                }
                run($conn, 'UPDATE users SET settings = ? WHERE user_id = ?', 'si', [json_encode($merged), $uid]);
                break;
            }

            case 'updateProfile': {
                $email = strtolower(trim($op['email'] ?? ''));
                if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new UserError('Enter a valid email address.');
                if (q($conn, 'SELECT 1 FROM users WHERE email = ? AND user_id <> ?', 'si', [$email, $uid])) {
                    throw new UserError('That email is already used by another account.');
                }
                run($conn, 'UPDATE users SET email = ? WHERE user_id = ?', 'si', [$email, $uid]);
                break;
            }

            default:
                throw new UserError('Unknown action.');
        }
    }

    $conn->commit();
    json_out(['success' => true]);
} catch (UserError $e) {
    $conn->rollback();
    fail($e->getMessage());
} catch (Throwable $e) {
    $conn->rollback();
    fail('Server error: ' . $e->getMessage(), 500);
}
