import jwt from 'jsonwebtoken';
import { JWT_EXPIRES_IN, JWT_SECRET } from '../config/config.js';

const jwtSecret = JWT_SECRET as string;

export function signJwt(payload: Record<string, unknown>, expiresIn: string = JWT_EXPIRES_IN) {
    const options = { expiresIn } as unknown as Record<string, unknown>;
    return jwt.sign(payload as string | object, jwtSecret, options);
}

export function verifyJwt(token: string) {
    return jwt.verify(token, jwtSecret);
}

export interface OrderAccessPayload {
    purpose: 'order_payment_proof';
    orderId: number;
    orderNumber: string;
    customerId: number;
}

export function signOrderAccessToken(payload: Omit<OrderAccessPayload, 'purpose'>): string {
    return signJwt(
        {
            purpose: 'order_payment_proof',
            orderId: payload.orderId,
            orderNumber: payload.orderNumber,
            customerId: payload.customerId,
        },
        '24h'
    );
}

export function verifyOrderAccessToken(token: string): OrderAccessPayload | null {
    try {
        const decoded = verifyJwt(token) as Partial<OrderAccessPayload>;
        if (
            decoded &&
            decoded.purpose === 'order_payment_proof' &&
            typeof decoded.orderId === 'number' &&
            typeof decoded.orderNumber === 'string' &&
            typeof decoded.customerId === 'number'
        ) {
            return decoded as OrderAccessPayload;
        }
        return null;
    } catch {
        return null;
    }
}
