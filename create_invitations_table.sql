-- OPTIONAL: the site creates this table by itself on the next page load.
-- Run this in phpMyAdmin only if invitations show a "table doesn't exist" error.
CREATE TABLE IF NOT EXISTS project_invitations (
  invitation_id   INT NOT NULL AUTO_INCREMENT,
  project_id      INT NOT NULL,
  invited_user_id INT NOT NULL,
  invited_by      INT NOT NULL,
  role            ENUM('Owner','Member') NOT NULL DEFAULT 'Member',
  status          ENUM('Pending','Accepted','Declined') NOT NULL DEFAULT 'Pending',
  created_at      TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  responded_at    TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (invitation_id),
  KEY invited_user_id (invited_user_id, status),
  KEY project_id (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
