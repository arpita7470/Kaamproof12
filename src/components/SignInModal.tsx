import React, { useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { AuthSignInOptions } from '../context/AuthContext';
import type { AccountSignupType, AuthModalMode, ProCategory } from '../types';
import { isValidEmailFormat } from '../utils/validation';

interface SignInModalProps {
  initialMode?: AuthModalMode;
  initialAccountType?: AccountSignupType;
  onSignIn: (
    email: string,
    password: string,
    options?: AuthSignInOptions,
  ) => Promise<boolean>;
  onSignUp: (
    email: string,
    password: string,
    options?: AuthSignInOptions,
  ) => Promise<boolean>;
  onResetPassword: (email: string) => Promise<{ ok: boolean; message: string }>;
  onClose: () => void;
  error: string | null;
  onClearError?: () => void;
  signingIn: boolean;
  hasFirebaseUser?: boolean;
  onRetrySync?: () => Promise<boolean>;
  onLogout?: () => Promise<void>;
}

export function SignInModal({
  initialMode = 'signin',
  initialAccountType = 'customer',
  onSignIn,
  onSignUp,
  onResetPassword,
  onClose,
  error,
  onClearError,
  signingIn,
  hasFirebaseUser = false,
  onRetrySync,
  onLogout,
}: SignInModalProps) {
  const [mode, setMode] = useState<AuthModalMode | 'reset'>(initialMode);
  const [accountType, setAccountType] = useState<AccountSignupType>(initialAccountType);

  // Email & Password credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration details when creating an account (Sign Up) — optional with smart defaults
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('Sushant Lok, Gurugram');
  const [category, setCategory] = useState<ProCategory>('Cooling');
  const [specialty, setSpecialty] = useState('AC & Split Panel Service');
  const [hourlyRateInr, setHourlyRateInr] = useState('550');
  const [upiId, setUpiId] = useState('');

  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  const switchMode = (next: AuthModalMode | 'reset') => {
    setMode(next);
    setLocalError(null);
    setInfoMessage(null);
    onClearError?.();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    onClearError?.();

    const cleanEmail = email.trim();

    if (mode === 'reset') {
      if (!isValidEmailFormat(cleanEmail)) {
        setLocalError('Please enter a valid Gmail/email address first.');
        return;
      }
      setResetBusy(true);
      const res = await onResetPassword(cleanEmail);
      setResetBusy(false);
      if (res.ok) {
        setInfoMessage(res.message);
      } else {
        setLocalError(res.message);
      }
      return;
    }

    if (hasFirebaseUser && onRetrySync) {
      const ok = await onRetrySync();
      if (ok) onClose();
      return;
    }

    if (!isValidEmailFormat(cleanEmail)) {
      setLocalError('Please enter a valid email address (for example, name@gmail.com).');
      return;
    }

    if (password.length < (mode === 'signup' ? 6 : 1)) {
      setLocalError(
        mode === 'signup'
          ? 'Password must be at least 6 characters long.'
          : 'Please enter your password.',
      );
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setLocalError('Passwords do not match. Please re-enter the same password.');
      return;
    }

    const options: AuthSignInOptions = {
      mode,
      accountType,
      displayName: displayName.trim() || undefined,
      phone: phone.trim() || undefined,
      area: area.trim() || 'Gurugram',
      category,
      specialty: specialty.trim() || 'Field Specialist',
      hourlyRateInr: Number(hourlyRateInr) || 500,
      upiId: upiId.trim() || undefined,
    };

    const ok =
      mode === 'signup'
        ? await onSignUp(cleanEmail, password, options)
        : await onSignIn(cleanEmail, password, options);

    if (ok) {
      onClose();
    }
  };

  const displayError = localError || error;
  const isBusy = signingIn || resetBusy;

  return (
    <div className="fixed inset-0 z-50 bg-[#14261e]/60 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#fdfbf7] border border-[#e5e0d5] max-w-xl w-full shadow-xl my-auto">
        {/* Top Modal Header */}
        <div className="px-6 py-4 border-b border-[#e5e0d5] flex items-center justify-between">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#115e4d] font-semibold">
            <Lock className="w-3.5 h-3.5" />
            <span>
              KaamProof{' '}
              {mode === 'signin'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Reset Password'}{' '}
              {mode !== 'reset' &&
                `· ${accountType === 'customer' ? 'Customer' : 'Field Worker'}`}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication dialog"
            className="p-1.5 text-[#5c665f] hover:text-[#14261e] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="p-6 space-y-5">
          {/* Sign In vs Sign Up Switcher */}
          <div className="grid grid-cols-2 border border-[#ddd7ca] bg-[#f7f4ee] p-1">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`py-2 font-mono text-[11px] uppercase tracking-wider font-semibold transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-[#14261e] text-white'
                  : 'text-[#5c665f] hover:text-[#14261e]'
              }`}
            >
              Sign In (Existing)
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 font-mono text-[11px] uppercase tracking-wider font-semibold transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#eb6a48] text-white'
                  : 'text-[#5c665f] hover:text-[#14261e]'
              }`}
            >
              Sign Up (New Account)
            </button>
          </div>

          {/* Distinct Role Selection: Customer vs Worker */}
          {mode !== 'reset' && (
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                Choose your portal role
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAccountType('customer')}
                  className={`p-3.5 text-left border transition-colors cursor-pointer ${
                    accountType === 'customer'
                      ? 'border-[#14261e] bg-white shadow-sm'
                      : 'border-[#e5e0d5] bg-[#f7f4ee]/60 hover:border-[#14261e]/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-sm text-[#14261e]">
                      <Users className="w-4 h-4 text-[#eb6a48]" />
                      Customer
                    </span>
                    <span
                      className={`w-3 h-3 rounded-full border ${
                        accountType === 'customer'
                          ? 'bg-[#eb6a48] border-[#eb6a48]'
                          : 'border-[#8b877d]'
                      }`}
                    />
                  </div>
                  <p className="text-[11px] text-[#5c665f] mt-1 leading-relaxed">
                    Book verified pros, verify Before/After photos, manage escrow &amp; rate workers.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setAccountType('worker')}
                  className={`p-3.5 text-left border transition-colors cursor-pointer ${
                    accountType === 'worker'
                      ? 'border-[#115e4d] bg-[#edf7f4]/50 shadow-sm'
                      : 'border-[#e5e0d5] bg-[#f7f4ee]/60 hover:border-[#115e4d]/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-sm text-[#14261e]">
                      <Briefcase className="w-4 h-4 text-[#115e4d]" />
                      Worker / Pro
                    </span>
                    <span
                      className={`w-3 h-3 rounded-full border ${
                        accountType === 'worker'
                          ? 'bg-[#115e4d] border-[#115e4d]'
                          : 'border-[#8b877d]'
                      }`}
                    />
                  </div>
                  <p className="text-[11px] text-[#5c665f] mt-1 leading-relaxed">
                    Accept jobs, log live GPS check-ins, upload Before/After proof &amp; receive UPI pay.
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Gmail / Email & Password Credentials */}
          <div className="bg-white border border-[#e5e0d5] p-4 space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#14261e] font-semibold">
              {mode === 'reset'
                ? 'Password Recovery'
                : mode === 'signin'
                  ? 'Sign In with Gmail & Password'
                  : 'Create Account with Gmail & Password'}
            </div>

            <div>
              <label
                htmlFor="auth-email"
                className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1"
              >
                Gmail / Email Address
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-[#8b877d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full pl-9 pr-3 py-2.5 text-xs bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e] focus:outline-none focus:border-[#115e4d]"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div
                className={`grid gap-3 ${
                  mode === 'signup' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="auth-password"
                      className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f]"
                    >
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="font-mono text-[10px] uppercase tracking-wider text-[#115e4d] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound className="w-3.5 h-3.5 text-[#8b877d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'signup' ? 'Min. 6 characters' : 'Enter your password'
                      }
                      className="w-full pl-9 pr-9 py-2.5 text-xs bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e] focus:outline-none focus:border-[#115e4d]"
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

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2.5 text-xs bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e] focus:outline-none focus:border-[#115e4d]"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Role-Specific Sign Up Fields */}
          {mode === 'signup' && accountType === 'customer' && (
            <div className="bg-white border border-[#e5e0d5] p-4 space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#eb6a48] font-semibold">
                Customer Details (Optional)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Full Name
                  </label>
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Ananya Rao"
                    className="w-full px-3 py-2 text-xs bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Mobile Number
                  </label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full px-3 py-2 text-xs font-mono bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Home / Service Locality
                </label>
                <input
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. Sushant Lok Phase I, Gurugram"
                  className="w-full px-3 py-2 text-xs bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                />
              </div>
            </div>
          )}

          {mode === 'signup' && accountType === 'worker' && (
            <div className="bg-white border border-[#e5e0d5] p-4 space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#115e4d] font-semibold">
                Worker Onboarding Details (Optional — can update later in For Pros)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Full Name
                  </label>
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Suresh Kumar"
                    className="w-full px-3 py-2 text-xs bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Trade Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProCategory)}
                    className="w-full px-3 py-2 text-xs bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                  >
                    <option value="Cooling">Cooling</option>
                    <option value="Home care">Home care</option>
                    <option value="Repairs">Repairs</option>
                    <option value="Moving">Moving</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Specialty
                  </label>
                  <input
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="AC / Plumbing"
                    className="w-full px-3 py-2 text-xs bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Service Area
                  </label>
                  <input
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Sector 56"
                    className="w-full px-3 py-2 text-xs bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Rate (₹/hr)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={100000}
                    value={hourlyRateInr}
                    onChange={(e) => setHourlyRateInr(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Mobile Phone
                  </label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full px-3 py-2 text-xs font-mono bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Payout UPI ID
                  </label>
                  <input
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="name@okaxis"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
              </div>
            </div>
          )}

          {mode === 'signin' && (
            <div className="border border-[#e5e0d5] bg-[#f7f4ee] p-3.5 text-xs text-[#49554d] flex items-start gap-2.5">
              {accountType === 'customer' ? (
                <UserCheck className="w-4 h-4 text-[#eb6a48] shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#115e4d] shrink-0 mt-0.5" />
              )}
              <span>
                {accountType === 'customer'
                  ? 'Customer Sign-In opens your booking history, escrow protection tracker, and review dashboard.'
                  : 'Worker Sign-In opens your field job desk, live GPS check-in, Before/After proof upload, and UPI ledger.'}
              </span>
            </div>
          )}

          {infoMessage && (
            <div className="bg-[#edf7f4] border border-[#b7dfd4] text-[#115e4d] text-xs p-3.5 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{infoMessage}</span>
            </div>
          )}

          {displayError && (
            <div className="bg-red-50 border border-red-200 text-red-900 text-xs p-3.5 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{displayError}</span>
              </div>
              {hasFirebaseUser && (
                <div className="pl-6 flex flex-wrap items-center gap-4">
                  {onRetrySync && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onRetrySync().then((ok) => ok && onClose())}
                      className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#115e4d] underline cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Retry Profile Sync
                    </button>
                  )}
                  {onLogout && (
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
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className={`w-full py-3.5 px-4 text-white font-mono text-xs uppercase tracking-wider font-semibold transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 ${
              accountType === 'worker' && mode !== 'reset'
                ? 'bg-[#115e4d] hover:bg-[#0d4a3c]'
                : 'bg-[#14261e] hover:bg-[#1f3b2e]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 text-[#eb6a48]" />
            <span>
              {isBusy
                ? mode === 'reset'
                  ? 'Sending Reset Link...'
                  : mode === 'signup'
                    ? 'Creating Your Account...'
                    : 'Signing You In...'
                : mode === 'reset'
                  ? 'Send Password Reset Link'
                  : hasFirebaseUser
                    ? `Complete ${accountType === 'customer' ? 'Customer' : 'Worker'} Setup`
                    : mode === 'signin'
                      ? `Sign In as ${accountType === 'customer' ? 'Customer' : 'Worker'}`
                      : `Create ${accountType === 'customer' ? 'Customer' : 'Worker'} Account`}
            </span>
          </button>

          {mode === 'reset' ? (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="w-full text-center font-mono text-[11px] uppercase tracking-wider text-[#5c665f] hover:text-[#14261e] underline cursor-pointer"
            >
              Back to Sign In
            </button>
          ) : (
            <p className="text-[11px] text-[#5c665f] text-center">
              Admin accounts unlock the Operations Command Center after verifying their email address.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
