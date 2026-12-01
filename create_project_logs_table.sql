-- OPTIONAL: the site creates this table by itself on the next page load.
-- Run this in phpMyAdmin only if the Activity tab shows an error.
CREATE TABLE IF NOT EXISTS project_logs (
  log_id         INT NOT NULL AUTO_INCREMENT,
  project_id     INT NOT NULL,
  actor_id       INT NULL,
  target_user_id INT NULL,
  action         VARCHAR(40) NOT NULL,
  message        VARCHAR(500) NOT NULL,
  created_at     TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (log_id),
  KEY project_created (project_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
