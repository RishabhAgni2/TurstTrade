import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  MapPin, Star, Shield, MessageSquare,
  ChevronLeft, ChevronRight, Eye
} from 'lucide-react';
import api from '../../store/api/axios.js';
import Loader from '../../components/common/Loader.jsx';
import toast from 'react-hot-toast';
import { setCurrentOrder, updateOrderStatus } from '../../store/slices/order.slice.js';
import { emitOrderStatus } from '../../utils/orderEvents.js';

const ProductPage = () => {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const dispatch   = useDispatch();
  const { isAuthenticated, user } = useSelector(s => s.auth);

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [imgIdx, setImgIdx]   = useState(0);
  const [placing, setPlacing] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [shippingAddress, setShippingAddress] = useState({ street: '', city: '', state: '', pincode: '' });
  const [checkoutOrderId, setCheckoutOrderId] = useState(null);
  const [demoCheckout, setDemoCheckout] = useState(false);
  const [loadError, setLoadError] = useState('');
  const checkoutOperation = useRef(null);

  useEffect(() => {
    api.get(`/products/${id}`)
      .then(({ data }) => setProduct(data.data.product))
      .catch((error) => setLoadError(error.response?.data?.message || 'Could not load this product. Check your connection and try again.'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    setShippingAddress({
      street: user?.address?.street || '',
      city: user?.address?.city || '',
      state: user?.address?.state || '',
      pincode: user?.address?.pincode || '',
    });
  }, [user]);

  useEffect(() => {
    const handleOrderStatus = (event) => {
      const { orderId, status, order } = event.detail || {};
      if (!checkoutOrderId || orderId !== checkoutOrderId || status !== 'funded') return;
      setPlacing(false);
      navigate(`/orders/${checkoutOrderId}`, { state: { order } });
    };

    window.addEventListener('trusttrade:order-status', handleOrderStatus);
    return () => window.removeEventListener('trusttrade:order-status', handleOrderStatus);
  }, [checkoutOrderId, navigate]);

  /* ── Buy Now → place order → open Razorpay ── */
  const cancelCheckout = () => {
    if (checkoutOperation.current && placing) {
      checkoutOperation.current.cancelled = true;
      toast('Cancelling checkout…');
    }
    setPlacing(false);
    setCheckoutOpen(false);
  };

  const handleBuyNow = () => {
    if (!isAuthenticated) return navigate('/login');
    if (product.seller?._id === user?._id)
      return toast.error("You can't buy your own product");
    setCheckoutOpen(true);
  };

  const submitCheckout = async (event) => {
    event.preventDefault();
    const operation = { cancelled: false };
    checkoutOperation.current = operation;
    let pendingOrderId = null;
    setPlacing(true);
    try {
      // Step 1 — place order
      const { data: orderData } = await api.post('/orders', {
        productId:      product._id,
        deliveryMethod: 'shipping',
        address: shippingAddress,
      }, { timeout: 20000 });
      const orderId = orderData.data.order._id;
      pendingOrderId = orderId;
      setCheckoutOrderId(orderId);

      if (operation.cancelled) {
        try {
          await api.patch(`/orders/${orderId}/cancel`, { reason: 'Buyer cancelled checkout.' }, { timeout: 10000 });
          setCheckoutOrderId(null);
          toast.success('Checkout cancelled. The listing is available again.');
        } catch (cancelError) {
          toast.error(cancelError.response?.data?.message || 'Could not cancel automatically. Opening your order so you can continue.');
          navigate(`/orders/${orderId}`);
        } finally {
          if (checkoutOperation.current === operation) checkoutOperation.current = null;
        }
        return;
      }
      setCheckoutOpen(false);

      // Step 2 — create Razorpay payment order
      const { data: payData } = await api.post('/payments/create-order', {
        orderId,
      }, { timeout: 20000 });
      if (payData.data?.demo) {
        setDemoCheckout(true);
        setPlacing(false);
        return;
      }
      const { razorpayOrderId, amount, currency, key } = payData.data;

      // Step 3 — open Razorpay modal
      const options = {
        key,
        amount,
        currency,
        order_id:    razorpayOrderId,
        name:        'TrustTrade',
        description: 'Secure Escrow Payment',
        theme:       { color: '#4f46e5' },
        handler: async (response) => {
          setPlacing(true);
          try {
            const { data: verifyData } = await api.post('/payments/verify', response);
            const updatedOrder = verifyData.data?.order;
            if (updatedOrder?._id) {
              dispatch(setCurrentOrder(updatedOrder));
              dispatch(updateOrderStatus({ orderId: updatedOrder._id, status: updatedOrder.escrowStatus }));
              emitOrderStatus({ order: updatedOrder });
            }
            toast.success('Payment successful! Funds held in escrow.');
            navigate(`/orders/${orderId}`, { state: { order: updatedOrder } });
          } catch (err) {
            toast.error(err.response?.data?.message || 'Payment verification failed.');
          } finally {
            setPlacing(false);
          }
        },
        modal: {
          ondismiss: () => {
            toast.error('Payment cancelled.');
            setPlacing(false);
            navigate(`/orders/${orderId}`);
          },
        },
      };

      if (!window.Razorpay) {
        toast.error('Razorpay not loaded. Check index.html script tag.');
        setPlacing(false);
        return;
      }

      new window.Razorpay(options).open();

    } catch (err) {
      toast.error(err.code === 'ECONNABORTED'
        ? 'The server took too long. Your checkout is still safe; check My Orders or try again.'
        : err.response?.data?.message || 'Could not prepare checkout. Please try again.');
      if (pendingOrderId && !operation.cancelled) navigate(`/orders/${pendingOrderId}`);
    } finally {
      if (checkoutOperation.current === operation) {
        checkoutOperation.current = null;
        setPlacing(false);
      }
    }
  };

  const completeDemoPayment = async () => {
    if (!checkoutOrderId) return;
    setPlacing(true);
    try {
      const { data } = await api.post(`/payments/demo-pay/${checkoutOrderId}`, {}, { timeout: 20000 });
      setDemoCheckout(false);
      toast.success('Demo payment complete. No money was charged.');
      navigate(`/orders/${checkoutOrderId}`, { state: { order: data.data.order } });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Demo checkout failed. Your order is still available in My Orders.');
    } finally {
      setPlacing(false);
    }
  };

  const cancelDemoPayment = async () => {
    if (!checkoutOrderId) return setDemoCheckout(false);
    try {
      await api.patch(`/orders/${checkoutOrderId}/cancel`, { reason: 'Buyer cancelled checkout.' }, { timeout: 10000 });
      setDemoCheckout(false);
      setCheckoutOrderId(null);
      toast.success('Checkout cancelled. The listing is available again.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not cancel checkout. Your order is still available in My Orders.');
    }
  };

  /* ── Chat with Seller ── */
  const handleChat = async () => {
    if (!isAuthenticated) return navigate('/login');
    if (product.seller?._id === user?._id)
      return toast.error("You can't chat with yourself");

    try {
      const { data } = await api.post('/chats/start', {
        recipientId: product.seller._id,
        productId:   product._id,
      });
      navigate(`/chat/${data.data.chatId}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start chat');
    }
  };

  if (loading) return <Loader text="Loading product..." />;
  if (loadError) return <div className="mx-auto max-w-xl rounded-2xl border border-red-100 bg-white p-8 text-center"><h1 className="text-lg font-semibold text-slate-900">We couldn’t load this product</h1><p className="mt-2 text-sm text-slate-600">{loadError}</p><button onClick={() => window.location.reload()} className="mt-5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">Try again</button></div>;
  if (!product) return (
    <div className="text-center py-16 text-gray-400">Product not found</div>
  );

  const imgs = product.images || [];

  return (
    <>
    <div className="max-w-5xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

        {/* ── Images ── */}
        <div>
          <div className="relative aspect-square bg-gray-100 rounded-2xl overflow-hidden mb-3">
            <img
              src={imgs[imgIdx]?.url || '/placeholder.svg'}
              className="w-full h-full object-cover"
              alt={product.title}
            />
            {imgs.length > 1 && (
              <>
                <button
                  onClick={() => setImgIdx(i => (i - 1 + imgs.length) % imgs.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-white rounded-full p-1.5 shadow"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setImgIdx(i => (i + 1) % imgs.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-white rounded-full p-1.5 shadow"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
          <div className="flex gap-2">
            {imgs.map((img, i) => (
              <button key={i} onClick={() => setImgIdx(i)}
                className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition ${
                  i === imgIdx ? 'border-indigo-500' : 'border-transparent'
                }`}>
                <img src={img.url} className="w-full h-full object-cover" alt="" />
              </button>
            ))}
          </div>
        </div>

        {/* ── Details ── */}
        <div className="space-y-4">

          {/* Title + meta */}
          <div>
            <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">
              {product.category}
            </span>
            <h1 className="text-2xl font-bold text-gray-900 mt-1">
              {product.title}
            </h1>
            <div className="flex items-center gap-3 mt-2 text-sm text-gray-500">
              <span className="capitalize bg-gray-100 px-2 py-0.5 rounded">
                {product.condition}
              </span>
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3" /> {product.views} views
              </span>
              {product.location?.city && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {product.location.city}
                </span>
              )}
            </div>
          </div>

          {/* Price */}
          <p className="text-4xl font-bold text-gray-900">
            ₹{product.price?.toLocaleString()}
          </p>

          {/* Escrow Banner */}
          <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3">
            <Shield className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-indigo-700">
                Protected by TrustTrade Escrow
              </p>
              <p className="text-xs text-indigo-500 mt-0.5">
                Your payment is held securely until you confirm delivery.
              </p>
            </div>
          </div>

          {/* Description + AI Summary */}
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-1">Description</p>
            <p className="text-sm text-gray-600 leading-relaxed">
              {product.description}
            </p>

            {/* AI Summary — Gemini se aata hai */}
            {product.aiDescription && (
              <div className="mt-3 p-3 bg-purple-50 border border-purple-100 rounded-xl">
                <p className="text-xs text-purple-600 font-semibold mb-1">
                   AI Enhanced Description
                </p>
                <p className="text-sm text-purple-700 leading-relaxed">
                  {product.aiDescription}
                </p>
              </div>
            )}
          </div>

          {/* Seller Info */}
          <div className="border border-gray-200 rounded-xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center font-bold text-indigo-600">
              {product.seller?.name?.[0]?.toUpperCase()}
            </div>
            <div className="flex-1">
              <p className="font-medium text-gray-800">{product.seller?.name}</p>
              <div className="flex items-center gap-1 text-xs text-yellow-500">
                <Star className="w-3 h-3 fill-yellow-400" />
                {product.seller?.rating?.average?.toFixed(1) || '0.0'}
                <span className="text-gray-400">
                  ({product.seller?.rating?.count || 0} reviews)
                </span>
              </div>
            </div>
          </div>

          {/* Platform fee info */}
          <div className="text-xs text-gray-400 text-center">
            Platform fee: 2% · Seller receives {Math.round(product.price * 0.98).toLocaleString()}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={handleBuyNow}
              disabled={placing || product.status !== 'active'}
              className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition disabled:opacity-50"
            >
              {placing ? 'Processing...' : '🔒 Buy Securely'}
            </button>

            {/* Chat button — apne product pe nahi dikhega */}
            {isAuthenticated && user?._id !== product.seller?._id && (
              <button
                onClick={handleChat}
                className="px-4 py-3 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 transition"
                title="Chat with Seller"
              >
                <MessageSquare className="w-5 h-5" />
              </button>
            )}
          </div>

          {product.status !== 'active' && (
            <p className="text-center text-sm text-red-500">
              This product is no longer available
            </p>
          )}
        </div>
      </div>
    </div>
    {checkoutOpen && <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="shipping-checkout-title"><form onSubmit={submitCheckout} className="my-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Delivery details</p><h2 id="shipping-checkout-title" className="mt-1 text-xl font-bold text-slate-900">Where should we send it?</h2><p className="mt-1 text-sm text-slate-500">The seller will see this address after you place the order.</p></div><button type="button" onClick={cancelCheckout} className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:bg-slate-100" aria-label="Close checkout">×</button></div><div className="mt-5 grid gap-4"><label className="text-sm font-medium text-slate-700">Street address<input required autoComplete="street-address" value={shippingAddress.street} onChange={event => setShippingAddress({ ...shippingAddress, street: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" placeholder="House, building, street" /></label><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium text-slate-700">City<input required autoComplete="address-level2" value={shippingAddress.city} onChange={event => setShippingAddress({ ...shippingAddress, city: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" /></label><label className="text-sm font-medium text-slate-700">State<input required autoComplete="address-level1" value={shippingAddress.state} onChange={event => setShippingAddress({ ...shippingAddress, state: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" /></label></div><label className="text-sm font-medium text-slate-700">PIN code<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" value={shippingAddress.pincode} onChange={event => setShippingAddress({ ...shippingAddress, pincode: event.target.value.replace(/\D/g, '').slice(0, 6) })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" placeholder="6 digits" /></label></div><div className="mt-5 flex items-center justify-between rounded-xl bg-slate-50 p-3"><span className="text-sm text-slate-600">Order total</span><strong className="text-lg text-slate-900">₹{product.price?.toLocaleString()}</strong></div><div className="mt-4 flex gap-3"><button type="button" onClick={cancelCheckout} className="flex-1 rounded-xl border border-slate-300 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50">Cancel checkout</button><button type="submit" disabled={placing} className="flex-1 rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60">{placing ? 'Preparing order…' : 'Continue to payment'}</button></div></form></div>}
    {demoCheckout && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="demo-payment-title"><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Demo checkout</p><h2 id="demo-payment-title" className="mt-2 text-xl font-bold text-slate-900">Simulate payment?</h2><p className="mt-2 text-sm leading-6 text-slate-600">This will mark the order as paid for testing. No money will be charged or transferred.</p><div className="mt-5 flex gap-3"><button type="button" disabled={placing} onClick={cancelDemoPayment} className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Not now</button><button type="button" disabled={placing} onClick={completeDemoPayment} className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{placing ? 'Completing…' : 'Confirm demo payment'}</button></div></div></div>}
    </>
  );
};

export default ProductPage;
