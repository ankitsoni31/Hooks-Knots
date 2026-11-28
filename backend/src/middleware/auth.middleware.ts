import { Request, Response, NextFunction } from 'express';
import { errorResponse } from '../utils/response.js';
import { verifyJwt } from '../utils/jwt.js';
import { pool } from '../config/db.js';
import { RowDataPacket } from 'mysql2';

export interface AuthenticatedAdmin {
    id: number;
    email: string;
    name: string;
    role: string;
    tokenType: 'admin';
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
    let token: string | undefined;

    if (req.headers.authorization?.startsWith('Bearer ')) {
        token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.authToken) {
        token = req.cookies.authToken as string;
    }

    if (!token) {
        return errorResponse(res, 'Authentication required', 401);
    }

    try {
        const decoded = verifyJwt(token) as Partial<AuthenticatedAdmin>;
        if (!decoded || decoded.tokenType !== 'admin' || typeof decoded.id !== 'number') {
            return errorResponse(res, 'Admin authorization required', 403);
        }

        const [rows] = await pool.query<RowDataPacket[]>(
            'SELECT id, email, first_name, last_name, role FROM admins WHERE id = ? LIMIT 1',
            [decoded.id]
        );
        if (rows.length === 0) {
            return errorResponse(res, 'Admin authorization required', 403);
        }

        const adminRow = rows[0];
        (req as any).admin = {
            id: adminRow.id,
            email: adminRow.email,
            name: `${adminRow.first_name || ''} ${adminRow.last_name || ''}`.trim(),
            role: adminRow.role || 'admin',
            tokenType: 'admin',
        };
        return next();
    } catch {
        return errorResponse(res, 'Authentication required', 401);
    }
}
