import asyncHandler from 'express-async-handler';
import Notification from '../models/notification.model.js';
import { successResponse } from '../utils/apiResponse.js';

export const getNotifications = asyncHandler(async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(50).lean(),
    Notification.countDocuments({ recipient: req.user._id, readAt: null }),
  ]);
  successResponse(res, 200, 'Notifications fetched.', { notifications, unreadCount });
});

export const markNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  successResponse(res, 200, 'Notifications marked as read.');
});
