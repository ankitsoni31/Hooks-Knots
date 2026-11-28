import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { submitBulkInquiry } from '../controllers/inquiryController.js';

const router = Router();

const inquiryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: { success: false, message: 'Too many inquiries submitted. Please try again later.' },
});

router.post('/', inquiryLimiter, submitBulkInquiry);

export default router;
