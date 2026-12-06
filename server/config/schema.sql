-- ============================================================
-- ICCT Drug Testing Queue System - MySQL Schema
-- Run this in your MySQL client to initialize the database
-- ============================================================

CREATE DATABASE IF NOT EXISTS dt_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE dt_system;

-- ============================================================
-- USERS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(50) UNIQUE,
  ticket_number VARCHAR(12) UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  year_level VARCHAR(20),
  course VARCHAR(100),
  email VARCHAR(150) UNIQUE,
  password VARCHAR(255),
  role ENUM('student','admin','staff','superadmin') DEFAULT 'student',
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================
-- SCHEDULES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS schedules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  test_date DATE NOT NULL,
  description VARCHAR(255),
  is_active TINYINT(1) DEFAULT 1,
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY unique_date (test_date)
);

-- ============================================================
-- TIME SLOTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS time_slots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  schedule_id INT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  capacity INT NOT NULL DEFAULT 20,
  booked_count INT NOT NULL DEFAULT 0,
  status ENUM('available','full','closed','cancelled') DEFAULT 'available',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE CASCADE
);

-- ============================================================
-- BOOKINGS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  slot_id INT NOT NULL,
  queue_number INT NOT NULL,
  status ENUM('pending','scheduled','in_progress','pending_sample','completed','missed') DEFAULT 'scheduled',
  booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  actual_start TIMESTAMP NULL,
  actual_end TIMESTAMP NULL,
  notes TEXT,
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (slot_id) REFERENCES time_slots(id) ON DELETE CASCADE,
  UNIQUE KEY unique_student_slot (student_id, slot_id)
);

-- ============================================================
-- BOOKING HISTORY TABLE (Rescheduling log)
-- ============================================================
CREATE TABLE IF NOT EXISTS booking_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  old_slot_id INT,
  new_slot_id INT NOT NULL,
  changed_by INT,
  reason VARCHAR(255),
  changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  FOREIGN KEY (old_slot_id) REFERENCES time_slots(id) ON DELETE SET NULL,
  FOREIGN KEY (new_slot_id) REFERENCES time_slots(id) ON DELETE CASCADE
);

-- ============================================================
-- SIMULATION RUNS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS simulation_runs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  strategy ENUM('manual_queue','fixed_capacity','optimized_dynamic') NOT NULL,
  slot_capacity INT,
  arrival_rate DECIMAL(10,4),
  service_rate DECIMAL(10,4),
  no_show_rate DECIMAL(5,4),
  avg_wait_time DECIMAL(10,4),
  max_queue_length INT,
  throughput DECIMAL(10,4),
  utilization DECIMAL(5,4),
  efficiency_score DECIMAL(5,4),
  total_students INT,
  completed_students INT,
  missed_students INT,
  simulation_duration INT,
  raw_data JSON,
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- REPORTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  report_type ENUM('daily','weekly','monthly','simulation','custom') NOT NULL,
  title VARCHAR(255),
  generated_by INT,
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  date_from DATE,
  date_to DATE,
  file_path VARCHAR(500),
  data JSON,
  FOREIGN KEY (generated_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- SYSTEM SETTINGS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS system_settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(100) UNIQUE NOT NULL,
  setting_value TEXT,
  description VARCHAR(255),
  updated_by INT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- SEED: Default Super Admin Account
-- Password: password (bcrypt hashed; development/demo only)
-- ============================================================
INSERT INTO users (student_id, full_name, email, password, role) VALUES
(NULL, 'Super Administrator', 'superadmin@icct.edu.ph', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'superadmin'),
(NULL, 'System Admin', 'admin@icct.edu.ph', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'admin'),
(NULL, 'Test Staff', 'staff@icct.edu.ph', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'staff')
ON DUPLICATE KEY UPDATE id=id;

-- ============================================================
-- SEED: Default System Settings
-- ============================================================
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('default_slot_capacity', '20', 'Default number of students per time slot'),
('slot_duration_minutes', '60', 'Duration of each time slot in minutes'),
('booking_cutoff_hours', '24', 'Hours before slot starts when booking closes'),
('reschedule_allowed', '1', 'Allow students to reschedule missed appointments'),
('simulation_default_no_show_rate', '0.10', 'Default no-show rate for simulation (10%)'),
('system_name', 'ICCT Drug Testing Queue System', 'System display name'),
('campus_name', 'ICCT Colleges Cainta Campus', 'Campus name')
ON DUPLICATE KEY UPDATE id=id;

-- ============================================================
-- INDEXES for performance
-- ============================================================
SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND INDEX_NAME = 'idx_bookings_student');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_bookings_student ON bookings(student_id)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND INDEX_NAME = 'idx_bookings_slot');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_bookings_slot ON bookings(slot_id)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND INDEX_NAME = 'idx_bookings_status');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_bookings_status ON bookings(status)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'time_slots' AND INDEX_NAME = 'idx_time_slots_schedule');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_time_slots_schedule ON time_slots(schedule_id)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'schedules' AND INDEX_NAME = 'idx_schedules_date');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_schedules_date ON schedules(test_date)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'simulation_runs' AND INDEX_NAME = 'idx_simulation_strategy');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_simulation_strategy ON simulation_runs(strategy)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND INDEX_NAME = 'idx_bookings_booked_at');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_bookings_booked_at ON bookings(booked_at)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND INDEX_NAME = 'idx_bookings_status_booked_at');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_bookings_status_booked_at ON bookings(status, booked_at)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND INDEX_NAME = 'idx_bookings_student_status');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_bookings_student_status ON bookings(student_id, status)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND INDEX_NAME = 'idx_bookings_slot_queue');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_bookings_slot_queue ON bookings(slot_id, queue_number)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'schedules' AND INDEX_NAME = 'idx_schedules_active_date');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_schedules_active_date ON schedules(is_active, test_date)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'idx_users_role_active');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_users_role_active ON users(role, is_active)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reports' AND INDEX_NAME = 'idx_reports_generated_at');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_reports_generated_at ON reports(generated_at)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'simulation_runs' AND INDEX_NAME = 'idx_simulation_created_at');
SET @sql := IF(@idx = 0, 'CREATE INDEX idx_simulation_created_at ON simulation_runs(created_at)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
