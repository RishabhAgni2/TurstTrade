import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/user.model.js';
import Product from '../models/product.model.js';
import { demoProducts, asDemoProductRecord } from '../config/demoProducts.js';

const demoUsers = [
  { name: 'Demo Admin', email: 'admin@trusttrade.demo', password: 'TrustTradeAdmin2026!', role: 'admin' },
  { name: 'Demo Buyer', email: 'buyer@trusttrade.demo', password: 'TrustTradeBuyer2026!', role: 'buyer' },
  { name: 'Demo Seller', email: 'seller@trusttrade.demo', password: 'TrustTradeSeller2026!', role: 'seller' },
];

try {
  await connectDB();
  const users = {};
  for (const credentials of demoUsers) {
    let user = await User.findOne({ email: credentials.email }).select('+password');
    if (!user) user = new User(credentials);
    else Object.assign(user, credentials);
    user.isVerified = true;
    user.isBanned = false;
    await user.save();
    users[credentials.role] = user;
  }

  for (const product of demoProducts) {
    const existing = await Product.findOne({ seller: users.seller._id, title: product.title });
    if (!existing) await Product.create(asDemoProductRecord(product, users.seller._id));
    else await Product.findByIdAndUpdate(existing._id, asDemoProductRecord(product, users.seller._id));
  }

  console.log('Demo accounts ready:');
  for (const { email, password, role } of demoUsers) console.log(`${role}: ${email} / ${password}`);
} catch (error) {
  console.error('Could not seed demo accounts:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
