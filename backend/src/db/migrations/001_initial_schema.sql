-- Doraemon-Inspired Personal Timetable & Productivity Planner
-- Migration 001: Initial Schema

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(64) PRIMARY KEY,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_config (
  config_key VARCHAR(100) PRIMARY KEY,
  config_value TEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_email (email)
);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id CHAR(36) PRIMARY KEY,
  display_name VARCHAR(120) NOT NULL,
  study_goal VARCHAR(255) DEFAULT NULL,
  avatar_theme VARCHAR(40) NOT NULL DEFAULT 'bell',
  timezone VARCHAR(80) NOT NULL DEFAULT 'UTC',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS password_resets (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  used_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_reset_user (user_id),
  CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS task_categories (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  name VARCHAR(80) NOT NULL,
  color VARCHAR(20) NOT NULL,
  kind ENUM('work', 'lunch', 'break') NOT NULL DEFAULT 'work',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_category_name (user_id, name),
  INDEX idx_categories_user (user_id),
  CONSTRAINT fk_category_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recurring_rules (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  frequency ENUM('WEEKLY') NOT NULL DEFAULT 'WEEKLY',
  days_of_week JSON NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_rules_user_dates (user_id, start_date, end_date),
  CONSTRAINT fk_rule_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tasks (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  category_id CHAR(36) DEFAULT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT DEFAULT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  color VARCHAR(20) NOT NULL DEFAULT '#A5D8FF',
  session_kind ENUM('work', 'lunch', 'break') NOT NULL DEFAULT 'work',
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_minutes_before INT NOT NULL DEFAULT 5,
  is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  recurrence_rule_id CHAR(36) DEFAULT NULL,
  recurrence_parent_date DATE DEFAULT NULL,
  is_deleted_occurrence BOOLEAN NOT NULL DEFAULT FALSE,
  allow_overlap BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_tasks_user_dates (user_id, start_date, end_date),
  INDEX idx_tasks_user_recurring (user_id, is_recurring, recurrence_rule_id),
  INDEX idx_tasks_parent_date (recurrence_rule_id, recurrence_parent_date),
  CONSTRAINT fk_task_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_task_category FOREIGN KEY (category_id) REFERENCES task_categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_task_rule FOREIGN KEY (recurrence_rule_id) REFERENCES recurring_rules(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS task_occurrence_completions (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  task_id CHAR(36) NOT NULL,
  occurrence_date DATE NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  completed_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_task_occurrence (task_id, occurrence_date),
  INDEX idx_completions_user_date (user_id, occurrence_date),
  CONSTRAINT fk_comp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_comp_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id CHAR(36) PRIMARY KEY,
  browser_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  remind_before_session BOOLEAN NOT NULL DEFAULT TRUE,
  remind_before_minutes INT NOT NULL DEFAULT 5,
  remind_on_start BOOLEAN NOT NULL DEFAULT TRUE,
  remind_on_ending BOOLEAN NOT NULL DEFAULT TRUE,
  remind_ending_minutes INT NOT NULL DEFAULT 10,
  remind_on_end BOOLEAN NOT NULL DEFAULT TRUE,
  remind_next_session BOOLEAN NOT NULL DEFAULT TRUE,
  lunch_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  break_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  daily_celebration_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  quiet_hours_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  quiet_hours_start TIME NOT NULL DEFAULT '23:00:00',
  quiet_hours_end TIME NOT NULL DEFAULT '07:00:00',
  timezone VARCHAR(80) NOT NULL DEFAULT 'UTC',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_pref_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  endpoint VARCHAR(700) NOT NULL,
  p256dh VARCHAR(255) NOT NULL,
  auth VARCHAR(255) NOT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_endpoint (user_id, endpoint(255)),
  INDEX idx_push_user (user_id),
  CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sent_notifications (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  task_id CHAR(36) NOT NULL,
  occurrence_date DATE NOT NULL,
  notification_type VARCHAR(40) NOT NULL,
  schedule_signature VARCHAR(40) NOT NULL,
  sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sent_notif (user_id, task_id, occurrence_date, notification_type, schedule_signature),
  INDEX idx_sent_user_date (user_id, occurrence_date),
  CONSTRAINT fk_sent_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sent_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS daily_completions (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  completion_date DATE NOT NULL,
  completed_count INT NOT NULL DEFAULT 0,
  total_count INT NOT NULL DEFAULT 0,
  all_completed BOOLEAN NOT NULL DEFAULT FALSE,
  celebrated_at DATETIME DEFAULT NULL,
  quote_index INT DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_daily_comp (user_id, completion_date),
  INDEX idx_daily_comp_user (user_id, completion_date),
  CONSTRAINT fk_daily_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
