import express from 'express';
import { protect } from '../middlewares/auth.middleware.js';
import { getNotifications, markNotificationsRead } from '../controllers/notification.controller.js';

const router = express.Router();
router.use(protect);
router.get('/', getNotifications);
router.patch('/read-all', markNotificationsRead);

export default router;
