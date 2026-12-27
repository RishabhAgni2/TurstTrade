import User from '../models/user.model.js';
import Product from '../models/product.model.js';
import Order from '../models/order.model.js';

const image = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=82`;

export const demoProducts = [
  { title: 'Studio wireless headphones', description: 'Comfortable over-ear wireless headphones with a clean sound profile, soft cushions, and long battery life. A great everyday pair for study, calls, and music.', price: 2499, category: 'Electronics', condition: 'like-new', image: image('photo-1505740420928-5e560c06d30e'), location: { city: 'Bengaluru', state: 'Karnataka', pincode: '560001' }, tags: ['demo', 'catalog-v1', 'audio', 'headphones'] },
  { title: 'Classic minimalist wristwatch', description: 'A polished everyday wristwatch with a simple dial and comfortable strap. Kept in very good condition and ready to wear.', price: 1899, category: 'Other', condition: 'like-new', image: image('photo-1523275335684-37898b6baf30'), location: { city: 'Pune', state: 'Maharashtra', pincode: '411001' }, tags: ['demo', 'catalog-v1', 'watch', 'accessories'] },
  { title: 'Mirrorless camera starter kit', description: 'A compact mirrorless camera for travel and everyday photography. Includes a standard lens and is a useful starter setup for a new creator.', price: 28999, category: 'Electronics', condition: 'good', image: image('photo-1516035069371-29a1b244cc32'), location: { city: 'Mumbai', state: 'Maharashtra', pincode: '400001' }, tags: ['demo', 'catalog-v1', 'camera', 'photography'] },
  { title: 'Everyday running sneakers', description: 'Lightweight everyday sneakers with cushioned soles and a breathable upper. Clean, comfortable, and suitable for walking or casual wear.', price: 2199, category: 'Clothing', condition: 'good', image: image('photo-1542291026-7eec264c27ff'), location: { city: 'Hyderabad', state: 'Telangana', pincode: '500001' }, tags: ['demo', 'catalog-v1', 'shoes', 'sneakers'] },
  { title: 'Slim silver laptop', description: 'A slim laptop suitable for study, browsing, and office tasks. Includes a charger and has been reset for its next owner.', price: 32999, category: 'Electronics', condition: 'good', image: image('photo-1496181133206-80ce9b88a853'), location: { city: 'Delhi', state: 'Delhi', pincode: '110001' }, tags: ['demo', 'catalog-v1', 'laptop', 'computer'] },
  { title: 'Daily commute backpack', description: 'A practical backpack with a padded laptop section, roomy main compartment, and adjustable straps for work, college, or short trips.', price: 1299, category: 'Other', condition: 'like-new', image: image('photo-1553062407-98eeb64c6a62'), location: { city: 'Chennai', state: 'Tamil Nadu', pincode: '600001' }, tags: ['demo', 'catalog-v1', 'bag', 'backpack'] },
  { title: 'The Great Gatsby hardcover', description: 'A well-kept hardcover edition of a classic novel. The pages are clean and the book is ready for another place on the bookshelf.', price: 499, category: 'Books', condition: 'good', image: image('photo-1544947950-fa07a98d237f'), location: { city: 'Jaipur', state: 'Rajasthan', pincode: '302001' }, tags: ['demo', 'catalog-v1', 'book', 'reading'] },
  { title: 'Modern adjustable desk lamp', description: 'A modern desk lamp with an adjustable neck for focused study or work lighting. Compact enough for a bedside or office table.', price: 899, category: 'Furniture', condition: 'good', image: image('photo-1507473885765-e6ed057f782c'), location: { city: 'Kochi', state: 'Kerala', pincode: '682001' }, tags: ['demo', 'catalog-v1', 'lamp', 'home'] },
];

export const asDemoProductRecord = (product, seller) => ({
  ...product,
  seller,
  images: [{ url: product.image }],
  isFeatured: true,
  status: 'active',
});

let catalogSeedPromise;

export const ensureDemoCatalog = async () => {
  if (process.env.DEMO_MODE !== 'true') return false;
  if (!catalogSeedPromise) {
    catalogSeedPromise = (async () => {
      let seller = await User.findOne({ email: 'seller@trusttrade.demo' });
      if (!seller) {
        try {
          seller = await User.create({
            name: 'Demo Seller',
            email: 'seller@trusttrade.demo',
            password: 'TrustTradeSeller2026!',
            role: 'seller',
            isVerified: true,
          });
        } catch (error) {
          if (error.code !== 11000) throw error;
          seller = await User.findOne({ email: 'seller@trusttrade.demo' });
        }
      }

      const catalog = await Product.find({ seller: seller._id, tags: 'catalog-v1' }).select('_id status').lean();
      let changed = false;
      for (const product of catalog.filter((item) => item.status === 'sold')) {
        const hasOpenOrder = await Order.exists({
          product: product._id,
          escrowStatus: { $in: ['pending', 'funded', 'delivered', 'disputed'] },
        });
        if (!hasOpenOrder) {
          await Product.updateOne({ _id: product._id, status: 'sold' }, { $set: { status: 'active' } });
          changed = true;
        }
      }

      const activeCount = await Product.countDocuments({ seller: seller._id, tags: 'catalog-v1', status: 'active' });
      if (activeCount >= demoProducts.length) return changed;

      await Promise.all(demoProducts.map((product) => Product.updateOne(
        { seller: seller._id, title: product.title },
        { $setOnInsert: asDemoProductRecord(product, seller._id) },
        { upsert: true },
      )));
      return true;
    })().catch((error) => {
      catalogSeedPromise = null;
      throw error;
    });
  }
  return catalogSeedPromise;
};
