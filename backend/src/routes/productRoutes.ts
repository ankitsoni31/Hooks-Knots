import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { listProducts, getProduct } from '../controllers/productController.js';
import { getProductReviews, submitProductReview } from '../controllers/reviewController.js';
import { subscribeBackInStock } from '../controllers/stockAlertController.js';
import { optionalUserAuth } from '../middleware/userAuth.middleware.js';
import { uploadPaymentProof } from '../middleware/upload.middleware.js';

const router = Router();

const reviewLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: { success: false, message: 'Too many review submissions. Please try again later.' },
});

router.get('/', listProducts);
router.get('/:id/reviews', getProductReviews);
router.post('/:id/reviews', reviewLimiter, optionalUserAuth, uploadPaymentProof.single('photo'), submitProductReview);
router.post('/:id/stock-alert', reviewLimiter, subscribeBackInStock);
router.get('/:id', getProduct);

export default router;
