import Bull from 'bull';
import logger from '../utils/logger.js';
import Order from '../models/order.model.js';
import Product from '../models/product.model.js';
import { notifyUser } from '../sockets/index.js';

const escrowQueue = new Bull('escrow-auto-release', {
  redis: process.env.REDIS_URL || 'redis://localhost:6379',
});

// Process auto-release jobs
escrowQueue.process(async (job) => {
  const { orderId, type = 'release' } = job.data;
  if (type === 'expire-pending') {
    const order = await Order.findOneAndUpdate(
      { _id: orderId, escrowStatus: 'pending' },
      { $set: { escrowStatus: 'cancelled', cancellationReason: 'Payment was not completed in time.' }, $push: { timeline: { status: 'cancelled', message: 'Order expired because payment was not completed within 30 minutes.' } } },
      { new: true }
    );
    if (order) {
      await Product.findOneAndUpdate({ _id: order.product, status: 'sold' }, { $set: { status: 'active' } });
      notifyUser(order.buyer.toString(), 'ORDER_CANCELLED', { orderId: order._id, status: 'cancelled' });
      notifyUser(order.seller.toString(), 'ORDER_CANCELLED', { orderId: order._id, status: 'cancelled' });
    }
    return { expired: Boolean(order) };
  }
  logger.info(`⏳ Auto-releasing escrow for order: ${orderId}`);
  try {
    const response = await fetch(
      `${process.env.SERVER_URL || `http://127.0.0.1:${process.env.PORT || 5000}`}/api/payments/release-auto/${orderId}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-internal-key': process.env.INTERNAL_JOB_SECRET } }
    );
    const data = await response.json();
    if (!response.ok) throw new Error(`Auto-release request returned ${response.status}: ${data.message || 'unknown error'}`);
    logger.info(`✅ Escrow auto-released: ${JSON.stringify(data)}`);
  } catch (err) {
    logger.error(`❌ Auto-release failed: ${err.message}`);
    throw err;
  }
});

export const scheduleAutoRelease = async (orderId, delayMs) => {
  await escrowQueue.add({ orderId, type: 'release' }, { delay: delayMs, attempts: 3, backoff: { type: 'exponential', delay: 5000 } });
  logger.info(`📅 Scheduled auto-release for order ${orderId} in ${delayMs / 3600000}h`);
};

export const schedulePendingOrderExpiry = async (orderId) => {
  await escrowQueue.add({ orderId, type: 'expire-pending' }, { delay: 30 * 60 * 1000, attempts: 3, backoff: { type: 'exponential', delay: 5000 } });
};

escrowQueue.on('failed', (job, err) => {
  logger.error(`❌ Escrow job failed [${job.id}]: ${err.message}`);
});

export default escrowQueue;
