<<<<<<< HEAD
ALTER TABLE users ADD COLUMN color VARCHAR(7) NOT NULL DEFAULT '#2563EB';
ALTER TABLE projects ADD COLUMN group_code VARCHAR(12) NULL;
UPDATE projects SET group_code = CONCAT('GS', LPAD(project_id, 10, '0')) WHERE group_code IS NULL;
ALTER TABLE projects MODIFY COLUMN group_code VARCHAR(12) NOT NULL;
ALTER TABLE projects ADD UNIQUE KEY group_code (group_code);
ALTER TABLE tasks MODIFY status ENUM('Pending','In Progress','Completed') DEFAULT 'Pending';
UPDATE tasks SET status = 'Pending' WHERE status = '';
=======
ALTER TABLE users
ADD COLUMN color VARCHAR(7) NOT NULL DEFAULT '#2563EB';

ALTER TABLE projects
ADD COLUMN group_code VARCHAR(12) NULL;

UPDATE projects
SET group_code = CONCAT('GS', LPAD(project_id, 10, '0'))
WHERE group_code IS NULL;

ALTER TABLE projects
MODIFY COLUMN group_code VARCHAR(12) NOT NULL;

ALTER TABLE projects
ADD UNIQUE KEY group_code (group_code);
>>>>>>> 8bceec3eb8aa6b77a615b517332d472f4011476d
