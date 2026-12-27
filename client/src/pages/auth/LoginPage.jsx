import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Shield, ShoppingBag, Store, Settings2 } from 'lucide-react';
import { loginUser } from '../../store/slices/auth.slice.js';
import { useState } from 'react';

const schema = z.object({
  email:    z.string().email('Invalid email'),
  password: z.string().min(6, 'Min 6 characters'),
});

const LoginPage = () => {
  const dispatch  = useDispatch();
  const navigate  = useNavigate();
  const location  = useLocation();
  const { loading } = useSelector(state => state.auth);
  const [demoError, setDemoError] = useState('');
  const githubEnabled = import.meta.env.VITE_GITHUB_OAUTH_ENABLED === 'true';
  const from = location.state?.from?.pathname || '/';

  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (data) => {
    const result = await dispatch(loginUser(data));
    if (loginUser.fulfilled.match(result)) navigate(from, { replace: true });
  };

  const demoAccounts = [
    { role: 'Buyer', email: 'buyer@trusttrade.demo', password: 'TrustTradeBuyer2026!', icon: ShoppingBag, path: '/' },
    { role: 'Seller', email: 'seller@trusttrade.demo', password: 'TrustTradeSeller2026!', icon: Store, path: '/seller' },
    { role: 'Admin', email: 'admin@trusttrade.demo', password: 'TrustTradeAdmin2026!', icon: Settings2, path: '/admin' },
  ];

  const signInAsDemo = async (account) => {
    setDemoError('');
    const result = await dispatch(loginUser({ email: account.email, password: account.password }));
    if (loginUser.fulfilled.match(result)) navigate(account.path, { replace: true });
    else setDemoError('Demo sign-in could not reach an account. Check that the Render API is live and DEMO_MODE=true.');
  };

  const handleGoogleLogin = () => window.location.href = `${import.meta.env.VITE_API_URL}/auth/google`;
  const handleGitHubLogin = () => window.location.href = `${import.meta.env.VITE_API_URL}/auth/github`;

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl grid lg:grid-cols-[1.05fr_.95fr] overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-200/70 border border-slate-200">
      <section className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-12 text-white">
        <div>
          <div className="flex items-center gap-2 text-xl font-bold"><Shield className="h-7 w-7" /> TrustTrade</div>
          <h1 className="mt-20 text-4xl font-bold leading-tight">Buy with confidence.<br />Sell with clarity.</h1>
          <p className="mt-5 max-w-sm text-indigo-100">Follow every order from checkout through delivery, with clear status updates and help when you need it.</p>
        </div>
        <div className="rounded-2xl border border-white/20 bg-white/10 p-5 text-sm text-indigo-50">Explore the marketplace with a ready made demo account. No email verification is needed for demo access.</div>
      </section>
      <div className="w-full max-w-md mx-auto p-6 sm:p-10">
        <div className="flex items-center gap-2 justify-center mb-8">
          <Shield className="w-7 h-7 text-indigo-600" />
          <span className="text-2xl font-bold text-gray-900">TrustTrade</span>
        </div>

        <h1 className="text-xl font-semibold text-gray-800 mb-1">Welcome back</h1>
        <p className="text-sm text-gray-500 mb-6">Sign in to your account</p>

        <div className="mb-6 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-sm font-semibold text-indigo-950">Try a demo role</p><p className="mt-1 text-xs text-indigo-700">Demo accounts are public and shared.</p></div>
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700">3 accounts</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {demoAccounts.map(account => {
              const Icon = account.icon;
              return <button key={account.role} type="button" disabled={loading} onClick={() => signInAsDemo(account)} className="flex flex-col items-center gap-1.5 rounded-xl border border-indigo-100 bg-white px-2 py-3 text-xs font-semibold text-slate-700 transition hover:border-indigo-400 hover:text-indigo-700 disabled:opacity-50"><Icon className="h-4 w-4" />{account.role}</button>;
            })}
          </div>
          {demoError && <p role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs leading-5 text-amber-900">{demoError}</p>}
          <details className="mt-3 text-xs text-indigo-800">
            <summary className="cursor-pointer font-medium">View demo credentials</summary>
            <div className="mt-2 space-y-1.5">{demoAccounts.map(account => <p key={account.email}><b>{account.role}:</b> {account.email}<br /><span className="text-indigo-600">{account.password}</span></p>)}</div>
          </details>
        </div>

        <>
          <div className="flex gap-3 mb-6">
            <button type="button" onClick={handleGoogleLogin} className="flex-1 flex items-center justify-center gap-2 border border-gray-200 rounded-lg py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"><img src="https://www.google.com/favicon.ico" className="w-4 h-4" alt="" />Google</button>
            {githubEnabled && <button type="button" onClick={handleGitHubLogin} className="flex-1 flex items-center justify-center gap-2 border border-gray-200 rounded-lg py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"><span className="text-base font-bold leading-none">GH</span>GitHub</button>}
          </div>
          <div className="relative mb-6"><div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200" /></div><div className="relative flex justify-center"><span className="bg-white px-3 text-xs text-gray-400">or continue with email</span></div></div>
        </>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input {...register('email')} type="email" placeholder="you@example.com"
              className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input {...register('password')} type="password" placeholder="••••••••"
              className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password.message}</p>}
          </div>
          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-xs text-indigo-600 hover:underline">Forgot password?</Link>
          </div>
          <button type="submit" disabled={loading}
            className="w-full bg-indigo-600 text-white py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-6">
          Don't have an account?{' '}
          <Link to="/register" className="text-indigo-600 font-medium hover:underline">Sign up</Link>
        </p>
      </div></div>
    </div>
  );
};
export default LoginPage;
