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
    $filesToDelete = [];   // physical files are removed only after the DB commit succeeds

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
<<<<<<< HEAD
                log_activity($conn, $pid, $uid, 'project_created', $myName . ' created the project "' . $name . '".');
=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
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

                // Task Assignments toggle -> the person who got the task
                if ($assignee && $assignee !== $uid) {
                    notify($conn, $assignee, $pid, 'New task', $myName . ' assigned you "' . $title . '".', 'taskAssignments');
                }
                // Project Updates toggle -> everybody else in the project
                $skip = [$uid];
                if ($assignee) $skip[] = $assignee;
                notify_project($conn, $pid, $skip, 'New task', $myName . ' added the task "' . $title . '".');
<<<<<<< HEAD
                log_activity($conn, $pid, $uid, 'task_created',
                    $myName . ' added the task "' . $title . '"' . ($assignee ? ' and assigned it to ' . name_of($conn, $assignee) : '') . '.', $assignee);
=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
                break;
            }

            case 'updateTask': {
                $id = (int) ($op['id'] ?? 0);
<<<<<<< HEAD
                $t = q($conn, 'SELECT project_id, task_name, assigned_to, status, due_date, priority FROM tasks WHERE task_id = ?', 'i', [$id]);
=======
                $t = q($conn, 'SELECT project_id, task_name, assigned_to, status, due_date FROM tasks WHERE task_id = ?', 'i', [$id]);
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
                if (!$t || !my_role($conn, (int) $t[0]['project_id'], $uid)) throw new UserError('Task not found.');
                $pid = (int) $t[0]['project_id'];
                $taskName = $t[0]['task_name'];
                $oldAssignee = $t[0]['assigned_to'] !== null ? (int) $t[0]['assigned_to'] : null;

                $sets = [];
                $types = '';
                $vals = [];
                if (isset($op['title'])) {
                    $newTitle = mb_substr(trim($op['title']), 0, 100);
                    if ($newTitle === '') throw new UserError('Task title is required.');
                    $sets[] = 'task_name = ?'; $types .= 's'; $vals[] = $newTitle;
                }
                $newStatus = null;
                if (isset($op['status'])) {
                    $newStatus = status_of($op['status']);
                    $sets[] = 'status = ?'; $types .= 's'; $vals[] = $newStatus;
                }
                if (isset($op['priority'])) {
                    $sets[] = 'priority = ?'; $types .= 's'; $vals[] = priority_of($op['priority']);
                }
                $newDue = null;
                $dueChanged = false;
                if (array_key_exists('dueDate', $op)) {
                    $newDue = to_date($op['dueDate']);
                    $dueChanged = $newDue !== $t[0]['due_date'];
                    $sets[] = 'due_date = ?'; $types .= 's'; $vals[] = $newDue;
                }
                $assigneeChanged = false;
                $effectiveAssignee = $oldAssignee;
                if (array_key_exists('assigneeId', $op)) {
                    $a = !empty($op['assigneeId']) ? (int) $op['assigneeId'] : null;
                    if ($a && !my_role($conn, $pid, $a)) $a = null;
                    $sets[] = 'assigned_to = ?'; $types .= 'i'; $vals[] = $a;
                    $assigneeChanged = $a !== $oldAssignee;
                    $effectiveAssignee = $a;
                    if ($a && $a !== $uid && $assigneeChanged) {
                        notify($conn, $a, $pid, 'New task', $myName . ' assigned you "' . $taskName . '".', 'taskAssignments');
                    }
                }
                if ($sets) {
                    $types .= 'i';
                    $vals[] = $id;
                    run($conn, 'UPDATE tasks SET ' . implode(', ', $sets) . ', updated_at = NOW() WHERE task_id = ?', $types, $vals);
                }

                // Project Updates toggle -> status moved (e.g. completed)
                if ($newStatus !== null && $newStatus !== $t[0]['status']) {
                    $verb = $newStatus === 'Completed' ? 'completed' : 'moved to ' . $newStatus;
                    notify_project($conn, $pid, [$uid], $newStatus === 'Completed' ? 'Task completed' : 'Task updated',
                        $myName . ' ' . $verb . ' "' . $taskName . '".');
                }
                // Deadline Reminders toggle -> due date changed on a task that is somebody's
                if ($dueChanged && !$assigneeChanged && $effectiveAssignee && $effectiveAssignee !== $uid) {
                    notify($conn, $effectiveAssignee, $pid, 'Deadline changed',
                        $myName . ' changed the due date of "' . $taskName . '" to ' . ($newDue ? fmt_date($newDue) : 'no date') . '.',
                        'deadlineReminders');
                }
<<<<<<< HEAD

                // ---- activity log ----
                if (isset($newTitle) && $newTitle !== $taskName) {
                    log_activity($conn, $pid, $uid, 'task_updated', $myName . ' renamed the task "' . $taskName . '" to "' . $newTitle . '".');
                }
                if ($newStatus !== null && $newStatus !== $t[0]['status']) {
                    $label = ['Pending' => 'To Do', 'In Progress' => 'Doing', 'Completed' => 'Done'];
                    log_activity($conn, $pid, $uid, $newStatus === 'Completed' ? 'task_completed' : 'task_moved',
                        $newStatus === 'Completed'
                            ? $myName . ' completed the task "' . $taskName . '".'
                            : $myName . ' moved the task "' . $taskName . '" from ' . ($label[$t[0]['status']] ?? $t[0]['status']) . ' to ' . ($label[$newStatus] ?? $newStatus) . '.');
                }
                if ($assigneeChanged) {
                    log_activity($conn, $pid, $uid, 'task_assigned',
                        $effectiveAssignee
                            ? $myName . ' assigned the task "' . $taskName . '" to ' . name_of($conn, $effectiveAssignee) . '.'
                            : $myName . ' removed the assignee from the task "' . $taskName . '".', $effectiveAssignee);
                }
                if ($dueChanged) {
                    log_activity($conn, $pid, $uid, 'task_updated',
                        $myName . ' changed the due date of "' . $taskName . '" to ' . ($newDue ? fmt_date($newDue) : 'no date') . '.');
                }
                if (isset($op['priority']) && priority_of($op['priority']) !== $t[0]['priority']) {
                    log_activity($conn, $pid, $uid, 'task_updated',
                        $myName . ' changed the priority of "' . $taskName . '" to ' . priority_of($op['priority']) . '.');
                }
=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
                break;
            }

            case 'deleteTask': {
                $id = (int) ($op['id'] ?? 0);
<<<<<<< HEAD
                $t = q($conn, 'SELECT project_id, task_name FROM tasks WHERE task_id = ?', 'i', [$id]);
                if (!$t || !my_role($conn, (int) $t[0]['project_id'], $uid)) throw new UserError('Task not found.');
                run($conn, 'DELETE FROM tasks WHERE task_id = ?', 'i', [$id]);
                log_activity($conn, (int) $t[0]['project_id'], $uid, 'task_deleted', $myName . ' deleted the task "' . $t[0]['task_name'] . '".');
=======
                $t = q($conn, 'SELECT project_id FROM tasks WHERE task_id = ?', 'i', [$id]);
                if (!$t || !my_role($conn, (int) $t[0]['project_id'], $uid)) throw new UserError('Task not found.');
                run($conn, 'DELETE FROM tasks WHERE task_id = ?', 'i', [$id]);
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
                break;
            }

            case 'inviteMember': {
                $pid = (int) ($op['projectId'] ?? 0);
                if (my_role($conn, $pid, $uid) !== 'Owner') throw new UserError('Only the project owner can invite members.');

                $email = strtolower(trim($op['email'] ?? ''));
                if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new UserError('Enter a valid email address.');

<<<<<<< HEAD
                $u = q($conn, 'SELECT user_id, name FROM users WHERE email = ?', 's', [$email]);
=======
                $u = q($conn, 'SELECT user_id FROM users WHERE email = ?', 's', [$email]);
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
                if (!$u) throw new UserError('No GroupSync account uses that email yet. Ask them to create an account first, or share the project group code.');
                $target = (int) $u[0]['user_id'];
                if (my_role($conn, $pid, $target)) throw new UserError('That person is already in this project.');

<<<<<<< HEAD
                // An invitation can be resent 30 seconds after the last one. The old pending one is replaced.
                $pending = q($conn, "SELECT TIMESTAMPDIFF(SECOND, created_at, NOW()) AS age FROM project_invitations WHERE project_id = ? AND invited_user_id = ? AND status = 'Pending'", 'ii', [$pid, $target]);
                foreach ($pending as $pi) {
                    $age = (int) ($pi['age'] ?? 999);
                    if ($age < 30) {
                        throw new UserError('Invitation already sent. You can resend it in ' . (30 - max(0, $age)) . ' seconds.');
                    }
                }
                if ($pending) {
                    run($conn, "DELETE FROM project_invitations WHERE project_id = ? AND invited_user_id = ? AND status = 'Pending'", 'ii', [$pid, $target]);
                }

                // The person is NOT added yet: they must accept the invitation first.
                $role = ($op['role'] ?? '') === 'Owner' ? 'Owner' : 'Member';
                run($conn, 'INSERT INTO project_invitations (project_id, invited_user_id, invited_by, role) VALUES (?, ?, ?, ?)', 'iiis', [$pid, $target, $uid, $role]);

                $pname = q($conn, 'SELECT project_name FROM projects WHERE project_id = ?', 'i', [$pid])[0]['project_name'];
                notify($conn, $target, $pid, 'Project invitation', $myName . ' invited you to join ' . $pname . '. Accept or decline it from the bell icon.');
                log_activity($conn, $pid, $uid, 'invite_sent',
                    $myName . ' invited ' . $u[0]['name'] . ' (' . $email . ') to join as ' . $role . '.', $target);
=======
                $role = ($op['role'] ?? '') === 'Owner' ? 'Owner' : 'Member';
                run($conn, 'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)', 'iis', [$pid, $target, $role]);

                $pname = q($conn, 'SELECT project_name FROM projects WHERE project_id = ?', 'i', [$pid])[0]['project_name'];
                notify($conn, $target, $pid, 'Added to project', $myName . ' added you to ' . $pname . '.', 'projectUpdates');
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
                break;
            }

            case 'removeMember': {
                $pid = (int) ($op['projectId'] ?? 0);
                $target = (int) ($op['userId'] ?? 0);
                $isOwner = my_role($conn, $pid, $uid) === 'Owner';
                $leavingSelf = $target === $uid && my_role($conn, $pid, $uid) !== null;
                if (!$isOwner && !$leavingSelf) throw new UserError('Only the project owner can remove members.');
                if (!my_role($conn, $pid, $target)) break;   // already gone

                // Only the person who created the project is protected. Other owners can be removed.
                $proj = q($conn, 'SELECT project_name, created_by FROM projects WHERE project_id = ?', 'i', [$pid]);
                if (!$proj) throw new UserError('Project not found.');
                if ((int) $proj[0]['created_by'] === $target) throw new UserError('The project owner cannot be removed.');

                run($conn, 'DELETE FROM project_members WHERE project_id = ? AND user_id = ?', 'ii', [$pid, $target]);
                run($conn, 'UPDATE tasks SET assigned_to = NULL WHERE project_id = ? AND assigned_to = ?', 'ii', [$pid, $target]);
<<<<<<< HEAD
                if ($target === $uid) {
                    log_activity($conn, $pid, $uid, 'member_left', $myName . ' left the project.');
                } else {
                    log_activity($conn, $pid, $uid, 'member_removed', $myName . ' removed ' . name_of($conn, $target) . ' from the project.', $target);
                }
=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d

                if ($target !== $uid) {
                    notify($conn, $target, null, 'Removed from project',
                        $myName . ' removed you from ' . $proj[0]['project_name'] . '.', 'projectUpdates');
                } else {
                    notify_project($conn, $pid, [$uid], 'Member left', $myName . ' left ' . $proj[0]['project_name'] . '.');
                }
                break;
            }

            case 'updateRole': {
                $pid = (int) ($op['projectId'] ?? 0);
                $target = (int) ($op['userId'] ?? 0);
                if (my_role($conn, $pid, $uid) !== 'Owner') throw new UserError('Only the project owner can change roles.');

                $newRole = ($op['role'] ?? '') === 'Owner' ? 'Owner' : 'Member';
                $current = my_role($conn, $pid, $target);
                if (!$current) throw new UserError('That person is not in this project.');
                if ($current === $newRole) break;
                if ($target === $uid) throw new UserError('You cannot change your own role.');

                $proj = q($conn, 'SELECT project_name, created_by FROM projects WHERE project_id = ?', 'i', [$pid]);
                if (!$proj) throw new UserError('Project not found.');
                if ((int) $proj[0]['created_by'] === $target) throw new UserError('The person who created the project always stays the owner.');

                run($conn, 'UPDATE project_members SET role = ? WHERE project_id = ? AND user_id = ?', 'sii', [$newRole, $pid, $target]);
                notify($conn, $target, $pid, 'Role changed',
                    $myName . ' changed your role in ' . $proj[0]['project_name'] . ' to ' . $newRole . '.', 'projectUpdates');
<<<<<<< HEAD
                log_activity($conn, $pid, $uid, 'role_changed',
                    $myName . ' changed ' . name_of($conn, $target) . '\'s role from ' . $current . ' to ' . $newRole . '.', $target);
=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
                break;
            }

            case 'createResource': {
                $pid = (int) ($op['projectId'] ?? 0);
                if (!$pid || !my_role($conn, $pid, $uid)) throw new UserError('Join or create a project before adding resources.');
                $title = mb_substr(trim($op['title'] ?? ''), 0, 100);
                if ($title === '') throw new UserError('Resource title is required.');
                $label = mb_substr(strtoupper(trim($op['type'] ?? 'FILE')), 0, 20);
                $kind = $label === 'LINK' ? 'Link' : 'File';
                $url = mb_substr(trim($op['url'] ?? ''), 0, 500);
                // A link without http(s):// cannot be opened, so add it.
                if ($kind === 'Link' && $url !== '' && !preg_match('#^https?://#i', $url)) {
                    $url = 'https://' . $url;
                }
                run($conn,
                    'INSERT INTO resources (project_id, uploaded_by, resources_name, resource_type, type_label, category, resource_url, meta)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 'iissssss',
                    [$pid, $uid, $title, $kind, $label,
                     mb_substr(trim($op['category'] ?? ''), 0, 40),
                     $url,
                     mb_substr(trim($op['meta'] ?? ''), 0, 255)]);
                notify_project($conn, $pid, [$uid], 'New resource', $myName . ' shared "' . $title . '".');
<<<<<<< HEAD
                log_activity($conn, $pid, $uid, 'resource_added', $myName . ' shared the ' . strtolower($kind) . ' "' . $title . '".');
=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
                break;
            }

            case 'deleteResource': {
                $id = (int) ($op['id'] ?? 0);
<<<<<<< HEAD
                $r = q($conn, 'SELECT project_id, uploaded_by, file_path, resources_name FROM resources WHERE resource_id = ?', 'i', [$id]);
=======
                $r = q($conn, 'SELECT project_id, uploaded_by, file_path FROM resources WHERE resource_id = ?', 'i', [$id]);
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
                if (!$r) throw new UserError('Resource not found.');
                $role = my_role($conn, (int) $r[0]['project_id'], $uid);
                if (!$role || ((int) $r[0]['uploaded_by'] !== $uid && $role !== 'Owner')) throw new UserError('You cannot delete this resource.');
                run($conn, 'DELETE FROM resources WHERE resource_id = ?', 'i', [$id]);
<<<<<<< HEAD
                log_activity($conn, (int) $r[0]['project_id'], $uid, 'resource_deleted', $myName . ' deleted the resource "' . $r[0]['resources_name'] . '".');
=======
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
                if (!empty($r[0]['file_path'])) $filesToDelete[] = basename($r[0]['file_path']);
                break;
            }

            case 'saveSettings': {
                $merged = user_settings($conn, $uid, true);
                foreach (default_settings() as $key => $_) {
                    if (isset($op['settings'][$key])) $merged[$key] = (bool) $op['settings'][$key];
                }
                run($conn, 'UPDATE users SET settings = ? WHERE user_id = ?', 'si', [json_encode($merged), $uid]);
                user_settings($conn, $uid, true);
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

    foreach ($filesToDelete as $f) {
        $path = upload_dir() . '/' . $f;
        if ($f !== '' && is_file($path)) @unlink($path);
    }
    json_out(['success' => true]);
} catch (UserError $e) {
    $conn->rollback();
    fail($e->getMessage());
} catch (Throwable $e) {
    $conn->rollback();
    fail('Server error: ' . $e->getMessage(), 500);
}
