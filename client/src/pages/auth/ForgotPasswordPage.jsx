import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../store/api/axios.js';

const fieldClass = 'mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [developmentOtp, setDevelopmentOtp] = useState('');
  const [step, setStep] = useState('request');
  const [loading, setLoading] = useState(false);

  const requestCode = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setDevelopmentOtp(data.data?.developmentOtp || '');
      toast.success(data.message || 'Reset code sent.');
      setStep('reset');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not send reset code. Check your email and try again.');
    } finally { setLoading(false); }
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/reset-password', { email, otp, newPassword });
      toast.success(data.message || 'Password updated. Sign in with your new password.');
      window.location.assign('/login');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not reset password. Check the code and try again.');
    } finally { setLoading(false); }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12">
      <section className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/60 sm:p-9">
        <Link to="/login" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft className="h-4 w-4" /> Back to sign in</Link>
        <div className="mt-8 flex items-center gap-2 text-xl font-bold text-slate-900"><Shield className="h-6 w-6 text-indigo-600" /> TrustTrade</div>
        <h1 className="mt-6 text-2xl font-bold text-slate-900">{step === 'request' ? 'Reset your password' : 'Enter your reset code'}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">{step === 'request' ? 'We’ll email you a one time code to confirm it’s your account.' : `Enter the code sent to ${email} and choose a new password.`}</p>
        {step === 'request' ? (
          <form onSubmit={requestCode} className="mt-6 space-y-4">
            <label className="block text-sm font-medium text-slate-700">Email address<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className={fieldClass} placeholder="you@example.com" /></label>
            <button disabled={loading} className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{loading ? 'Sending code…' : 'Send reset code'}</button>
          </form>
        ) : (
          <>
            <form onSubmit={resetPassword} className="mt-6 space-y-4">
              <label className="block text-sm font-medium text-slate-700">One time code<input required inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={event => setOtp(event.target.value)} className={fieldClass} /></label>
              <label className="block text-sm font-medium text-slate-700">New password<input required minLength={8} type="password" autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} className={fieldClass} /></label>
              <button disabled={loading} className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{loading ? 'Updating password…' : 'Update password'}</button>
            </form>
            {developmentOtp && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Demo reset code: <strong className="font-mono">{developmentOtp}</strong></p>}
            <button type="button" onClick={() => setStep('request')} className="mt-3 w-full text-sm font-medium text-indigo-700">Send a new code</button>
          </>
        )}
      </section>
    </main>
  );
};

export default ForgotPasswordPage;
