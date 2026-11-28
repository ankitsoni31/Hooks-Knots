import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { createOrder, getPublicOrder, trackOrder } from '../controllers/orderController.js';
import { optionalUserAuth } from '../middleware/userAuth.middleware.js';

const router = Router();

const trackLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    message: { success: false, message: 'Too many tracking lookups. Please try again in a few minutes.' },
});

// Guest-friendly public order tracking
router.post('/track', trackLimiter, trackOrder);

// Customer order creation (binds to authenticated customer if logged in, or issues scoped orderAccessToken)
router.post('/', optionalUserAuth, createOrder);
router.get('/:id', optionalUserAuth, getPublicOrder);

export default router;
