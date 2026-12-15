-- Migration 002: Personal Tasks & Persistent Celebration Character Rotation

ALTER TABLE user_profiles
  ADD COLUMN celebration_char_index INT NOT NULL DEFAULT 0,
  ADD COLUMN celebration_char_order JSON DEFAULT NULL;

CREATE TABLE IF NOT EXISTS personal_tasks (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT DEFAULT NULL,
  due_date DATE NOT NULL,
  reminder_time TIME NOT NULL,
  status ENUM('pending', 'completed') NOT NULL DEFAULT 'pending',
  completed_at DATETIME DEFAULT NULL,
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_personal_user_status_date (user_id, status, due_date, reminder_time),
  CONSTRAINT fk_personal_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS personal_sent_notifications (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  personal_task_id CHAR(36) NOT NULL,
  reminder_signature VARCHAR(40) NOT NULL,
  sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_personal_sent (user_id, personal_task_id, reminder_signature),
  INDEX idx_personal_sent_user (user_id, sent_at),
  CONSTRAINT fk_personal_sent_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_personal_sent_task FOREIGN KEY (personal_task_id) REFERENCES personal_tasks(id) ON DELETE CASCADE
);
