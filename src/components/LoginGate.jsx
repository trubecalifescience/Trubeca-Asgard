import { useState } from 'react';
import { signInWithEmailAndPassword, signInWithPopup, sendPasswordResetEmail } from 'firebase/auth';
import { ShieldCheck, Lock, Mail, KeyRound, CheckCircle2, Sparkles } from 'lucide-react';
import { auth, googleProvider } from '../firebase';

export default function LoginGate({ deniedReason }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const handleGoogle = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(err?.message || 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(err?.message || 'Invalid email or password.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!email.trim()) {
      setError('Enter your invited email address first to receive a password reset link.');
      return;
    }
    setError('');
    setInfo('');
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo('Password reset email sent! Check your inbox and spam folder.');
    } catch (err) {
      setError(err?.message || 'Could not send reset email.');
    }
  };

  return (
    <div className="min-h-screen bg-[#060913] relative overflow-hidden flex items-center justify-center p-4">
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[420px] rounded-full bg-emerald-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 right-1/4 w-[500px] h-[350px] rounded-full bg-sky-500/10 blur-[120px]" />

      <div className="relative w-full max-w-md glass-card rounded-3xl p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-sky-500/20 border border-white/10 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">Trubeca & Asgard</h1>
              <p className="text-xs text-slate-400">Enterprise Operations & PO Suite</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-2.5 py-1 rounded-full">
            <Sparkles className="w-3 h-3" /> V5
          </span>
        </div>

        {(deniedReason || error) && (
          <div className="mb-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-300 flex items-start gap-2.5">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{deniedReason || error}</span>
          </div>
        )}

        {info && (
          <div className="mb-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-xs text-emerald-300 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{info}</span>
          </div>
        )}

        <button
          onClick={handleGoogle}
          disabled={busy}
          className="w-full rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-semibold py-3 text-sm transition flex items-center justify-center gap-2.5 shadow-lg shadow-white/5 disabled:opacity-60"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
            <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/>
            <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"/>
            <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
          </svg>
          Continue with Google
        </button>

        <div className="flex items-center gap-3 my-5">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] uppercase tracking-wider text-slate-500">or email & password</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-3">
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Invited email address"
              className="w-full rounded-2xl bg-slate-950/80 border border-white/10 focus:border-emerald-500 outline-none pl-10 pr-3.5 py-3 text-sm transition"
            />
          </div>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-2xl bg-slate-950/80 border border-white/10 focus:border-emerald-500 outline-none pl-10 pr-3.5 py-3 text-sm transition"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold py-3 text-sm transition shadow-lg shadow-emerald-950/60 disabled:opacity-60"
          >
            Sign In to Workspace
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-slate-400">
          <button onClick={handleReset} className="hover:text-emerald-400 transition">
            Forgot / set password?
          </button>
          <span className="text-slate-500">Invite-only access</span>
        </div>
      </div>
    </div>
  );
}
