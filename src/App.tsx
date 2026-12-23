import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Database,
  LayoutDashboard,
  LogOut,
  MapPin,
  Shield,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { ChatWidget } from './components/ChatWidget';
import { useAuth } from './context/AuthContext';
import { FindAProView } from './components/FindAProView';
import { PhotoProofHubView } from './components/PhotoProofHubView';
import { PaymentsHubView } from './components/PaymentsHubView';
import { FeedbackSectionView } from './components/FeedbackSectionView';
import { WorkerPortalView } from './components/WorkerPortalView';
import { WorkerProfileModal } from './components/WorkerProfileModal';
import { SignInModal } from './components/SignInModal';
import { SignInScreen } from './components/SignInScreen';
import { ProductivityCharts } from './components/ProductivityCharts';
import { GpsTrackingMap } from './components/GpsTrackingMap';
import { TasksBoardView } from './components/TasksBoardView';
import { PayoutsAndReportsView } from './components/PayoutsAndReportsView';
import { NotificationsView } from './components/NotificationsView';
import { AdminPortalView } from './components/AdminPortalView';
import { PhotoProofModal } from './components/PhotoProofModal';
import { seedSampleOperationsData } from './services/kaamproofService';
import type { AccountSignupType, AuthModalMode, FieldTask, WorkerShowcaseProfile } from './types';
import { formatInr } from './utils/validation';

type PortalTab =
  | 'find_pro'
  | 'photo_proof'
  | 'payments'
  | 'feedback'
  | 'worker_portal'
  | 'operations';
type OpsSection = 'overview' | 'tasks' | 'gps' | 'payouts' | 'notifications' | 'admin';

export default function App() {
  const {
    user,
    profile,
    showcasePros,
    reviews,
    authReady,
    signingIn,
    effectiveRole,
    isRealAdmin,
    previewAsWorker,
    setPreviewAsWorker,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    retryProfileSync,
    switchCustomerWorkerRole,
    clearAuthError,
    logout,
    tasks,
    users,
    workerLocations,
    gpsLogs,
    payouts,
    notifications,
    automationRules,
    dataLoading,
    authError,
  } = useAuth();

  const [activePortal, setActivePortal] = useState<PortalTab>('find_pro');
  const [opsSection, setOpsSection] = useState<OpsSection>('overview');
  const [selectedTask, setSelectedTask] = useState<FieldTask | null>(null);
  const [selectedPro, setSelectedPro] = useState<WorkerShowcaseProfile | null>(null);
  const [openProBookingTab, setOpenProBookingTab] = useState(false);
  const [showSignInModal, setShowSignInModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signin');
  const [authModalAccountType, setAuthModalAccountType] =
    useState<AccountSignupType>('customer');
  const [seeding, setSeeding] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const lastRoutedSessionRef = React.useRef<string | null>(null);

  const openAuthModal = (
    mode: AuthModalMode = 'signin',
    accountType: AccountSignupType = 'customer',
  ) => {
    setAuthModalMode(mode);
    setAuthModalAccountType(accountType);
    setShowSignInModal(true);
  };

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Close sign-in dialog automatically once authenticated and route to the user's dedicated platform
  useEffect(() => {
    if (!user || !profile) {
      lastRoutedSessionRef.current = null;
      return;
    }
    if (!authError && showSignInModal) {
      setShowSignInModal(false);
    }
    const routeKey = `${user.uid}:${effectiveRole}`;
    if (lastRoutedSessionRef.current !== routeKey) {
      lastRoutedSessionRef.current = routeKey;
      if (effectiveRole === 'admin' || effectiveRole === 'supervisor') {
        setActivePortal('operations');
        setOpsSection('overview');
      } else if (effectiveRole === 'worker') {
        setActivePortal('worker_portal');
      } else {
        setActivePortal('find_pro');
      }
    }
  }, [user, profile, effectiveRole, authError, showSignInModal]);

  // Keep selected proof modal task synchronized with live server updates
  const liveSelectedTask = useMemo(() => {
    if (!selectedTask) return null;
    return tasks.find((t) => t.id === selectedTask.id) || selectedTask;
  }, [selectedTask, tasks]);

  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const metrics = useMemo(() => {
    const pendingAudit = tasks.filter((t) => t.status === 'pending_verification').length;
    const paidTasks = tasks.filter((t) => t.status === 'approved_paid').length;
    const totalPaidInr = payouts.reduce((sum, p) => sum + p.amountInr, 0);
    const escrowInr = tasks
      .filter((t) => t.status !== 'approved_paid')
      .reduce((sum, t) => sum + t.payoutInr, 0);
    const geoVerifiedCount = gpsLogs.filter((g) => g.withinGeofence).length;
    const geoCompliancePct =
      gpsLogs.length > 0 ? Math.round((geoVerifiedCount / gpsLogs.length) * 100) : 100;
    return {
      totalTasks: tasks.length,
      pendingAudit,
      paidTasks,
      totalPaidInr,
      escrowInr,
      geoCompliancePct,
    };
  }, [tasks, payouts, gpsLogs]);

  const handleSeedDemoData = async () => {
    if (!user || !profile) return;
    setSeeding(true);
    try {
      await seedSampleOperationsData(user.uid, profile.displayName);
    } finally {
      setSeeding(false);
    }
  };

  const pendingAuditTasks = tasks.filter((t) => t.status === 'pending_verification');

  const opsNavItems: Array<{
    id: OpsSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'tasks',
      label: effectiveRole === 'worker' ? 'My Tasks & Proofs' : 'Photo Proof Queue',
      icon: Camera,
      badge: metrics.pendingAudit > 0 ? metrics.pendingAudit : undefined,
    },
    { id: 'gps', label: 'Live GPS Map', icon: MapPin },
    { id: 'payouts', label: 'Payouts & Reports', icon: Wallet },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifs > 0 ? unreadNotifs : undefined,
    },
    ...(effectiveRole === 'admin' || effectiveRole === 'supervisor'
      ? [{ id: 'admin' as OpsSection, label: 'Admin Control', icon: Shield }]
      : []),
  ];

  const isOpsAuthorized = Boolean(user && profile && (isRealAdmin || profile.role === 'supervisor'));
  const isSignedInWorker = Boolean(user && profile && effectiveRole === 'worker');
  const isSignedInCustomer = Boolean(user && profile && effectiveRole === 'customer');
  const isSignedInAdmin = Boolean(user && profile && (effectiveRole === 'admin' || effectiveRole === 'supervisor'));

  const unpaidCustomerCount = useMemo(() => {
    if (!user) return 0;
    return tasks.filter(
      (t) =>
        t.createdByUid === user.uid &&
        t.status !== 'approved_paid' &&
        t.paymentStatus !== 'escrow_paid' &&
        t.paymentStatus !== 'released',
    ).length;
  }, [user, tasks]);

  // Distinct platform navigation bar for each user role
  const topNavItems: Array<{ id: PortalTab; label: string; badge?: number }> = isSignedInAdmin
    ? [
        { id: 'operations', label: 'Admin Portal', badge: metrics.pendingAudit || undefined },
        { id: 'photo_proof', label: 'Proof Audit' },
        { id: 'payments', label: 'Payments & Ledger' },
        { id: 'find_pro', label: 'Workers Directory' },
        { id: 'feedback', label: 'Reviews' },
      ]
    : isSignedInWorker
      ? [
          { id: 'worker_portal', label: 'Worker Desk' },
          { id: 'photo_proof', label: 'My Jobs & Proof' },
          { id: 'payments', label: 'Earnings & UPI' },
          { id: 'feedback', label: 'My Reviews' },
        ]
      : isSignedInCustomer
        ? [
            { id: 'find_pro', label: 'Find a Pro' },
            { id: 'photo_proof', label: 'Track & Proof' },
            { id: 'payments', label: 'Pay & Receipts', badge: unpaidCustomerCount || undefined },
            { id: 'feedback', label: 'Give Feedback' },
          ]
        : [
            { id: 'find_pro', label: 'Find a pro' },
            { id: 'photo_proof', label: 'Photo proof' },
            { id: 'payments', label: 'Payments' },
            { id: 'feedback', label: 'Feedback' },
            { id: 'worker_portal', label: 'For pros' },
            { id: 'operations', label: 'Admin' },
          ];

  return (
    <div className="min-h-screen bg-[#f7f4ee] text-[#14261e] flex flex-col">
      {/* Google Maps Quota Warning Banner (only shown when quota exceeded) */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm no-print">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* 3-Zone Editorial Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#f7f4ee]/95 backdrop-blur-sm border-b border-[#e5e0d5] no-print">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Mark */}
          <button
            type="button"
            onClick={() => setActivePortal('find_pro')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="w-7 h-7 rounded-full border-2 border-[#115e4d] text-[#115e4d] flex items-center justify-center shrink-0">
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            </span>
            <span className="font-serif-display text-xl font-bold tracking-tight text-[#14261e]">
              Kaam<span className="text-[#eb6a48]">Proof</span>
            </span>
          </button>

          {/* Zone 2: 6 Concise Single-Line Portal Links */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 lg:gap-6 overflow-x-auto no-scrollbar"
          >
            {topNavItems.map((item) => {
              const active = activePortal === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePortal(item.id)}
                  className={`py-5 border-b-2 font-mono text-[11px] tracking-[0.11em] uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'border-[#eb6a48] text-[#14261e] font-semibold'
                      : 'border-transparent text-[#5c665f] hover:text-[#14261e]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="font-mono text-[10px] text-[#eb6a48] font-bold tabular-nums">
                      ({item.badge})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Sign In / Sign Up & Account Status */}
          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <>
                <div className="hidden sm:block text-right">
                  <div className="text-xs font-semibold text-[#14261e] truncate max-w-[140px]">
                    {profile?.displayName || user.displayName || user.email}
                  </div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f] flex items-center justify-end gap-1.5">
                    <span>{profile ? effectiveRole : authError ? 'Sync failed' : 'Syncing...'}</span>
                    {!profile && authReady && (
                      <button
                        type="button"
                        onClick={() => void retryProfileSync()}
                        className="underline text-[#eb6a48] hover:text-[#14261e] cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                    {(profile?.role === 'customer' || profile?.role === 'worker') && (
                      <button
                        type="button"
                        onClick={() =>
                          void switchCustomerWorkerRole(
                            profile.role === 'customer' ? 'worker' : 'customer',
                          )
                        }
                        className="underline text-[#115e4d] hover:text-[#14261e] cursor-pointer"
                        title="Switch between Customer and Worker portal view"
                      >
                        Switch to {profile.role === 'customer' ? 'Worker' : 'Customer'}
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title="Sign out"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#ddd7ca] bg-[#fdfbf7] hover:border-[#14261e] font-mono text-[11px] tracking-[0.1em] uppercase font-semibold text-[#14261e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Sign out</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal('signin', 'customer')}
                  className="px-4 py-2 border border-[#ddd7ca] bg-[#fdfbf7] hover:border-[#14261e] font-mono text-[11px] tracking-[0.1em] uppercase font-semibold text-[#14261e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {signingIn ? 'Opening...' : 'Sign in'}
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup', 'customer')}
                  className="px-4 py-2 bg-[#eb6a48] hover:bg-[#d95836] font-mono text-[11px] tracking-[0.1em] uppercase font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign up
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Global Visible Auth Error Banner */}
      {authError && !showSignInModal && (
        <div className="bg-red-50 border-b border-red-200 px-6 py-3 no-print">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 text-xs text-red-900">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
              <span>{authError}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShowSignInModal(true)}
                className="font-mono text-[11px] uppercase tracking-wider font-semibold underline cursor-pointer"
              >
                Open Sign-In Help
              </button>
              <button
                type="button"
                onClick={clearAuthError}
                aria-label="Dismiss alert"
                className="p-1 hover:text-red-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Role Platform Identity Bar */}
      {user && profile && (
        <div
          className={`px-6 py-2.5 border-b no-print ${
            isSignedInAdmin
              ? 'bg-[#14261e] text-white border-[#1f3b2e]'
              : isSignedInWorker
                ? 'bg-[#115e4d] text-white border-[#0d4a3c]'
                : 'bg-[#fdfbf7] text-[#14261e] border-[#e5e0d5]'
          }`}
        >
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] font-bold shrink-0 ${
                  isSignedInAdmin
                    ? 'bg-[#eb6a48] text-white'
                    : isSignedInWorker
                      ? 'bg-white text-[#115e4d]'
                      : 'bg-[#eb6a48] text-white'
                }`}
              >
                {isSignedInAdmin
                  ? 'Admin Portal'
                  : isSignedInWorker
                    ? 'Worker Platform'
                    : 'Customer Platform'}
              </span>
              <span
                className={`truncate ${
                  isSignedInAdmin || isSignedInWorker ? 'text-[#e2eee9]' : 'text-[#49554d]'
                }`}
              >
                {isSignedInAdmin
                  ? `Full control · ${tasks.length} bookings · ${metrics.pendingAudit} awaiting proof audit`
                  : isSignedInWorker
                    ? 'Manage your trade profile, live GPS check-ins, Before/After proof & UPI payouts'
                    : unpaidCustomerCount > 0
                      ? `${unpaidCustomerCount} booking${unpaidCustomerCount === 1 ? '' : 's'} ready for escrow payment`
                      : 'Book verified pros with live GPS tracking & safe escrow checkout'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isSignedInCustomer && (
                <button
                  type="button"
                  onClick={() => setActivePortal('payments')}
                  className="px-3 py-1 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-[10px] uppercase tracking-wider font-semibold cursor-pointer"
                >
                  {unpaidCustomerCount > 0 ? `Pay Now (${unpaidCustomerCount})` : 'Make Payment'}
                </button>
              )}
              {isSignedInWorker && (
                <button
                  type="button"
                  onClick={() => setActivePortal('photo_proof')}
                  className="px-3 py-1 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-[10px] uppercase tracking-wider font-semibold cursor-pointer"
                >
                  Upload Proof
                </button>
              )}
              {isRealAdmin && (
                <button
                  type="button"
                  onClick={() => setPreviewAsWorker(!previewAsWorker)}
                  className="px-3 py-1 border border-white/30 hover:bg-white/10 text-white font-mono text-[10px] uppercase tracking-wider font-semibold cursor-pointer"
                >
                  {previewAsWorker ? 'Back to Admin' : 'Preview Worker'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0">
        {activePortal === 'find_pro' && (
          <FindAProView
            pros={showcasePros}
            onViewProfile={(pro, openBooking) => {
              setSelectedPro(pro);
              setOpenProBookingTab(Boolean(openBooking));
            }}
            onOpenSampleProof={() => setActivePortal('photo_proof')}
            onOpenAuth={openAuthModal}
          />
        )}

        {activePortal === 'photo_proof' && (
          <PhotoProofHubView
            onOpenSignIn={() => openAuthModal('signin', 'worker')}
            onInspectTask={(task) => setSelectedTask(task)}
          />
        )}

        {activePortal === 'payments' && (
          <PaymentsHubView
            onInspectTask={(task) => setSelectedTask(task)}
            onBrowsePros={() => setActivePortal('find_pro')}
            onOpenPhotoUpload={() => setActivePortal('photo_proof')}
            onOpenWorkerProfile={() => setActivePortal('worker_portal')}
            onOpenSignIn={() => openAuthModal('signin', 'customer')}
          />
        )}

        {activePortal === 'feedback' && (
          <FeedbackSectionView
            onOpenSignIn={() => openAuthModal('signin', 'customer')}
            onViewPro={(pro) => {
              setSelectedPro(pro);
              setOpenProBookingTab(false);
            }}
          />
        )}

        {activePortal === 'worker_portal' && (
          <WorkerPortalView
            onInspectTask={(task) => setSelectedTask(task)}
            onOpenSignIn={(mode = 'signin', accountType = 'worker') =>
              openAuthModal(mode, accountType)
            }
          />
        )}

        {activePortal === 'operations' && (
          <>
            {!authReady ? (
              <div className="max-w-6xl mx-auto px-6 py-16 text-center text-sm text-[#5c665f]">
                Loading Operations Command...
              </div>
            ) : !user || !profile ? (
              <SignInScreen
                onSignIn={signInWithEmail}
                onResetPassword={sendPasswordReset}
                loading={signingIn}
                error={authError}
                embedded
                hasFirebaseUser={Boolean(user)}
                onRetrySync={retryProfileSync}
                onLogout={logout}
              />
            ) : !isOpsAuthorized ? (
              <div className="max-w-2xl mx-auto px-6 py-16 text-center space-y-5">
                <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#eb6a48] font-semibold">
                  Role-Based Access Control
                </p>
                <h1 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
                  Operations Command is reserved for Admin &amp; Supervisor accounts.
                </h1>
                <p className="text-sm text-[#49554d]">
                  Signed in as <strong>{profile.displayName}</strong> ({profile.role}). Use{' '}
                  <strong>Photo Proof</strong> to upload Before &amp; After work evidence,{' '}
                  <strong>Payments</strong> to track bookings &amp; UPI payouts, or{' '}
                  <strong>For Pros</strong> to manage your worker profile.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActivePortal('photo_proof')}
                    className="px-5 py-2.5 bg-[#14261e] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
                  >
                    Open Photo Proof
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePortal('payments')}
                    className="px-5 py-2.5 border border-[#14261e] text-[#14261e] font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
                  >
                    Open Payments
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
                {/* Operations Header & Controls */}
                <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#e5e0d5] no-print">
                  <div className="space-y-1">
                    <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#115e4d] font-semibold">
                      Operations Command Center · {effectiveRole}
                    </p>
                    <h1 className="font-serif-display text-3xl font-bold text-[#14261e]">
                      Live Audit, GPS &amp; Admin Control
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {isRealAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = !previewAsWorker;
                          setPreviewAsWorker(next);
                          if (next && opsSection === 'admin') setOpsSection('tasks');
                        }}
                        className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#ddd7ca] bg-[#fdfbf7] hover:border-[#14261e] text-xs font-medium text-[#14261e] cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-[#115e4d]" />
                        {previewAsWorker ? 'Switch to Admin View' : 'Preview as Worker'}
                      </button>
                    )}

                    {isRealAdmin && (
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={() => void handleSeedDemoData()}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#115e4d] hover:bg-[#0d4a3c] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <Database className="w-3.5 h-3.5" />
                        {seeding ? 'Loading Sample Data...' : 'Load Sample Operations'}
                      </button>
                    )}

                    {(effectiveRole === 'admin' || effectiveRole === 'supervisor') && (
                      <button
                        type="button"
                        onClick={() => setOpsSection('admin')}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#eb6a48] hover:bg-[#d95836] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Admin Control &amp; Reports
                      </button>
                    )}
                  </div>
                </div>

                {/* Operations Sub-Navigation */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-print">
                  {opsNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = opsSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setOpsSection(item.id)}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#14261e] border-[#14261e] text-white'
                            : 'bg-[#fdfbf7] border-[#e5e0d5] text-[#49554d] hover:border-[#14261e] hover:text-[#14261e]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{item.label}</span>
                        {item.badge !== undefined && (
                          <span className="font-mono tabular-nums text-[11px] font-bold text-[#eb6a48]">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Operations Content */}
                {dataLoading && tasks.length === 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {[1, 2, 3, 4].map((idx) => (
                      <div
                        key={idx}
                        className="h-24 bg-[#fdfbf7] border border-[#e5e0d5] animate-pulse"
                      />
                    ))}
                  </div>
                ) : (
                  <>
                    {opsSection === 'overview' && (
                      <div className="space-y-6">
                        {/* 4-Column KPI Strip */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#e5e0d5] bg-[#fdfbf7] divide-y sm:divide-y-0 sm:divide-x divide-[#e5e0d5]">
                          <div className="p-5 space-y-1.5">
                            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                              Active &amp; Completed Tasks
                            </div>
                            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#14261e]">
                              {metrics.totalTasks}
                            </div>
                            <div className="text-xs text-[#5c665f]">
                              {metrics.paidTasks} verified and paid
                            </div>
                          </div>

                          <div className="p-5 space-y-1.5">
                            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                              Pending Photo Audit
                            </div>
                            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#eb6a48]">
                              {metrics.pendingAudit}
                            </div>
                            <div className="text-xs text-[#5c665f]">
                              Awaiting Before/After approval
                            </div>
                          </div>

                          <div className="p-5 space-y-1.5">
                            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                              Released Payouts
                            </div>
                            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#115e4d]">
                              {formatInr(metrics.totalPaidInr)}
                            </div>
                            <div className="text-xs text-[#5c665f]">
                              {formatInr(metrics.escrowInr)} locked in escrow
                            </div>
                          </div>

                          <div className="p-5 space-y-1.5">
                            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                              GPS Geofence Compliance
                            </div>
                            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#14261e]">
                              {metrics.geoCompliancePct}%
                            </div>
                            <div className="text-xs text-[#5c665f]">
                              {gpsLogs.length} coordinate logs
                            </div>
                          </div>
                        </div>

                        {tasks.length === 0 && (
                          <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-8 flex flex-wrap items-center justify-between gap-6">
                            <div className="space-y-1.5 max-w-xl">
                              <h2 className="font-serif-display text-xl font-bold text-[#14261e]">
                                Initialize your KaamProof Operations Workspace
                              </h2>
                              <p className="text-xs text-[#5c665f] leading-relaxed">
                                Load sample field work orders with realistic Before &amp; After
                                inspection photos, live GPS markers, and automated alert rules—or
                                dispatch your own task directly from Admin Control.
                              </p>
                            </div>
                            {isRealAdmin && (
                              <button
                                type="button"
                                disabled={seeding}
                                onClick={() => void handleSeedDemoData()}
                                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#115e4d] hover:bg-[#0d4a3c] transition-colors cursor-pointer"
                              >
                                {seeding ? 'Seeding Workspace...' : 'Load Sample Operations'}
                              </button>
                            )}
                          </div>
                        )}

                        {pendingAuditTasks.length > 0 && (
                          <div className="bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden">
                            <div className="px-6 py-4 border-b border-[#e5e0d5] flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <ClipboardCheck className="w-4 h-4 text-[#eb6a48]" />
                                <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
                                  Pending Before &amp; After Proof Approvals
                                </h3>
                              </div>
                              <button
                                type="button"
                                onClick={() => setOpsSection('tasks')}
                                className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#115e4d] hover:underline cursor-pointer"
                              >
                                View Full Queue
                              </button>
                            </div>
                            <div className="divide-y divide-[#e5e0d5]">
                              {pendingAuditTasks.map((task) => (
                                <div
                                  key={task.id}
                                  className="p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/60 transition-colors"
                                >
                                  <div className="flex items-center gap-4 min-w-0">
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {task.beforePhotoUrl && (
                                        <img
                                          src={task.beforePhotoUrl}
                                          alt="Before"
                                          referrerPolicy="no-referrer"
                                          className="w-14 h-11 object-cover border border-[#e5e0d5]"
                                        />
                                      )}
                                      {task.afterPhotoUrl && (
                                        <img
                                          src={task.afterPhotoUrl}
                                          alt="After"
                                          referrerPolicy="no-referrer"
                                          className="w-14 h-11 object-cover border border-[#e5e0d5]"
                                        />
                                      )}
                                    </div>
                                    <div className="min-w-0 space-y-0.5">
                                      <div className="text-sm font-semibold text-[#14261e] truncate">
                                        {task.title}
                                      </div>
                                      <div className="text-xs text-[#5c665f]">
                                        {task.assignedToName} · {task.siteName} ·{' '}
                                        <span className="font-mono text-[#14261e] font-semibold">
                                          {formatInr(task.payoutInr)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => setSelectedTask(task)}
                                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#115e4d] hover:bg-[#0d4a3c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Inspect &amp; Release Pay
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <ProductivityCharts
                          tasks={tasks}
                          users={users}
                          payouts={payouts}
                          locations={workerLocations}
                        />
                      </div>
                    )}

                    {opsSection === 'tasks' && (
                      <TasksBoardView
                        tasks={tasks}
                        effectiveRole={effectiveRole}
                        onInspectTask={(task) => setSelectedTask(task)}
                      />
                    )}

                    {opsSection === 'gps' && (
                      <GpsTrackingMap
                        tasks={tasks}
                        workerLocations={workerLocations}
                        gpsLogs={gpsLogs}
                        currentUserUid={user.uid}
                        currentUserName={profile.displayName}
                        onSelectTask={(task) => setSelectedTask(task)}
                      />
                    )}

                    {opsSection === 'payouts' && (
                      <PayoutsAndReportsView
                        tasks={tasks}
                        payouts={payouts}
                        onInspectTask={(task) => setSelectedTask(task)}
                      />
                    )}

                    {opsSection === 'notifications' && (
                      <NotificationsView
                        notifications={notifications}
                        tasks={tasks}
                        onInspectTask={(task) => setSelectedTask(task)}
                      />
                    )}

                    {opsSection === 'admin' &&
                      (effectiveRole === 'admin' || effectiveRole === 'supervisor') && (
                        <AdminPortalView
                          adminUid={user.uid}
                          users={users}
                          tasks={tasks}
                          payouts={payouts}
                          reviews={reviews}
                          automationRules={automationRules}
                          showcasePros={showcasePros}
                          onInspectTask={(task) => setSelectedTask(task)}
                        />
                      )}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Quiet Editorial Footer (CSS Selector 1) */}
      <footer className="border-t border-[#e5e0d5] bg-[#fdfbf7] no-print">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-6 text-xs text-[#5c665f]">
          <div className="flex items-center gap-3">
            <span className="font-serif-display text-base font-bold text-[#14261e]">
              Kaam<span className="text-[#eb6a48]">Proof</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Pay after visible proof · Gurugram &amp; NCR</span>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-mono text-[11px] uppercase tracking-wider">
            {topNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePortal(item.id)}
                className="hover:text-[#14261e] cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            {!user && (
              <>
                <span aria-hidden="true" className="text-[#ddd7ca]">|</span>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup', 'customer')}
                  className="text-[#14261e] font-semibold hover:text-[#eb6a48] cursor-pointer"
                >
                  Customer Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup', 'worker')}
                  className="text-[#115e4d] font-semibold hover:text-[#14261e] cursor-pointer"
                >
                  Worker Sign Up
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      {/* Sign In & Sign Up Modal (Customer vs Worker) */}
      {showSignInModal && (
        <SignInModal
          key={`${authModalMode}_${authModalAccountType}`}
          initialMode={authModalMode}
          initialAccountType={authModalAccountType}
          onSignIn={signInWithEmail}
          onSignUp={signUpWithEmail}
          onResetPassword={sendPasswordReset}
          onClearError={clearAuthError}
          onClose={() => setShowSignInModal(false)}
          error={authError}
          signingIn={signingIn}
          hasFirebaseUser={Boolean(user)}
          onRetrySync={retryProfileSync}
          onLogout={logout}
        />
      )}

      {/* Worker Profile, Booking & Feedback Modal */}
      {selectedPro && (
        <WorkerProfileModal
          pro={selectedPro}
          reviews={reviews}
          initialBookingTab={openProBookingTab}
          currentUserUid={user?.uid}
          currentUserName={profile?.displayName || user?.displayName || 'KaamProof Client'}
          onRequireSignIn={async () => {
            openAuthModal('signin', 'customer');
          }}
          onClose={() => setSelectedPro(null)}
          onBookedSuccess={() => setActivePortal('payments')}
        />
      )}

      {/* Before & After Photo Proof Modal (Upload & Admin Escrow Release) */}
      {liveSelectedTask && user && profile && (
        <PhotoProofModal
          task={liveSelectedTask}
          currentUid={user.uid}
          currentName={profile.displayName}
          effectiveRole={effectiveRole}
          onClose={() => setSelectedTask(null)}
        />
      )}
      {/* Floating AI Chatbot Assistant */}
      <ChatWidget />
    </div>
  );
}
