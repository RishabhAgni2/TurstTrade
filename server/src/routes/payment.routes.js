import express from 'express';
import { createPaymentOrder, simulateDemoPayment, cancelPaymentCheckout, verifyPayment, confirmDelivery, autoReleaseEscrow, getWallet } from '../controllers/payment.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { paymentRateLimiter } from '../middlewares/rateLimiter.js';

const router = express.Router();

router.post('/create-order',             protect, paymentRateLimiter, createPaymentOrder);
router.post('/demo-pay/:orderId',         protect, paymentRateLimiter, simulateDemoPayment);
router.post('/cancel-checkout/:orderId',  protect, cancelPaymentCheckout);
router.post('/verify',                   protect, paymentRateLimiter, verifyPayment);
router.post('/confirm-delivery/:orderId', protect, confirmDelivery);
router.post('/release-auto/:orderId',    autoReleaseEscrow); // guarded by INTERNAL_JOB_SECRET in the controller
router.get('/wallet',                    protect, getWallet);

export default router;
