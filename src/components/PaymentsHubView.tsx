import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createFieldTask } from '../services/kaamproofService';
import type { FieldTask } from '../types';
import { PaymentModal } from './PaymentModal';
import { PayoutsAndReportsView } from './PayoutsAndReportsView';
import { formatInr } from '../utils/validation';

interface PaymentsHubViewProps {
  onInspectTask: (task: FieldTask) => void;
  onBrowsePros: () => void;
  onOpenPhotoUpload: () => void;
  onOpenWorkerProfile: () => void;
  onOpenSignIn: () => void;
}

export function PaymentsHubView({
  onInspectTask,
  onBrowsePros,
  onOpenPhotoUpload,
  onOpenWorkerProfile,
  onOpenSignIn,
}: PaymentsHubViewProps) {
  const { user, profile, privateInfo, showcasePros, tasks, payouts, effectiveRole } = useAuth();
  const [estimateAmount, setEstimateAmount] = useState('1800');
  const [sectionTab, setSectionTab] = useState<'bookings' | 'ledger'>('bookings');
  const [payingTask, setPayingTask] = useState<FieldTask | null>(null);

  // Quick Pay / Direct Booking Payment form state (Customer)
  const [showQuickPay, setShowQuickPay] = useState(false);
  const [qpProUid, setQpProUid] = useState('');
  const [qpTitle, setQpTitle] = useState('Home Service Booking');
  const [qpSite, setQpSite] = useState('Sector 56, Gurugram');
  const [qpAmount, setQpAmount] = useState('1200');
  const [qpBusy, setQpBusy] = useState(false);
  const [qpError, setQpError] = useState<string | null>(null);

  const isWorkerView = effectiveRole === 'worker';
  const isAdminView = effectiveRole === 'admin' || effectiveRole === 'supervisor';

  const myBookings = useMemo(
    () => (user ? tasks.filter((t) => t.createdByUid === user.uid) : []),
    [user, tasks],
  );

  const myWorkerTasks = useMemo(
    () => (user ? tasks.filter((t) => t.assignedToUid === user.uid) : []),
    [user, tasks],
  );

  const visibleBookings = isAdminView ? tasks : isWorkerView ? myWorkerTasks : myBookings;

  const unpaidBookings = useMemo(
    () =>
      visibleBookings.filter(
        (t) =>
          t.status !== 'approved_paid' &&
          t.paymentStatus !== 'escrow_paid' &&
          t.paymentStatus !== 'released',
      ),
    [visibleBookings],
  );

  const releasedTotal = useMemo(
    () => payouts.reduce((s, p) => s + p.amountInr, 0),
    [payouts],
  );
  const escrowLocked = useMemo(
    () =>
      visibleBookings
        .filter((t) => t.status !== 'approved_paid' && t.paymentStatus === 'escrow_paid')
        .reduce((s, t) => s + t.payoutInr, 0),
    [visibleBookings],
  );
  const pendingDueTotal = useMemo(
    () => unpaidBookings.reduce((s, t) => s + t.payoutInr, 0),
    [unpaidBookings],
  );

  const calcNum = Math.max(0, Number(estimateAmount) || 0);
  const workerReceives = Math.round(calcNum * 0.95);
  const protectionFee = calcNum - workerReceives;

  const handleQuickPaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) {
      onOpenSignIn();
      return;
    }
    const chosenPro = showcasePros.find((p) => p.uid === qpProUid) || showcasePros[0];
    if (!chosenPro) {
      setQpError('Select a worker to pay.');
      return;
    }
    const amt = Math.max(100, Number(qpAmount) || 0);
    setQpError(null);
    setQpBusy(true);
    try {
      const taskId = await createFieldTask({
        title: qpTitle.trim() || `${chosenPro.specialty} Booking`,
        description: `Direct escrow booking created from Payments Hub for ${chosenPro.displayName}.`,
        category: chosenPro.category,
        siteName: qpSite.trim() || chosenPro.area,
        siteAddress: qpSite.trim() || chosenPro.area,
        targetLat: 28.4595,
        targetLng: 77.0266,
        geofenceMeters: 500,
        assignedToUid: chosenPro.uid,
        assignedToName: chosenPro.displayName,
        createdByUid: user.uid,
        priority: 'high',
        payoutInr: amt,
        dueDate: new Date().toISOString().slice(0, 10),
      });

      const createdTask: FieldTask = {
        id: taskId,
        title: qpTitle.trim() || `${chosenPro.specialty} Booking`,
        siteName: qpSite.trim() || chosenPro.area,
        siteAddress: qpSite.trim() || chosenPro.area,
        targetLat: 28.4595,
        targetLng: 77.0266,
        geofenceMeters: 500,
        assignedToUid: chosenPro.uid,
        assignedToName: chosenPro.displayName,
        createdByUid: user.uid,
        priority: 'high',
        status: 'assigned',
        payoutInr: amt,
        dueDate: new Date().toISOString().slice(0, 10),
        paymentStatus: 'pending_payment',
      };
      setShowQuickPay(false);
      setPayingTask(createdTask);
    } catch (err) {
      setQpError(err instanceof Error ? err.message : 'Unable to create payment order.');
    } finally {
      setQpBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-[#e5e0d5]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#115e4d] font-semibold">
            {isWorkerView
              ? 'Worker Earnings & UPI Payouts'
              : isAdminView
                ? 'Admin Payments & Escrow Ledger'
                : 'Customer Payments & Escrow Checkout'}
          </p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
            {isWorkerView
              ? 'Track your locked escrow & released UPI payouts.'
              : 'Pay securely into escrow via UPI, Card, or Cash.'}
          </h1>
          <p className="text-sm text-[#49554d]">
            {isWorkerView
              ? 'See jobs customers have already paid into escrow, add your UPI ID, and download earning receipts.'
              : 'Money stays protected until Before & After work photos are verified. Pay any booking or create an instant payment below.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isWorkerView && user && (
            <button
              type="button"
              onClick={() => {
                if (!qpProUid && showcasePros[0]) setQpProUid(showcasePros[0].uid);
                setShowQuickPay((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Make a Payment
            </button>
          )}
          {isWorkerView ? (
            <button
              type="button"
              onClick={onOpenPhotoUpload}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5 text-[#eb6a48]" />
              Upload Proof to Claim Pay
            </button>
          ) : (
            <button
              type="button"
              onClick={onBrowsePros}
              className="px-4 py-2.5 border border-[#14261e] text-[#14261e] font-mono text-xs uppercase tracking-wider font-semibold hover:bg-[#fdfbf7] cursor-pointer whitespace-nowrap shrink-0"
            >
              Book a Pro
            </button>
          )}
        </div>
      </div>

      {/* Inline Quick Payment Creator (Customer / Admin) */}
      {showQuickPay && user && !isWorkerView && (
        <form
          onSubmit={(e) => void handleQuickPaySubmit(e)}
          className="bg-[#fdfbf7] border-2 border-[#eb6a48] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#eb6a48] font-semibold">
                Instant Escrow Order
              </div>
              <h2 className="font-serif-display text-xl font-bold text-[#14261e]">
                Create &amp; Pay a Service Booking
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowQuickPay(false)}
              className="font-mono text-xs uppercase text-[#5c665f] hover:text-[#14261e] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                Select Worker
              </label>
              <select
                value={qpProUid}
                onChange={(e) => setQpProUid(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca]"
              >
                {showcasePros.map((pro) => (
                  <option key={pro.uid} value={pro.uid}>
                    {pro.displayName} ({pro.category})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                Service Description
              </label>
              <input
                required
                value={qpTitle}
                onChange={(e) => setQpTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                Address / Area
              </label>
              <input
                required
                value={qpSite}
                onChange={(e) => setQpSite(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                Amount (INR)
              </label>
              <input
                required
                type="number"
                min={100}
                value={qpAmount}
                onChange={(e) => setQpAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#ddd7ca]"
              />
            </div>
          </div>

          {qpError && <div className="text-xs text-red-700">{qpError}</div>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={qpBusy}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#14261e] hover:bg-[#1f3b2e] disabled:opacity-60 text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
            >
              <CreditCard className="w-4 h-4 text-[#eb6a48]" />
              {qpBusy ? 'Preparing Checkout...' : 'Continue to Pay'}
            </button>
          </div>
        </form>
      )}

      {/* 3-Column Escrow Overview + Interactive Protection Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 border border-[#e5e0d5] bg-[#fdfbf7] divide-y sm:divide-y-0 sm:divide-x divide-[#e5e0d5]">
          <div className="p-6 flex flex-col justify-between space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#115e4d]" />
              Released Payouts
            </div>
            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#115e4d]">
              {formatInr(releasedTotal)}
            </div>
            <div className="text-xs text-[#5c665f]">
              Settled after Before &amp; After approval
            </div>
          </div>

          <div className="p-6 flex flex-col justify-between space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#14261e]" />
              Escrow Secured
            </div>
            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#14261e]">
              {formatInr(escrowLocked)}
            </div>
            <div className="text-xs text-[#5c665f]">
              Paid &amp; locked safely for active work
            </div>
          </div>

          <div className="p-6 flex flex-col justify-between space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#eb6a48]" />
              Payment Due
            </div>
            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#eb6a48]">
              {formatInr(pendingDueTotal)}
            </div>
            <div className="text-xs text-[#5c665f]">
              {unpaidBookings.length} booking{unpaidBookings.length === 1 ? '' : 's'} awaiting payment
            </div>
          </div>
        </div>

        {/* Interactive Escrow Estimator */}
        <div className="lg:col-span-5 bg-[#14261e] text-white p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#b4d6cd] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#eb6a48]" />
              Escrow Settlement Calculator
            </span>
            <span className="font-mono text-[10px] uppercase text-[#b4d6cd]">UPI · Card · Cash</span>
          </div>

          <div className="flex items-center gap-3">
            <label className="font-mono text-xs text-[#b4d6cd] whitespace-nowrap">
              Job Amount (₹)
            </label>
            <input
              type="number"
              min={100}
              value={estimateAmount}
              onChange={(e) => setEstimateAmount(e.target.value)}
              className="w-full px-3 py-1.5 bg-[#1f3b2e] border border-[#2f5644] text-white font-mono text-sm focus:outline-none focus:border-[#eb6a48]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/15 text-xs">
            <div>
              <div className="text-[#b4d6cd] font-mono text-[10px] uppercase">Worker UPI Credit</div>
              <div className="font-mono text-lg font-bold text-white tabular-nums">
                {formatInr(workerReceives)}
              </div>
            </div>
            <div>
              <div className="text-[#b4d6cd] font-mono text-[10px] uppercase">
                Escrow Fee (5%)
              </div>
              <div className="font-mono text-lg font-bold text-[#eb6a48] tabular-nums">
                {formatInr(protectionFee)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sign-In Prompt OR Full Bookings & Payouts Section */}
      {!user ? (
        <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-10 text-center space-y-4">
          <Wallet className="w-8 h-8 text-[#115e4d] mx-auto" />
          <h2 className="font-serif-display text-2xl font-bold text-[#14261e]">
            Sign in to Pay via UPI/Card or View Worker Payouts
          </h2>
          <p className="text-xs text-[#5c665f] max-w-md mx-auto">
            Customer checkout, escrow lock receipts, and worker UPI payouts unlock automatically
            once you sign in to your account.
          </p>
          <button
            type="button"
            onClick={onOpenSignIn}
            className="px-6 py-3 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
          >
            Sign In to Pay
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Worker UPI Vault Notice Bar */}
          {isWorkerView && (
            <div className="bg-[#fdfbf7] border border-[#e5e0d5] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Wallet className="w-5 h-5 text-[#115e4d] shrink-0" />
                <div className="text-xs">
                  <span className="font-semibold text-[#14261e]">Your Payout UPI ID: </span>
                  <span className="font-mono text-[#115e4d] font-semibold">
                    {privateInfo?.upiId && privateInfo.upiId !== 'Not added'
                      ? privateInfo.upiId
                      : 'Not added yet'}
                  </span>
                  <span className="text-[#5c665f] ml-2">
                    ({myWorkerTasks.length} assigned job{myWorkerTasks.length === 1 ? '' : 's'})
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenWorkerProfile}
                className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#eb6a48] hover:underline cursor-pointer"
              >
                <span>Update UPI / Profile</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Toggle between Bookings/Payments & Released Ledger */}
          <div className="inline-flex items-center gap-1 p-1 bg-[#fdfbf7] border border-[#e5e0d5]">
            <button
              type="button"
              onClick={() => setSectionTab('bookings')}
              className={`px-4 py-2 font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer ${
                sectionTab === 'bookings'
                  ? 'bg-[#14261e] text-white'
                  : 'text-[#5c665f] hover:text-[#14261e]'
              }`}
            >
              {isWorkerView ? 'Assigned Jobs & Escrow' : 'Bookings & Pay Now'} ({visibleBookings.length})
            </button>
            <button
              type="button"
              onClick={() => setSectionTab('ledger')}
              className={`px-4 py-2 font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer ${
                sectionTab === 'ledger'
                  ? 'bg-[#14261e] text-white'
                  : 'text-[#5c665f] hover:text-[#14261e]'
              }`}
            >
              Payout Ledger &amp; Receipts ({payouts.length})
            </button>
          </div>

          {sectionTab === 'bookings' ? (
            visibleBookings.length === 0 ? (
              <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-10 text-center space-y-4">
                <CreditCard className="w-8 h-8 text-[#8b877d] mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#14261e]">
                    {isWorkerView
                      ? 'No jobs assigned to your account yet'
                      : 'No bookings created yet'}
                  </p>
                  <p className="text-xs text-[#5c665f]">
                    {isWorkerView
                      ? 'When a customer books you or pays into escrow, it will appear right here.'
                      : 'Click "Make a Payment" above or visit Find a Pro to book a verified specialist.'}
                  </p>
                </div>
                {!isWorkerView && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!qpProUid && showcasePros[0]) setQpProUid(showcasePros[0].uid);
                      setShowQuickPay(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Make Your First Payment
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {visibleBookings.map((task) => {
                  const released = task.status === 'approved_paid';
                  const escrowPaid = task.paymentStatus === 'escrow_paid';
                  const canPayNow = !released && !escrowPaid && !isWorkerView;
                  return (
                    <div
                      key={task.id}
                      className="bg-[#fdfbf7] border border-[#e5e0d5] p-6 flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-mono text-[#5c665f]">
                          <span>
                            {task.siteName} · {task.assignedToName}
                          </span>
                          <span className="font-bold text-[#14261e] tabular-nums">
                            {formatInr(task.payoutInr)}
                          </span>
                        </div>
                        <h3 className="font-serif-display text-xl font-bold text-[#14261e]">
                          {task.title}
                        </h3>
                        <div className="text-xs text-[#115e4d] flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {task.siteAddress}
                          </span>
                        </div>
                        {task.paymentTxRef && (
                          <div className="text-[11px] font-mono text-[#5c665f]">
                            Paid Ref: <strong className="text-[#115e4d]">{task.paymentTxRef}</strong>
                            {task.paymentMeta ? ` · ${task.paymentMeta}` : ''}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#e5e0d5]">
                        <span className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#14261e] flex items-center gap-1.5">
                          {released ? (
                            <CheckCircle2 className="w-4 h-4 text-[#115e4d]" />
                          ) : escrowPaid ? (
                            <Lock className="w-3.5 h-3.5 text-[#115e4d]" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-[#eb6a48]" />
                          )}
                          {released
                            ? `Paid Out · ${task.payoutTxRef}`
                            : escrowPaid
                              ? 'Escrow Paid & Locked'
                              : 'Payment Pending'}
                        </span>

                        <div className="flex items-center gap-2">
                          {canPayNow && (
                            <button
                              type="button"
                              onClick={() => setPayingTask(task)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              Pay Now
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onInspectTask(task)}
                            className="px-4 py-2 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
                          >
                            {isWorkerView ? 'Upload Proof' : 'View Proof'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <PayoutsAndReportsView
              tasks={visibleBookings}
              payouts={payouts}
              onInspectTask={onInspectTask}
            />
          )}
        </div>
      )}

      {payingTask && (
        <PaymentModal task={payingTask} onClose={() => setPayingTask(null)} />
      )}
    </div>
  );
}
