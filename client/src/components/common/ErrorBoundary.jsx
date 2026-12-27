import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('[UI render failed]', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4"><section className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">TrustTrade</p><h1 className="mt-3 text-xl font-bold text-slate-900">This screen ran into a problem</h1><p className="mt-2 text-sm leading-6 text-slate-600">Your account and saved orders are still here. Reload the page or return to the marketplace.</p><div className="mt-5 flex justify-center gap-3"><button onClick={() => window.location.reload()} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">Reload page</button><a href="/" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Go home</a></div></section></main>;
  }
}
