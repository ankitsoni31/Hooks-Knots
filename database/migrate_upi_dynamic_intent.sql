-- Safe, non-destructive, idempotent migration for Dynamic UPI QR + Mobile UPI Intent enhancements
-- Preserves all existing orders, customers, products, and payment records.

USE hooks_knots;

DELIMITER $$

DROP PROCEDURE IF EXISTS hk_dyn_add_col_if_missing $$
CREATE PROCEDURE hk_dyn_add_col_if_missing(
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

DROP PROCEDURE IF EXISTS hk_dyn_add_idx_if_missing $$
CREATE PROCEDURE hk_dyn_add_idx_if_missing(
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

DELIMITER ;

-- 1. Orders table: optional payment expiration timestamp
CALL hk_dyn_add_col_if_missing('orders', 'payment_expires_at', 'TIMESTAMP NULL AFTER placed_at');

-- 2. Payments table: unique server UPI reference (tr) and initiation method tracking
CALL hk_dyn_add_col_if_missing('payments', 'initiation_method', 'VARCHAR(30) NULL AFTER payment_method');
CALL hk_dyn_add_col_if_missing('payments', 'initiation_app', 'VARCHAR(40) NULL AFTER initiation_method');
CALL hk_dyn_add_col_if_missing('payments', 'initiated_at', 'TIMESTAMP NULL AFTER initiation_app');
CALL hk_dyn_add_col_if_missing('payments', 'upi_reference', 'VARCHAR(100) NULL AFTER upi_transaction_id');

CALL hk_dyn_add_idx_if_missing('payments', 'idx_payments_upi_ref', 'upi_reference', TRUE);

DROP PROCEDURE IF EXISTS hk_dyn_add_col_if_missing;
DROP PROCEDURE IF EXISTS hk_dyn_add_idx_if_missing;

SELECT 'Dynamic UPI QR + Intent migration completed successfully.' AS status;
