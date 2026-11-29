import { Router } from 'express';
import { listCategories, getCategory, createCategory, updateCategory, deleteCategory } from '../controllers/categoryController.js';
import { listProducts, getProduct, createProduct, updateProduct, deleteProduct } from '../controllers/productController.js';
import {
    dashboard,
    updateProfile,
    changePassword,
    getAdminUpiSettings,
    updateAdminUpiSettings,
    uploadAndInspectMerchantQr,
    inspectMerchantUpiUri,
} from '../controllers/adminController.js';
import { listCustomers, getCustomer, getCustomerAddresses } from '../controllers/customerController.js';
import { listOrders, getOrder, updateOrderStatus } from '../controllers/orderController.js';
import {
    listPayments,
    getPayment,
    getPaymentProof,
    verifyManualPayment,
    rejectManualPayment,
} from '../controllers/paymentController.js';
import { getCoupons, getCoupon, createCoupon, updateCoupon, deleteCoupon } from '../controllers/couponController.js';
import { getProductImages, uploadProductImages, setPrimaryImage, reorderImages, deleteProductImage } from '../controllers/productImageController.js';
import { listAdminReviews, moderateReview, removeReview } from '../controllers/reviewController.js';
import { getAdminInquiries, updateAdminInquiryStatus } from '../controllers/inquiryController.js';
import {
    listAdminInstagramPosts,
    createAdminInstagramPost,
    updateAdminInstagramPost,
    deleteAdminInstagramPost,
} from '../controllers/instagramController.js';
import {
    listAdminAnnouncements,
    updateAdminAnnouncementSettings,
    createAdminAnnouncement,
    updateAdminAnnouncement,
    deleteAdminAnnouncement,
} from '../controllers/announcementController.js';
import {
    uploadProductImage,
    uploadCategoryImage,
    uploadInstagramImage,
    uploadUpiQrImage,
} from '../middleware/upload.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth);

router.get('/dashboard', dashboard);
router.put('/profile', updateProfile);
router.put('/password', changePassword);
router.get('/settings/upi', getAdminUpiSettings);
router.put('/settings/upi', updateAdminUpiSettings);
router.post('/settings/upi/qr-image', uploadUpiQrImage.single('qr_image'), uploadAndInspectMerchantQr);
router.post('/settings/upi/parse-uri', inspectMerchantUpiUri);

// Categories
router.get('/categories', listCategories);
router.get('/categories/:id', getCategory);
router.post('/categories', uploadCategoryImage.single('image'), createCategory);
router.put('/categories/:id', uploadCategoryImage.single('image'), updateCategory);
router.delete('/categories/:id', deleteCategory);

// Instagram Gallery
router.get('/instagram', listAdminInstagramPosts);
router.post('/instagram', uploadInstagramImage.single('image'), createAdminInstagramPost);
router.put('/instagram/:id', uploadInstagramImage.single('image'), updateAdminInstagramPost);
router.delete('/instagram/:id', deleteAdminInstagramPost);

// Top Announcement Bar
router.get('/announcements', listAdminAnnouncements);
router.put('/announcements/settings', updateAdminAnnouncementSettings);
router.post('/announcements', createAdminAnnouncement);
router.put('/announcements/:id', updateAdminAnnouncement);
router.delete('/announcements/:id', deleteAdminAnnouncement);

// Products
router.get('/products', listProducts);
router.get('/products/:id', getProduct);
router.post('/products', createProduct);
router.put('/products/:id', updateProduct);
router.delete('/products/:id', deleteProduct);

// Product Images
router.get('/products/:productId/images', getProductImages);
router.post('/products/:productId/images', uploadProductImage.array('images'), uploadProductImages);
router.post('/products/:productId/images/:imageId/primary', setPrimaryImage);
router.put('/products/:productId/images/reorder', reorderImages);
router.delete('/products/:productId/images/:imageId', deleteProductImage);

// Error handler for multer errors
router.use((err: any, _req: any, res: any, next: any) => {
    if (err.message === 'INVALID_FILE_TYPE') {
        return res.status(400).json({ success: false, message: 'Invalid image type' });
    }
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, message: 'File is too large (max 5MB)' });
    }
    next(err);
});

// Customers
router.get('/customers', listCustomers);
router.get('/customers/:id', getCustomer);
router.get('/customers/:customerId/addresses', getCustomerAddresses);

// Orders
router.get('/orders', listOrders);
router.get('/orders/:id', getOrder);
router.put('/orders/:id/status', updateOrderStatus);

// Payments (Manual UPI Review & Verification)
router.get('/payments', listPayments);
router.get('/payments/:id', getPayment);
router.get('/payments/:id/proof', getPaymentProof);
router.post('/payments/:id/verify', verifyManualPayment);
router.post('/payments/:id/reject', rejectManualPayment);

// Customer Reviews Moderation
router.get('/reviews', listAdminReviews);
router.put('/reviews/:id/status', moderateReview);
router.delete('/reviews/:id', removeReview);

// Custom & Bulk Order Inquiries
router.get('/inquiries', getAdminInquiries);
router.put('/inquiries/:id/status', updateAdminInquiryStatus);

// Coupons
router.get('/coupons', getCoupons);
router.get('/coupons/:id', getCoupon);
router.post('/coupons', createCoupon);
router.put('/coupons/:id', updateCoupon);
router.delete('/coupons/:id', deleteCoupon);

export default router;
