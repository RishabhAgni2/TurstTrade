import { Server } from 'socket.io';
import { verifyAccessToken } from '../utils/jwt.js';
import logger from '../utils/logger.js';
import Chat from '../models/chat.model.js';
import User from '../models/user.model.js';
import Notification from '../models/notification.model.js';

let io;
const onlineUsers = new Map(); // userId -> socketId

export const initSocket = (server) => {
  io = new Server(server, {
    cors: { origin: process.env.CLIENT_URL, credentials: true },
    pingTimeout: 60000,
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required.'));
      const decoded = verifyAccessToken(token);
      socket.userId = decoded.id;
      next();
    } catch {
      next(new Error('Invalid token.'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    onlineUsers.set(userId, socket.id);
    logger.info(`🔌 Socket connected: ${userId}`);

    // Join personal room
    socket.join(userId);

    // Join chat room
    socket.on('JOIN_CHAT', async (chatId) => {
      if (!chatId) return;
      try {
        const chat = await Chat.findOne({ _id: chatId, participants: userId, isBlocked: false }).select('_id');
        if (chat) socket.join(`chat:${chatId}`);
      } catch (err) { logger.warn(`Socket room join failed for ${userId}: ${err.message}`); }
    });
    socket.on('LEAVE_CHAT', (chatId) => socket.leave(`chat:${chatId}`));

    // Typing indicator
    socket.on('TYPING', async ({ chatId }) => {
      try {
        const chat = await Chat.findOne({ _id: chatId, participants: userId, isBlocked: false }).select('_id');
        if (chat) socket.to(`chat:${chatId}`).emit('USER_TYPING', { chatId, userId });
      } catch (err) { logger.warn(`Typing event failed for ${userId}: ${err.message}`); }
    });

    socket.on('disconnect', () => {
      onlineUsers.delete(userId);
      logger.info(`🔌 Socket disconnected: ${userId}`);
    });
  });

  return io;
};

// Notify specific user
export const notifyUser = (userId, event, data) => {
  if (io) io.to(userId).emit(event, data);
  void (async () => {
    try {
      const user = await User.findById(userId).select('role').lean();
      const isSeller = user?.role === 'seller';
      const details = {
        NEW_ORDER: isSeller
          ? ['New order', `${data.productTitle || 'Your listing'} has a new order request.`]
          : ['Order placed', `Your order for ${data.productTitle || 'an item'} is ready for payment.`],
        ORDER_FUNDED: isSeller
          ? ['Payment secured', `The buyer paid for ${data.productTitle || 'the order'}. Please prepare it for delivery.`]
          : ['Payment in escrow', 'Your payment is secured. The seller can now prepare your order.'],
        ORDER_DELIVERED: isSeller
          ? ['Delivery updated', 'You marked this order delivered. The buyer can confirm receipt.']
          : ['Order marked delivered', 'The seller marked your order delivered. Check it and confirm when received.'],
        ORDER_CANCELLED: ['Order cancelled', 'An order was cancelled. Open order details to see the status.'],
        ORDER_RELEASED: isSeller
          ? ['Order completed', 'The buyer confirmed delivery and the order is complete.']
          : ['Order completed', 'Your delivery was confirmed and the order is complete.'],
        FUNDS_RELEASED: ['Funds released', `₹${Number(data.amount || 0).toLocaleString('en-IN')} was released to your wallet.`],
        DISPUTE_RAISED: ['Order dispute', 'A dispute was opened for this order. Review the order for details.'],
        DISPUTE_RESOLVED: ['Dispute resolved', `The dispute was resolved: ${data.resolution || 'see order details'}.`],
      }[event] || ['TrustTrade update', 'There is an update on one of your orders.'];
      const notification = await Notification.create({
        recipient: userId,
        event,
        title: details[0],
        message: details[1],
        data: { orderId: data.orderId, disputeId: data.disputeId, status: data.status },
      });
      if (io) io.to(userId).emit('NOTIFICATION', notification.toObject());
    } catch (err) {
      logger.warn(`Notification persistence failed for ${userId}: ${err.message}`);
    }
  })();
};

// Broadcast to chat room
export const broadcastToChat = (chatId, event, data) => {
  if (io) io.to(`chat:${chatId}`).emit(event, data);
};

export const getIO = () => io;
