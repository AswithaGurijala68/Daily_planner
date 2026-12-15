-- Migration 003: Independent Monthly Planner Tasks Table

CREATE TABLE IF NOT EXISTS monthly_tasks (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  year SMALLINT NOT NULL,
  month TINYINT NOT NULL,
  week_number TINYINT NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT DEFAULT NULL,
  color VARCHAR(20) NOT NULL DEFAULT '#93C5FD',
  status ENUM('pending', 'completed') NOT NULL DEFAULT 'pending',
  completed_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_monthly_user_year (user_id, year, month, week_number),
  CONSTRAINT fk_monthly_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
