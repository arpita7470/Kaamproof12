import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { FieldTask } from '../types';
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
  const { user, privateInfo, tasks, payouts } = useAuth();
  const [estimateAmount, setEstimateAmount] = useState('1800');
  const [sectionTab, setSectionTab] = useState<'bookings' | 'ledger'>('bookings');

  const myBookings = useMemo(
    () => (user ? tasks.filter((t) => t.createdByUid === user.uid) : []),
    [user, tasks],
  );

  const myWorkerTasks = useMemo(
    () => (user ? tasks.filter((t) => t.assignedToUid === user.uid) : []),
    [user, tasks],
  );

  const releasedTotal = useMemo(
    () => payouts.reduce((s, p) => s + p.amountInr, 0),
    [payouts],
  );
  const escrowLocked = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== 'approved_paid')
        .reduce((s, t) => s + t.payoutInr, 0),
    [tasks],
  );
  const readyForAudit = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'pending_verification')
        .reduce((s, t) => s + t.payoutInr, 0),
    [tasks],
  );

  const calcNum = Math.max(0, Number(estimateAmount) || 0);
  const workerReceives = Math.round(calcNum * 0.95);
  const protectionFee = calcNum - workerReceives;

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-[#e5e0d5]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#115e4d] font-semibold">
            Escrow Bookings &amp; UPI Payouts
          </p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
            Payments held safely until proof is visible.
          </h1>
          <p className="text-sm text-[#49554d]">
            Track customer bookings, locked escrow amounts, worker UPI disbursements, and exportable
            payment receipts in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenPhotoUpload}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5 text-[#eb6a48]" />
            Upload Proof to Claim Pay
          </button>
          <button
            type="button"
            onClick={onBrowsePros}
            className="px-4 py-2.5 border border-[#14261e] text-[#14261e] font-mono text-xs uppercase tracking-wider font-semibold hover:bg-[#fdfbf7] cursor-pointer whitespace-nowrap shrink-0"
          >
            Book a Pro
          </button>
        </div>
      </div>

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
              <Clock className="w-3.5 h-3.5 text-[#eb6a48]" />
              Pending Proof Audit
            </div>
            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#eb6a48]">
              {formatInr(readyForAudit)}
            </div>
            <div className="text-xs text-[#5c665f]">
              Photos uploaded · awaiting final sign-off
            </div>
          </div>

          <div className="p-6 flex flex-col justify-between space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#14261e]" />
              Active Job Escrow
            </div>
            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#14261e]">
              {formatInr(escrowLocked)}
            </div>
            <div className="text-xs text-[#5c665f]">
              Held securely until work finishes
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
            <span className="font-mono text-[10px] uppercase text-[#b4d6cd]">0% Until Proof</span>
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
                Proof &amp; Escrow Fee (5%)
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
            Sign in to view your Bookings, Escrow Lock &amp; UPI Payouts
          </h2>
          <p className="text-xs text-[#5c665f] max-w-md mx-auto">
            Customer booking history, worker UPI payout vault, and downloadable CSV/JSON/Print
            escrow receipts unlock with your KaamProof account.
          </p>
          <button
            type="button"
            onClick={onOpenSignIn}
            className="px-6 py-3 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
          >
            Sign In
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Worker UPI Vault Notice Bar */}
          <div className="bg-[#fdfbf7] border border-[#e5e0d5] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Wallet className="w-5 h-5 text-[#115e4d] shrink-0" />
              <div className="text-xs">
                <span className="font-semibold text-[#14261e]">Registered Payout UPI ID: </span>
                <span className="font-mono text-[#115e4d] font-semibold">
                  {privateInfo?.upiId && privateInfo.upiId !== 'Not added'
                    ? privateInfo.upiId
                    : 'Not added yet'}
                </span>
                <span className="text-[#5c665f] ml-2">
                  ({myWorkerTasks.length} assigned tasks on your ledger)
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

          {/* Toggle between Customer Bookings & Released Payouts/Reports */}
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
              My Bookings &amp; Active Escrow ({myBookings.length})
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
              Payout Ledger &amp; Audit Receipts ({payouts.length})
            </button>
          </div>

          {sectionTab === 'bookings' ? (
            myBookings.length === 0 ? (
              <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-[#14261e]">
                  No active customer bookings created from your account yet
                </p>
                <p className="text-xs text-[#5c665f]">
                  Visit Find a Pro to book a verified technician with escrow protection, or switch to
                  the Payout Ledger tab to inspect settled transactions.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {myBookings.map((task) => {
                  const paid = task.status === 'approved_paid';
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
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-[#e5e0d5]">
                        <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#14261e] flex items-center gap-1.5">
                          {paid ? (
                            <CheckCircle2 className="w-4 h-4 text-[#115e4d]" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-[#eb6a48]" />
                          )}
                          {paid
                            ? `Paid · ${task.payoutTxRef}`
                            : `Escrow Locked · ${task.status.replace(/_/g, ' ')}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => onInspectTask(task)}
                          className="px-4 py-2 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
                        >
                          See Proof &amp; Pay
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <PayoutsAndReportsView
              tasks={tasks}
              payouts={payouts}
              onInspectTask={onInspectTask}
            />
          )}
        </div>
      )}
    </div>
  );
}
