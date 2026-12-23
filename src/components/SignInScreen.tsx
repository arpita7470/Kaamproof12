import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { isValidEmailFormat } from '../utils/validation';

interface SignInScreenProps {
  onSignIn: (email: string, password: string) => Promise<boolean>;
  onResetPassword?: (email: string) => Promise<{ ok: boolean; message: string }>;
  error: string | null;
  loading?: boolean;
  embedded?: boolean;
  hasFirebaseUser?: boolean;
  onRetrySync?: () => Promise<boolean>;
  onLogout?: () => Promise<void>;
}

export function SignInScreen({
  onSignIn,
  onResetPassword,
  error,
  loading,
  embedded = false,
  hasFirebaseUser = false,
  onRetrySync,
  onLogout,
}: SignInScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetMessage(null);
    if (!isValidEmailFormat(email)) {
      setLocalError('Please enter a valid admin or supervisor email address.');
      return;
    }
    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }
    await onSignIn(email.trim(), password);
  };

  const handleReset = async () => {
    if (!onResetPassword) return;
    setLocalError(null);
    setResetMessage(null);
    if (!isValidEmailFormat(email)) {
      setLocalError('Enter your email address above first for password reset help.');
      return;
    }
    setResetLoading(true);
    const res = await onResetPassword(email.trim());
    setResetLoading(false);
    if (res.ok) setResetMessage(res.message);
    else setLocalError(res.message);
  };

  const shownError = localError || error;

  return (
    <div
      className={`${
        embedded ? 'py-12 px-6' : 'min-h-screen bg-[#f7f4ee] flex flex-col justify-between p-6 lg:p-12'
      }`}
    >
      <main className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#115e4d] font-semibold">
            Operations Command · Admin Portal
          </p>
          <h1
            className="font-serif-display text-4xl lg:text-5xl font-bold tracking-tight text-[#14261e] leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            Full operational control, GPS audit, and escrow payout release.
          </h1>
          <p className="text-base text-[#49554d] max-w-xl leading-relaxed">
            Sign in with your administrator or supervisor email and password to assign field work
            orders, inspect Before &amp; After proof photos, monitor live GPS geofences, manage
            user roles, and export audit reports.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-4 space-y-2">
              <MapPin className="w-5 h-5 text-[#115e4d]" />
              <h2 className="text-sm font-semibold text-[#14261e]">Live GPS Geofencing</h2>
              <p className="text-xs text-[#5c665f] leading-relaxed">
                Captures real browser coordinates and Haversine distance to site on every check-in.
              </p>
            </div>
            <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-4 space-y-2">
              <Camera className="w-5 h-5 text-[#eb6a48]" />
              <h2 className="text-sm font-semibold text-[#14261e]">Before &amp; After Gate</h2>
              <p className="text-xs text-[#5c665f] leading-relaxed">
                Inspect timestamped Before and After work photos before approving escrow release.
              </p>
            </div>
            <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-4 space-y-2">
              <ShieldCheck className="w-5 h-5 text-[#115e4d]" />
              <h2 className="text-sm font-semibold text-[#14261e]">Role &amp; PII Isolation</h2>
              <p className="text-xs text-[#5c665f] leading-relaxed">
                Admin, Supervisor, and Worker permissions enforced directly on the server.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-8 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[#115e4d] font-mono text-[11px] uppercase tracking-wider font-semibold">
                <Lock className="w-4 h-4" />
                <span>Authenticated Access</span>
              </div>
              <h2 className="font-serif-display text-2xl font-bold text-[#14261e]">
                {hasFirebaseUser ? 'Complete Profile Sync' : 'Sign in to Operations'}
              </h2>
              <p className="text-sm text-[#5c665f]">
                {hasFirebaseUser
                  ? 'Your account is signed in, and your KaamProof profile is syncing with the database.'
                  : 'Enter your verified admin or supervisor Gmail and password to unlock the Admin Control Center.'}
              </p>
            </div>

            {resetMessage && (
              <div className="bg-[#edf7f4] border border-[#b7dfd4] text-[#115e4d] text-xs p-3.5">
                {resetMessage}
              </div>
            )}

            {shownError && (
              <div className="bg-red-50 border border-red-200 text-red-900 text-xs p-3.5 space-y-2">
                <div>{shownError}</div>
                {hasFirebaseUser && onLogout && (
                  <button
                    type="button"
                    onClick={() => void onLogout()}
                    className="font-mono text-[11px] uppercase tracking-wider font-semibold text-red-700 underline cursor-pointer"
                  >
                    Switch Account
                  </button>
                )}
              </div>
            )}

            {hasFirebaseUser && onRetrySync ? (
              <button
                type="button"
                disabled={loading}
                onClick={() => void onRetrySync()}
                className="w-full py-3 px-4 bg-[#115e4d] hover:bg-[#0d4a3c] disabled:opacity-60 text-white font-mono text-xs uppercase tracking-wider font-semibold transition-colors flex items-center justify-center gap-3 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{loading ? 'Syncing Profile...' : 'Retry Profile Sync'}</span>
              </button>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Gmail / Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-[#8b877d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@gmail.com"
                      className="w-full pl-9 pr-3 py-2.5 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                      Password
                    </label>
                    {onResetPassword && (
                      <button
                        type="button"
                        disabled={resetLoading}
                        onClick={() => void handleReset()}
                        className="font-mono text-[10px] uppercase tracking-wider text-[#115e4d] hover:underline cursor-pointer"
                      >
                        {resetLoading ? 'Sending...' : 'Forgot password?'}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound className="w-3.5 h-3.5 text-[#8b877d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-9 pr-9 py-2.5 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="p-1 text-[#8b877d] hover:text-[#14261e] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 bg-[#14261e] hover:bg-[#1f3b2e] disabled:opacity-60 text-white font-mono text-xs uppercase tracking-wider font-semibold transition-colors flex items-center justify-center gap-3 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#eb6a48]" />
                  <span>{loading ? 'Signing In...' : 'Sign In with Email'}</span>
                </button>
              </form>
            )}

            <div className="pt-4 border-t border-[#e5e0d5] space-y-1.5 text-xs text-[#5c665f]">
              <p>
                Admin access is pre-provisioned from the backend — public Sign Up is disabled for
                this portal.
              </p>
              <p>
                Location tracking activates only with explicit worker consent during active check-ins.
              </p>
              <p>
                Sensitive employee contact and UPI payout details are isolated per-user and admin-only.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
