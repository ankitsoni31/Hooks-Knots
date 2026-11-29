import { pool } from './config/db.js';
import { RowDataPacket } from 'mysql2';

async function columnExists(table: string, column: string): Promise<boolean> {
    const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT 1 FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, column]
    );
    return rows.length > 0;
}

async function indexExists(table: string, index: string): Promise<boolean> {
    const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT 1 FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
        [table, index]
    );
    return rows.length > 0;
}

async function fkExists(table: string, constraint: string): Promise<boolean> {
    const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
         WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
        [table, constraint]
    );
    return rows.length > 0;
}

export async function runUpiMigration() {
    console.log('Running UPI Manual Payment database migration...');

    // 1. Orders enhancements
    if (!(await columnExists('orders', 'idempotency_key'))) {
        await pool.query('ALTER TABLE orders ADD COLUMN idempotency_key VARCHAR(100) NULL AFTER order_number');
    }
    if (!(await columnExists('orders', 'stock_deducted'))) {
        await pool.query('ALTER TABLE orders ADD COLUMN stock_deducted BOOLEAN NOT NULL DEFAULT FALSE AFTER status');
    }
    if (!(await columnExists('orders', 'payment_expires_at'))) {
        await pool.query('ALTER TABLE orders ADD COLUMN payment_expires_at TIMESTAMP NULL AFTER placed_at');
    }
    if (!(await indexExists('orders', 'idx_orders_idempotency_key'))) {
        await pool.query('CREATE UNIQUE INDEX idx_orders_idempotency_key ON orders(idempotency_key)');
    }
    await pool.query(
        `UPDATE orders SET stock_deducted = TRUE
         WHERE status IN ('CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED') AND stock_deducted = FALSE`
    );

    // 2. Payments enhancements
    await pool.query("ALTER TABLE payments MODIFY COLUMN payment_status VARCHAR(50) NOT NULL DEFAULT 'PENDING'");

    const paymentColumns: Array<[string, string]> = [
        ['initiation_method', 'VARCHAR(30) NULL AFTER payment_method'],
        ['initiation_app', 'VARCHAR(40) NULL AFTER initiation_method'],
        ['initiated_at', 'TIMESTAMP NULL AFTER initiation_app'],
        ['upi_transaction_id', 'VARCHAR(120) NULL AFTER payment_status'],
        ['upi_reference', 'VARCHAR(100) NULL AFTER upi_transaction_id'],
        ['screenshot_path', 'VARCHAR(1024) NULL AFTER upi_reference'],
        ['screenshot_mime', 'VARCHAR(100) NULL AFTER screenshot_path'],
        ['screenshot_size', 'INT NULL AFTER screenshot_mime'],
        ['submitted_at', 'TIMESTAMP NULL AFTER screenshot_size'],
        ['verified_at', 'TIMESTAMP NULL AFTER submitted_at'],
        ['verified_by_admin_id', 'INT NULL AFTER verified_at'],
        ['rejected_at', 'TIMESTAMP NULL AFTER verified_by_admin_id'],
        ['rejected_by_admin_id', 'INT NULL AFTER rejected_at'],
        ['rejection_reason', 'TEXT NULL AFTER rejected_by_admin_id'],
        ['email_notification_status', 'VARCHAR(50) NULL AFTER rejection_reason'],
    ];

    for (const [col, def] of paymentColumns) {
        if (!(await columnExists('payments', col))) {
            await pool.query(`ALTER TABLE payments ADD COLUMN \`${col}\` ${def}`);
        }
    }

    if (!(await fkExists('payments', 'fk_payments_verified_by_admin'))) {
        await pool.query(
            'ALTER TABLE payments ADD CONSTRAINT fk_payments_verified_by_admin FOREIGN KEY (verified_by_admin_id) REFERENCES admins(id) ON UPDATE CASCADE ON DELETE SET NULL'
        );
    }
    if (!(await fkExists('payments', 'fk_payments_rejected_by_admin'))) {
        await pool.query(
            'ALTER TABLE payments ADD CONSTRAINT fk_payments_rejected_by_admin FOREIGN KEY (rejected_by_admin_id) REFERENCES admins(id) ON UPDATE CASCADE ON DELETE SET NULL'
        );
    }

    const paymentIndexes: Array<[string, string]> = [
        ['idx_payments_order_id', 'order_id'],
        ['idx_payments_status', 'payment_status'],
        ['idx_payments_upi_txn', 'upi_transaction_id'],
        ['idx_payments_submitted_at', 'submitted_at'],
    ];
    for (const [idx, cols] of paymentIndexes) {
        if (!(await indexExists('payments', idx))) {
            await pool.query(`CREATE INDEX \`${idx}\` ON payments(${cols})`);
        }
    }
    if (!(await indexExists('payments', 'idx_payments_upi_ref'))) {
        await pool.query('CREATE UNIQUE INDEX idx_payments_upi_ref ON payments(upi_reference)');
    }

    // 3. Audit trail table
    await pool.query(`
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
        )
    `);
    if (!(await indexExists('payment_audit_logs', 'idx_payment_audit_payment_id'))) {
        await pool.query('CREATE INDEX idx_payment_audit_payment_id ON payment_audit_logs(payment_id)');
    }

    // 4. Database blob storage table for payment proofs
    await pool.query(`
        CREATE TABLE IF NOT EXISTS payment_proof_files (
            id INT AUTO_INCREMENT PRIMARY KEY,
            storage_key VARCHAR(128) NOT NULL UNIQUE,
            payment_id INT NULL,
            mime_type VARCHAR(100) NOT NULL,
            file_size INT NOT NULL,
            file_data MEDIUMBLOB NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (payment_id) REFERENCES payments(id) ON UPDATE CASCADE ON DELETE CASCADE
        )
    `);

    // 5. Store settings table
    await pool.query(`
        CREATE TABLE IF NOT EXISTS store_settings (
            setting_key VARCHAR(100) PRIMARY KEY,
            setting_value TEXT NULL,
            updated_by_admin_id INT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (updated_by_admin_id) REFERENCES admins(id) ON UPDATE CASCADE ON DELETE SET NULL
        )
    `);

    console.log('UPI Manual Payment database migration complete.');
}

// Run when executed directly as a script
const isDirectRun = process.argv[1]?.endsWith('migrate-upi.js') || process.argv[1]?.endsWith('migrate-upi.ts');
if (isDirectRun) {
    runUpiMigration()
        .then(() => process.exit(0))
        .catch((err) => {
            console.error('Migration failed:', err);
            process.exit(1);
        });
}

