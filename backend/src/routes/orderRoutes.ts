import { Router } from 'express';
import { createOrder, getPublicOrder } from '../controllers/orderController.js';
import { optionalUserAuth } from '../middleware/userAuth.middleware.js';

const router = Router();

// Customer order creation (binds to authenticated customer if logged in, or issues scoped orderAccessToken)
router.post('/', optionalUserAuth, createOrder);
router.get('/:id', optionalUserAuth, getPublicOrder);

export default router;
