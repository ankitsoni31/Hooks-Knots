import { Request, Response, NextFunction } from 'express';
import { errorResponse } from '../utils/response.js';
import { verifyJwt } from '../utils/jwt.js';

export interface AuthenticatedUser {
    id: number;
    email: string;
    name: string;
    tokenType?: string;
}

function extractCustomerToken(req: Request): string | undefined {
    if (req.headers.authorization?.startsWith('Bearer ')) {
        return req.headers.authorization.split(' ')[1];
    }
    if (req.cookies?.userAuthToken) {
        return req.cookies.userAuthToken as string;
    }
    return undefined;
}

function parseCustomerJwt(token: string): AuthenticatedUser | null {
    try {
        const decoded = verifyJwt(token) as Record<string, unknown>;
        if (!decoded || typeof decoded.id !== 'number') return null;
        // Never allow admin tokens or scoped order-access tokens to impersonate a customer session
        if (decoded.tokenType === 'admin' || decoded.purpose) return null;
        return decoded as unknown as AuthenticatedUser;
    } catch {
        return null;
    }
}

export async function requireUserAuth(req: Request, res: Response, next: NextFunction) {
    const token = extractCustomerToken(req);

    if (!token) {
        return errorResponse(res, 'Authentication required', 401);
    }

    const user = parseCustomerJwt(token);
    if (!user) {
        return errorResponse(res, 'Authentication required', 401);
    }

    (req as any).user = user;
    return next();
}

export async function optionalUserAuth(req: Request, _res: Response, next: NextFunction) {
    const token = extractCustomerToken(req);
    if (token) {
        const user = parseCustomerJwt(token);
        if (user) {
            (req as any).user = user;
        }
    }
    return next();
}
