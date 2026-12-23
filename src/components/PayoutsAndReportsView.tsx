import React, { useState } from 'react';
import { CheckCircle2, Download, FileJson, Printer, Wallet } from 'lucide-react';
import type { FieldTask, PayoutLedger } from '../types';
import { triggerServerReportExport } from '../services/kaamproofService';
import { formatInr, formatTimestamp } from '../utils/validation';

interface PayoutsAndReportsViewProps {
  tasks: FieldTask[];
  payouts: PayoutLedger[];
  onInspectTask: (task: FieldTask) => void;
}

export function PayoutsAndReportsView({
  tasks,
  payouts,
  onInspectTask,
}: PayoutsAndReportsViewProps) {
  const [exporting, setExporting] = useState<'csv' | 'json' | null>(null);

  const totalReleased = payouts.reduce((sum, p) => sum + p.amountInr, 0);
  const escrowLocked = tasks
    .filter((t) => t.status !== 'approved_paid')
    .reduce((sum, t) => sum + t.payoutInr, 0);
  const readyForRelease = tasks
    .filter((t) => t.status === 'pending_verification')
    .reduce((sum, t) => sum + t.payoutInr, 0);

  const buildReportRows = () =>
    tasks.map((t) => ({
      taskId: t.id,
      title: t.title,
      siteName: t.siteName,
      worker: t.assignedToName,
      status: t.status,
      payoutInr: t.payoutInr,
      beforeCapturedAt: t.beforeCapturedAt || '',
      beforeDistanceMeters: t.beforeDistanceMeters ?? '',
      afterCapturedAt: t.afterCapturedAt || '',
      afterDistanceMeters: t.afterDistanceMeters ?? '',
      durationMinutes: t.durationMinutes ?? '',
      payoutTxRef: t.payoutTxRef || 'ESCROW_LOCKED',
      dueDate: t.dueDate,
    }));

  const handleExport = async (format: 'csv' | 'json') => {
    setExporting(format);
    try {
      await triggerServerReportExport(format, 'kaamproof-audit-report', buildReportRows());
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Escrow Summary & Export Toolbar */}
      <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f] flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-[#115e4d]" />
              Total Released Payouts
            </div>
            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#115e4d] mt-1">
              {formatInr(totalReleased)}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
              Pending Audit (Ready to Pay)
            </div>
            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#eb6a48] mt-1">
              {formatInr(readyForRelease)}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
              Locked in Field Escrow
            </div>
            <div className="font-serif-display text-3xl tabular-nums font-bold text-[#14261e] mt-1">
              {formatInr(escrowLocked)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleExport('csv')}
            className="inline-flex items-center gap-2 px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-white bg-[#14261e] hover:bg-[#1f3b2e] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting === 'csv' ? 'Exporting...' : 'Export CSV Report'}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleExport('json')}
            className="inline-flex items-center gap-2 px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#14261e] bg-white border border-[#ddd7ca] hover:border-[#14261e] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileJson className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#14261e] bg-white border border-[#ddd7ca] hover:border-[#14261e] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Audit Sheet
          </button>
        </div>
      </div>

      {/* Released Payouts Ledger */}
      <div className="bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#e5e0d5] flex items-center justify-between">
          <div>
            <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
              Verified Escrow Release Ledger
            </h3>
            <p className="text-xs text-[#5c665f]">
              Payouts unlocked strictly after Before &amp; After work photo approval
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#5c665f]">
            {payouts.length} transactions
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e5e0d5] bg-[#f7f4ee] font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                <th className="py-3 px-6">Tx Reference</th>
                <th className="py-3 px-4">Work Order</th>
                <th className="py-3 px-4">Worker</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-6 text-right">Released At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e0d5] text-xs">
              {payouts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5c665f]">
                    No payouts released yet. Approve a pending Before/After proof to disburse escrow.
                  </td>
                </tr>
              ) : (
                payouts.map((p) => {
                  const linkedTask = tasks.find((t) => t.id === p.taskId);
                  return (
                    <tr
                      key={p.id}
                      onClick={() => linkedTask && onInspectTask(linkedTask)}
                      className="hover:bg-white/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-6 font-mono font-semibold text-[#14261e]">
                        {p.txRef}
                      </td>
                      <td className="py-3.5 px-4 text-[#14261e] font-medium">{p.taskTitle}</td>
                      <td className="py-3.5 px-4 text-[#49554d]">{p.workerName}</td>
                      <td className="py-3.5 px-4 text-[#115e4d] font-medium">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Released
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#14261e]">
                        {formatInr(p.amountInr)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums text-[#5c665f]">
                        {formatTimestamp(p.createdAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
