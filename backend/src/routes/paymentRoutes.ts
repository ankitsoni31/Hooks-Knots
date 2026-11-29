import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { getUpiConfig, initiateUpiPayment, submitUpiProof } from '../controllers/paymentController.js';
import { optionalUserAuth } from '../middleware/userAuth.middleware.js';
import { uploadPaymentProof } from '../middleware/upload.middleware.js';
import { STORAGE_CONFIG } from '../config/config.js';
import { errorResponse } from '../utils/response.js';

const router = Router();

const paymentInitLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many payment initiation requests. Please try again shortly.' },
});

const proofUploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many payment submission attempts. Please try again later.' },
});

router.get('/upi/config', getUpiConfig);

router.post('/upi/initiate', paymentInitLimiter, optionalUserAuth, initiateUpiPayment);

router.post(
    '/upi/submit',
    proofUploadLimiter,
    optionalUserAuth,
    (req: Request, res: Response, next: NextFunction) => {
        uploadPaymentProof.single('screenshot')(req, res, (err: any) => {
            if (!err) return next();
            if (err.code === 'LIMIT_FILE_SIZE') {
                return errorResponse(
                    res,
                    `Screenshot exceeds maximum allowed size of ${STORAGE_CONFIG.maxFileSizeMb}MB`,
                    400
                );
            }
            if (err.message === 'INVALID_FILE_TYPE') {
                return errorResponse(
                    res,
                    'Invalid file format. Only JPEG, JPG, PNG, and WEBP screenshots are allowed.',
                    400
                );
            }
            return errorResponse(res, 'Invalid file upload', 400);
        });
    },
    submitUpiProof
);

export default router;
