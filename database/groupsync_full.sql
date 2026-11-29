-- GroupSync full database for XAMPP (MySQL / MariaDB)
-- Import with phpMyAdmin: Import tab -> choose this file -> Go.
-- WARNING: this DROPS and recreates the tables, so old test accounts/data are erased.

CREATE DATABASE IF NOT EXISTS groupsync_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE groupsync_db;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS activity_logs, notifications, resources, tasks, project_members, projects, users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  user_id    INT NOT NULL AUTO_INCREMENT,
  name       VARCHAR(100) NOT NULL,
  email      VARCHAR(150) NOT NULL,
  password   VARCHAR(255) NOT NULL,
  role       ENUM('Admin','Member') NOT NULL DEFAULT 'Member',
  color      VARCHAR(7) NOT NULL DEFAULT '#2563EB',
  settings   TEXT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE projects (
  project_id   INT NOT NULL AUTO_INCREMENT,
  project_name VARCHAR(100) NOT NULL,
  subtitle     VARCHAR(150) NULL,
  description  TEXT NULL,
  deadline     DATE NULL,
  status       ENUM('Pending','In Progress','Completed') DEFAULT 'In Progress',
  group_code   VARCHAR(12) NOT NULL,
  created_by   INT NOT NULL,
  created_at   TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (project_id),
  UNIQUE KEY group_code (group_code),
  KEY created_by (created_by),
  CONSTRAINT projects_fk_user FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_members (
  project_member_id INT NOT NULL AUTO_INCREMENT,
  project_id INT NOT NULL,
  user_id    INT NOT NULL,
  role       ENUM('Owner','Member') DEFAULT 'Member',
  joined_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (project_member_id),
  UNIQUE KEY project_user (project_id, user_id),
  KEY user_id (user_id),
  CONSTRAINT pm_fk_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT pm_fk_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE tasks (
  task_id     INT NOT NULL AUTO_INCREMENT,
  project_id  INT NOT NULL,
  assigned_to INT NULL,
  task_name   VARCHAR(100) NOT NULL,
  description TEXT NULL,
  priority    ENUM('Low','Medium','High') DEFAULT 'Medium',
  due_date    DATE NULL,
  status      ENUM('Pending','In Progress','Completed') DEFAULT 'Pending',
  created_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (task_id),
  KEY project_id (project_id),
  KEY assigned_to (assigned_to),
  CONSTRAINT tasks_fk_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT tasks_fk_user FOREIGN KEY (assigned_to) REFERENCES users (user_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE resources (
  resource_id    INT NOT NULL AUTO_INCREMENT,
  project_id     INT NOT NULL,
  uploaded_by    INT NOT NULL,
  resources_name VARCHAR(100) NOT NULL,
  resource_type  ENUM('File','Link','Document') DEFAULT 'File',
  type_label     VARCHAR(20) NULL,
  category       VARCHAR(40) NULL,
  resource_url   VARCHAR(500) NULL,
  meta           VARCHAR(255) NULL,
  file_path      VARCHAR(255) NULL,
  file_name      VARCHAR(255) NULL,
  mime_type      VARCHAR(100) NULL,
  file_size      BIGINT NULL,
  created_at     TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (resource_id),
  KEY project_id (project_id),
  KEY uploaded_by (uploaded_by),
  CONSTRAINT res_fk_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT res_fk_user FOREIGN KEY (uploaded_by) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  notification_id INT NOT NULL AUTO_INCREMENT,
  user_id    INT NOT NULL,
  project_id INT NULL,
  title      VARCHAR(100) NOT NULL,
  message    TEXT NOT NULL,
  is_read    TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notification_id),
  KEY user_id (user_id),
  KEY project_id (project_id),
  CONSTRAINT n_fk_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT n_fk_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE activity_logs (
  activity_id INT NOT NULL AUTO_INCREMENT,
  project_id  INT NOT NULL,
  user_id     INT NOT NULL,
  action      VARCHAR(100) NOT NULL,
  description TEXT NULL,
  created_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (activity_id),
  KEY project_id (project_id),
  KEY user_id (user_id),
  CONSTRAINT a_fk_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT a_fk_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
