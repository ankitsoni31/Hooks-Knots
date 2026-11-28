-- Safe, idempotent migration for upgrading Hooks & Knots from Razorpay to Manual UPI QR Payments
-- Compatible with MySQL 8.0+. Preserves all existing data and historical payment records.

USE hooks_knots;

DELIMITER $$

DROP PROCEDURE IF EXISTS hk_add_col_if_missing $$
CREATE PROCEDURE hk_add_col_if_missing(
    IN p_table VARCHAR(64),
    IN p_column VARCHAR(64),
    IN p_definition TEXT
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND COLUMN_NAME = p_column
    ) THEN
        SET @sql = CONCAT('ALTER TABLE `', p_table, '` ADD COLUMN `', p_column, '` ', p_definition);
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DROP PROCEDURE IF EXISTS hk_add_idx_if_missing $$
CREATE PROCEDURE hk_add_idx_if_missing(
    IN p_table VARCHAR(64),
    IN p_index VARCHAR(64),
    IN p_columns VARCHAR(255),
    IN p_unique BOOLEAN
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND INDEX_NAME = p_index
    ) THEN
        SET @sql = CONCAT(
            'CREATE ',
            IF(p_unique, 'UNIQUE ', ''),
            'INDEX `', p_index, '` ON `', p_table, '` (', p_columns, ')'
        );
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DROP PROCEDURE IF EXISTS hk_add_fk_if_missing $$
CREATE PROCEDURE hk_add_fk_if_missing(
    IN p_table VARCHAR(64),
    IN p_constraint VARCHAR(64),
    IN p_clause TEXT
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND CONSTRAINT_NAME = p_constraint
          AND CONSTRAINT_TYPE = 'FOREIGN KEY'
    ) THEN
        SET @sql = CONCAT('ALTER TABLE `', p_table, '` ADD CONSTRAINT `', p_constraint, '` ', p_clause);
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DELIMITER ;

-- 1. Orders table enhancements (idempotency + stock deduction guard)
CALL hk_add_col_if_missing('orders', 'idempotency_key', 'VARCHAR(100) NULL AFTER order_number');
CALL hk_add_col_if_missing('orders', 'stock_deducted', 'BOOLEAN NOT NULL DEFAULT FALSE AFTER status');
CALL hk_add_idx_if_missing('orders', 'idx_orders_idempotency_key', 'idempotency_key', TRUE);

-- Backfill stock_deducted for historical orders that were already confirmed/fulfilled
UPDATE orders
SET stock_deducted = TRUE
WHERE status IN ('CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED')
  AND stock_deducted = FALSE;

-- 2. Payments table enhancements (manual UPI fields, preserving historical Razorpay columns)
ALTER TABLE payments MODIFY COLUMN payment_status VARCHAR(50) NOT NULL DEFAULT 'PENDING';

CALL hk_add_col_if_missing('payments', 'upi_transaction_id', 'VARCHAR(120) NULL AFTER payment_status');
CALL hk_add_col_if_missing('payments', 'screenshot_path', 'VARCHAR(1024) NULL AFTER upi_transaction_id');
CALL hk_add_col_if_missing('payments', 'screenshot_mime', 'VARCHAR(100) NULL AFTER screenshot_path');
CALL hk_add_col_if_missing('payments', 'screenshot_size', 'INT NULL AFTER screenshot_mime');
CALL hk_add_col_if_missing('payments', 'submitted_at', 'TIMESTAMP NULL AFTER screenshot_size');
CALL hk_add_col_if_missing('payments', 'verified_at', 'TIMESTAMP NULL AFTER submitted_at');
CALL hk_add_col_if_missing('payments', 'verified_by_admin_id', 'INT NULL AFTER verified_at');
CALL hk_add_col_if_missing('payments', 'rejected_at', 'TIMESTAMP NULL AFTER verified_by_admin_id');
CALL hk_add_col_if_missing('payments', 'rejected_by_admin_id', 'INT NULL AFTER rejected_at');
CALL hk_add_col_if_missing('payments', 'rejection_reason', 'TEXT NULL AFTER rejected_by_admin_id');
CALL hk_add_col_if_missing('payments', 'email_notification_status', 'VARCHAR(50) NULL AFTER rejection_reason');

CALL hk_add_fk_if_missing('payments', 'fk_payments_verified_by_admin', 'FOREIGN KEY (verified_by_admin_id) REFERENCES admins(id) ON UPDATE CASCADE ON DELETE SET NULL');
CALL hk_add_fk_if_missing('payments', 'fk_payments_rejected_by_admin', 'FOREIGN KEY (rejected_by_admin_id) REFERENCES admins(id) ON UPDATE CASCADE ON DELETE SET NULL');

CALL hk_add_idx_if_missing('payments', 'idx_payments_order_id', 'order_id', FALSE);
CALL hk_add_idx_if_missing('payments', 'idx_payments_status', 'payment_status', FALSE);
CALL hk_add_idx_if_missing('payments', 'idx_payments_upi_txn', 'upi_transaction_id', FALSE);
CALL hk_add_idx_if_missing('payments', 'idx_payments_submitted_at', 'submitted_at', FALSE);

-- 3. Payment audit trail table
CREATE TABLE IF NOT EXISTS payment_audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  payment_id INT NOT NULL,
  order_id INT NOT NULL,
  action VARCHAR(50) NOT NULL,
  previous_status VARCHAR(50) NULL,
  new_status VARCHAR(50) NOT NULL,
  actor_type VARCHAR(20) NOT NULL,
  actor_id INT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (payment_id) REFERENCES payments(id) ON UPDATE CASCADE ON DELETE CASCADE,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON UPDATE CASCADE ON DELETE CASCADE
);

CALL hk_add_idx_if_missing('payment_audit_logs', 'idx_payment_audit_payment_id', 'payment_id', FALSE);

-- 4. Database-backed persistent storage for payment screenshots (zero-cost host support)
CREATE TABLE IF NOT EXISTS payment_proof_files (
  id INT AUTO_INCREMENT PRIMARY KEY,
  storage_key VARCHAR(128) NOT NULL UNIQUE,
  payment_id INT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size INT NOT NULL,
  file_data MEDIUMBLOB NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (payment_id) REFERENCES payments(id) ON UPDATE CASCADE ON DELETE CASCADE
);

-- 5. Store settings table (configurable UPI ID, display name, QR image URL)
CREATE TABLE IF NOT EXISTS store_settings (
  setting_key VARCHAR(100) PRIMARY KEY,
  setting_value TEXT NULL,
  updated_by_admin_id INT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (updated_by_admin_id) REFERENCES admins(id) ON UPDATE CASCADE ON DELETE SET NULL
);

-- Clean up temporary helper procedures
DROP PROCEDURE IF EXISTS hk_add_col_if_missing;
DROP PROCEDURE IF EXISTS hk_add_idx_if_missing;
DROP PROCEDURE IF EXISTS hk_add_fk_if_missing;

SELECT 'UPI Manual Payment migration completed successfully.' AS status;

