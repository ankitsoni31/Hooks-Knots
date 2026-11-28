import { Router } from 'express';
import authRoutes from './authRoutes.js';
import productRoutes from './productRoutes.js';
import categoryRoutes from './categoryRoutes.js';
import orderRoutes from './orderRoutes.js';
import customerRoutes from './customerRoutes.js';
import addressRoutes from './addressRoutes.js';
import paymentRoutes from './paymentRoutes.js';
import adminRoutes from './adminRoutes.js';
import couponRoutes from './couponRoutes.js';
import userAuthRoutes from './userAuthRoutes.js';
import userProfileRoutes from './userProfileRoutes.js';
import reviewRoutes from './reviewRoutes.js';
import inquiryRoutes from './inquiryRoutes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/orders', orderRoutes);
router.use('/customers', customerRoutes);
router.use('/addresses', addressRoutes);
router.use('/payments', paymentRoutes);
router.use('/admin', adminRoutes);
router.use('/coupons', couponRoutes);
router.use('/reviews', reviewRoutes);
router.use('/inquiries', inquiryRoutes);
router.use('/auth/user', userAuthRoutes);
router.use('/user', userProfileRoutes);

export default router;
