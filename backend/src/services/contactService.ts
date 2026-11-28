import { pool } from '../config/db.js';
import type { ResultSetHeader } from 'mysql2';

export interface ContactSubmission {
    name: string;
    email: string;
    subject: string;
    message: string;
}

/**
 * Ensure the `contact_messages` table exists (called once at startup).
 */
export async function ensureContactTable(): Promise<void> {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS contact_messages (
            id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            name        VARCHAR(150)   NOT NULL,
            email       VARCHAR(255)   NOT NULL,
            subject     VARCHAR(255)   NOT NULL,
            message     TEXT           NOT NULL,
            status      ENUM('NEW','READ','REPLIED','CLOSED') DEFAULT 'NEW',
            created_at  DATETIME       DEFAULT CURRENT_TIMESTAMP,
            updated_at  DATETIME       DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_status (status),
            INDEX idx_created (created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
}

/**
 * Save a new contact form submission.
 */
export async function createContactMessage(data: ContactSubmission): Promise<{ id: number }> {
    const [result] = await pool.query<ResultSetHeader>(
        `INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)`,
        [data.name, data.email, data.subject, data.message]
    );
    return { id: result.insertId };
}
