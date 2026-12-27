import asyncHandler from 'express-async-handler';
import User from '../models/user.model.js';
import Order from '../models/order.model.js';
import Product from '../models/product.model.js';
import Dispute from '../models/dispute.model.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';

export const getUsers = asyncHandler(async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).select('-password -refreshTokens -otp');
  successResponse(res, 200, 'Users fetched.', { users });
});

export const banUser = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) return errorResponse(res, 404, 'User not found.');
  if (target._id.toString() === req.user._id.toString()) return errorResponse(res, 400, 'You cannot ban your own admin account.');
  if (target.role === 'admin') return errorResponse(res, 400, 'Admin accounts cannot be changed from this screen.');
  if (target.email.endsWith('@trusttrade.demo')) return errorResponse(res, 400, 'Shared demo accounts cannot be banned.');
  const user = await User.findByIdAndUpdate(req.params.id, { isBanned: req.body.isBanned === true }, { new: true });
  successResponse(res, 200, 'User updated.', { user: user.toPublicJSON() });
});

export const getDashboardStats = asyncHandler(async (req, res) => {
  const [users, products, orders, disputes] = await Promise.all([
    User.countDocuments(),
    Product.countDocuments({ status: 'active' }),
    Order.countDocuments(),
    Dispute.countDocuments({ status: 'open' }),
  ]);
  const revenueAgg = await Order.aggregate([
    { $match: { escrowStatus: 'released' } },
    { $group: { _id: null, total: { $sum: '$amount' }, fees: { $sum: '$platformFee' } } },
  ]);
  successResponse(res, 200, 'Stats fetched.', {
    users, products, orders, disputes,
    revenue: revenueAgg[0]?.total || 0,
    platformFee: revenueAgg[0]?.fees || 0,
  });
});
