import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { auth, isFirebaseConfigured } from '../firebase';

function generateStrongPassword(length = 14) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const nums = '23456789';
  const syms = '!@#$%&*?';
  const all = upper + lower + nums + syms;
  const pick = (str) => str[Math.floor(Math.random() * str.length)];
  const chars = [pick(upper), pick(lower), pick(nums), pick(syms)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export default function LoginScreen({ onLocalFallbackLogin }) {
  const [mode, setMode] = useState('signin'); // signin | signup | reset
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [generatedPass, setGeneratedPass] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleGenerate = () => {
    const next = generateStrongPassword(14);
    setGeneratedPass(next);
    setPassword(next);
    setShowPass(true);
    setCopied(false);
  };

  const handleCopy = async () => {
    const text = generatedPass || password;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard fallback ignored
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      setError(
        'Firebase environment variables are not configured yet. Add the 6 VITE_FIREBASE_* keys in Vercel and redeploy.'
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setInfo('Password reset link sent to your email. Check your inbox (and spam folder).');
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        if (!password) {
          setError('Please enter your password.');
          setLoading(false);
          return;
        }
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError('Invalid email or password. Try again or create an account.');
      } else if (code === 'auth/email-already-in-use') {
        setError('An account with this email already exists. Switch to Sign In.');
      } else if (code === 'auth/weak-password') {
        setError('Password is too weak. Use at least 6 characters or click Generate.');
      } else if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else {
        setError(err.message || 'Authentication failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-brand-900 to-slate-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white shadow-2xl overflow-hidden">
        {/* Dual Logo Header */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-5 text-center">
          <div className="flex items-center justify-center gap-4 mb-3">
            <img src="/logo-trubeca.png" alt="Trubeca™" className="h-9 w-auto object-contain" />
            <div className="h-7 w-px bg-slate-300" />
            <img src="/logo-asgard.png" alt="Asgard" className="h-10 w-auto object-contain" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Trubeca™ & Asgard PO Portal</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Secure cloud-synced purchase order portal • Each login has private data
          </p>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-slate-200 bg-white text-sm font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError('');
              setInfo('');
            }}
            className={`py-3 transition-colors ${
              mode === 'signin'
                ? 'border-b-2 border-brand-600 text-brand-700 bg-brand-50/40'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
              setInfo('');
            }}
            className={`py-3 transition-colors ${
              mode === 'signup'
                ? 'border-b-2 border-brand-600 text-brand-700 bg-brand-50/40'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-700">
              {info}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                autoComplete="email"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                      setInfo('');
                    }}
                    className="text-xs font-medium text-brand-600 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Create or generate a password' : 'Enter your password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-10 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  title={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {/* Built-in Password Generator */}
          {mode === 'signup' && (
            <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-900">
                  <KeyRound className="h-3.5 w-3.5 text-brand-600" />
                  Password Generator
                </span>
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  <RefreshCw className="h-3 w-3" />
                  Generate Strong Password
                </button>
              </div>
              {generatedPass && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-brand-200 bg-white px-2.5 py-1.5">
                  <code className="text-xs font-bold text-slate-900 truncate">{generatedPass}</code>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
              <p className="text-[11px] text-slate-600">
                Save your generated password—every new account gets its own isolated cloud data.
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-gradient-to-r from-brand-600 to-tealbrand-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-brand-700 hover:to-tealbrand-700 disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : mode === 'reset'
              ? 'Send Reset Link'
              : mode === 'signup'
              ? 'Create Account & Enter Portal'
              : 'Sign In'}
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
                setInfo('');
              }}
              className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              ← Back to Sign In
            </button>
          )}

          {!isFirebaseConfigured && (
            <button
              type="button"
              onClick={onLocalFallbackLogin}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Continue in Offline Local Mode
            </button>
          )}
        </form>

        <div className="flex items-center justify-center gap-1.5 border-t border-slate-200 bg-slate-50 px-6 py-3 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-tealbrand-600" />
          Protected by Firebase Authentication & Cloud Firestore
        </div>
      </div>
      <p className="mt-4 text-xs text-slate-400">© 2026 Trubeca™ & Asgard. All rights reserved.</p>
    </div>
  );
}
