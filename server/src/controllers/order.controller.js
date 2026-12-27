import asyncHandler from 'express-async-handler';
import Order from '../models/order.model.js';
import Product from '../models/product.model.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import { notifyUser } from '../sockets/index.js';
import { scheduleAutoRelease, schedulePendingOrderExpiry } from '../jobs/escrow.job.js';
import logger from '../utils/logger.js';

// @POST /api/orders — Place order
export const placeOrder = asyncHandler(async (req, res) => {
  const { productId, deliveryMethod, address, notes } = req.body;

  if (deliveryMethod !== 'pickup') {
    const requiredAddressFields = ['street', 'city', 'state', 'pincode'];
    if (!address || requiredAddressFields.some((field) => !String(address[field] || '').trim()))
      return errorResponse(res, 400, 'Enter your street address, city, state, and PIN code to continue.');
    if (!/^\d{6}$/.test(String(address.pincode).trim()))
      return errorResponse(res, 400, 'Enter a valid 6-digit Indian PIN code.');
  }

  const product = await Product.findById(productId).populate('seller');
  if (!product)              return errorResponse(res, 404, 'Product not found.');
  if (!product.seller)       return errorResponse(res, 400, 'Product seller is no longer available.');
  if (product.seller._id.toString() === req.user._id.toString())
    return errorResponse(res, 400, 'Cannot buy your own product.');
  if (product.status !== 'active') return errorResponse(res, 409, 'Product already sold.');

  const claimedProduct = await Product.findOneAndUpdate(
    { _id: productId, status: 'active' },
    { $set: { status: 'sold' } },
    { new: true }
  );
  if (!claimedProduct) return errorResponse(res, 409, 'Product already sold.');

  let order;
  try {
    order = await Order.create({
      buyer:   req.user._id,
      seller:  product.seller._id,
      product: product._id,
      amount:  product.price,
      delivery: { method: deliveryMethod || 'shipping', address: deliveryMethod === 'pickup' ? undefined : {
        street: String(address.street).trim(),
        city: String(address.city).trim(),
        state: String(address.state).trim(),
        pincode: String(address.pincode).trim(),
      } },
      notes,
      timeline: [{ status: 'pending', message: 'Order placed. Awaiting payment.' }],
    });
  } catch (err) {
    await Product.findByIdAndUpdate(productId, { status: 'active' });
    throw err;
  }
  // Queue connectivity must not keep the buyer on the checkout form. The
  // pending-order expiry is best-effort background work after the order is saved.
  void schedulePendingOrderExpiry(order._id.toString()).catch((error) => {
    logger.error(`Pending order expiry could not be scheduled [${order._id}]: ${error.message}`);
  });

  notifyUser(order.buyer.toString(), 'NEW_ORDER', { orderId: order._id, productTitle: product.title, status: 'pending' });
  notifyUser(order.seller.toString(), 'NEW_ORDER', { orderId: order._id, productTitle: product.title, status: 'pending' });

  successResponse(res, 201, 'Order placed. Proceed to payment.', { order });
});

// @GET /api/orders/my — Get user orders
export const getMyOrders = asyncHandler(async (req, res) => {
  const { role, page = 1, limit = 10, status } = req.query;
  const filter = role === 'seller'
    ? { seller: req.user._id }
    : { buyer: req.user._id };
  if (status) filter.escrowStatus = status;

  const orders = await Order.find(filter)
    .populate('product', 'title images price')
    .populate('buyer seller', 'name avatar email rating')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(parseInt(limit));

  const total = await Order.countDocuments(filter);
  successResponse(res, 200, 'Orders fetched.', {
    orders, total, page: parseInt(page), totalPages: Math.ceil(total / limit),
  });
});

// @GET /api/orders/:id — Get order by ID
export const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('product')
    .populate('buyer seller', 'name avatar email rating wallet');

  if (!order) return errorResponse(res, 404, 'Order not found.');
  const isParty = [order.buyer._id, order.seller._id]
    .some(id => id.toString() === req.user._id.toString());
  if (!isParty && req.user.role !== 'admin')
    return errorResponse(res, 403, 'Access denied.');

  successResponse(res, 200, 'Order fetched.', { order });
});

// @PATCH /api/orders/:id/mark-delivered — Seller marks as delivered
export const markDelivered = asyncHandler(async (req, res) => {
  const { trackingId } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return errorResponse(res, 404, 'Order not found.');
  if (order.seller.toString() !== req.user._id.toString())
    return errorResponse(res, 403, 'Only seller can mark delivered.');
  if (order.escrowStatus !== 'funded')
    return errorResponse(res, 400, 'Order must be funded to mark delivered.');

  order.escrowStatus        = 'delivered';
  order.delivery.trackingId = trackingId;
  order.delivery.deliveredAt = new Date();
  order.timeline.push({ status: 'delivered', message: 'Seller marked as delivered.' });
  await order.save();
  await scheduleAutoRelease(order._id.toString(), 7 * 24 * 60 * 60 * 1000);

  notifyUser(order.buyer.toString(), 'ORDER_DELIVERED', { orderId: order._id, status: 'delivered' });
  notifyUser(order.seller.toString(), 'ORDER_DELIVERED', { orderId: order._id, status: 'delivered' });

  successResponse(res, 200, 'Order marked as delivered.', { order });
});

// @PATCH /api/orders/:id/cancel — Cancel order
export const cancelOrder = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return errorResponse(res, 404, 'Order not found.');

  const isParty = [order.buyer, order.seller]
    .some(id => id.toString() === req.user._id.toString());
  if (!isParty) return errorResponse(res, 403, 'Access denied.');
  if (!['pending'].includes(order.escrowStatus))
    return errorResponse(res, 400, 'Cannot cancel after payment is made.');

  order.escrowStatus       = 'cancelled';
  order.cancellationReason = reason;
  order.timeline.push({ status: 'cancelled', message: `Cancelled: ${reason}` });
  await order.save();
  await Product.findByIdAndUpdate(order.product, { status: 'active' });

  notifyUser(order.buyer.toString(), 'ORDER_CANCELLED', { orderId: order._id, status: 'cancelled' });
  notifyUser(order.seller.toString(), 'ORDER_CANCELLED', { orderId: order._id, status: 'cancelled' });

  successResponse(res, 200, 'Order cancelled.', { order });
});
