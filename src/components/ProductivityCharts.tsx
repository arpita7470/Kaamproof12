import React, { useMemo, useState } from 'react';
import type { FieldTask, PayoutLedger, UserProfile, WorkerLocation } from '../types';
import { formatInr, timestampToMs } from '../utils/validation';

interface ProductivityChartsProps {
  tasks: FieldTask[];
  users: UserProfile[];
  payouts: PayoutLedger[];
  locations: WorkerLocation[];
}

export function ProductivityCharts({
  tasks,
  users,
  payouts,
  locations,
}: ProductivityChartsProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const dailySeries = useMemo(() => {
    const days: Array<{
      key: string;
      label: string;
      paid: number;
      pending: number;
      active: number;
    }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      days.push({ key, label, paid: 0, pending: 0, active: 0 });
    }

    for (const task of tasks) {
      const ms = timestampToMs(task.updatedAt) || Date.parse(task.dueDate || '') || Date.now();
      const dayKey = new Date(ms).toISOString().slice(0, 10);
      const target = days.find((d) => d.key === dayKey) || days[days.length - 1];
      if (task.status === 'approved_paid') target.paid += 1;
      else if (task.status === 'pending_verification') target.pending += 1;
      else target.active += 1;
    }
    return days;
  }, [tasks]);

  const maxBarTotal = Math.max(
    4,
    ...dailySeries.map((d) => d.paid + d.pending + d.active),
  );

  const leaderboard = useMemo(() => {
    const byWorker: Record<
      string,
      {
        uid: string;
        name: string;
        department: string;
        completed: number;
        pending: number;
        active: number;
        totalDurationMin: number;
        durationCount: number;
        onSiteProofs: number;
        totalProofs: number;
        paidInr: number;
        escrowInr: number;
        geofenceStatus: string;
      }
    > = {};

    for (const u of users) {
      byWorker[u.uid] = {
        uid: u.uid,
        name: u.displayName,
        department: u.department,
        completed: 0,
        pending: 0,
        active: 0,
        totalDurationMin: 0,
        durationCount: 0,
        onSiteProofs: 0,
        totalProofs: 0,
        paidInr: 0,
        escrowInr: 0,
        geofenceStatus: 'offline',
      };
    }

    for (const loc of locations) {
      if (byWorker[loc.uid]) {
        byWorker[loc.uid].geofenceStatus = loc.geofenceStatus;
      }
    }

    for (const t of tasks) {
      if (!byWorker[t.assignedToUid]) {
        byWorker[t.assignedToUid] = {
          uid: t.assignedToUid,
          name: t.assignedToName,
          department: 'Field Operations',
          completed: 0,
          pending: 0,
          active: 0,
          totalDurationMin: 0,
          durationCount: 0,
          onSiteProofs: 0,
          totalProofs: 0,
          paidInr: 0,
          escrowInr: 0,
          geofenceStatus: 'offline',
        };
      }
      const row = byWorker[t.assignedToUid];
      if (t.status === 'approved_paid') {
        row.completed += 1;
        row.paidInr += t.payoutInr;
      } else if (t.status === 'pending_verification') {
        row.pending += 1;
        row.escrowInr += t.payoutInr;
      } else {
        row.active += 1;
        row.escrowInr += t.payoutInr;
      }
      if (typeof t.durationMinutes === 'number' && t.durationMinutes > 0) {
        row.totalDurationMin += t.durationMinutes;
        row.durationCount += 1;
      }
      if (typeof t.afterDistanceMeters === 'number') {
        row.totalProofs += 1;
        if (t.afterDistanceMeters <= t.geofenceMeters) row.onSiteProofs += 1;
      } else if (typeof t.beforeDistanceMeters === 'number') {
        row.totalProofs += 1;
        if (t.beforeDistanceMeters <= t.geofenceMeters) row.onSiteProofs += 1;
      }
    }

    for (const p of payouts) {
      if (byWorker[p.workerUid] && byWorker[p.workerUid].paidInr === 0) {
        byWorker[p.workerUid].paidInr += p.amountInr;
      }
    }

    return Object.values(byWorker).sort(
      (a, b) => b.completed - a.completed || b.paidInr - a.paidInr,
    );
  }, [tasks, users, payouts, locations]);

  const statusBreakdown = useMemo(() => {
    const counts = {
      approved_paid: 0,
      pending_verification: 0,
      in_progress: 0,
      assigned: 0,
      rejected_reupload: 0,
    };
    for (const t of tasks) {
      counts[t.status] = (counts[t.status] || 0) + 1;
    }
    const total = Math.max(1, tasks.length);
    return { counts, total };
  }, [tasks]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Stacked 7-Day Throughput Chart */}
        <div className="lg:col-span-8 bg-[#fdfbf7] border border-[#e5e0d5] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
                7-Day Proof Throughput &amp; Velocity
              </h3>
              <p className="text-xs text-[#5c665f] mt-0.5">
                Daily work orders grouped by verification and payout stage
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#49554d]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#115e4d]" />
                Verified &amp; Paid
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#eb6a48]" />
                Pending Audit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#9b968a]" />
                In Field
              </span>
            </div>
          </div>

          <div className="relative h-56 flex items-end gap-3 pt-4 pb-2 border-b border-[#e5e0d5]">
            {dailySeries.map((day) => {
              const total = day.paid + day.pending + day.active;
              const paidPct = (day.paid / maxBarTotal) * 100;
              const pendingPct = (day.pending / maxBarTotal) * 100;
              const activePct = (day.active / maxBarTotal) * 100;
              const isHovered = hoveredDay === day.key;

              return (
                <div
                  key={day.key}
                  onMouseEnter={() => setHoveredDay(day.key)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="flex-1 h-full flex flex-col justify-end items-center gap-2 relative group"
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-10 bg-[#14261e] text-white text-[11px] font-mono tabular-nums px-2.5 py-1.5 whitespace-nowrap shadow-sm">
                      {day.label}: {day.paid} paid · {day.pending} audit · {day.active} field
                    </div>
                  )}
                  <div className="w-full max-w-[44px] h-full flex flex-col justify-end gap-0.5">
                    {day.active > 0 && (
                      <div
                        style={{ height: `${Math.max(8, activePct)}%` }}
                        className="w-full bg-[#9b968a] transition-opacity group-hover:opacity-90"
                      />
                    )}
                    {day.pending > 0 && (
                      <div
                        style={{ height: `${Math.max(8, pendingPct)}%` }}
                        className="w-full bg-[#eb6a48] transition-opacity group-hover:opacity-90"
                      />
                    )}
                    {day.paid > 0 && (
                      <div
                        style={{ height: `${Math.max(8, paidPct)}%` }}
                        className="w-full bg-[#115e4d] transition-opacity group-hover:opacity-90"
                      />
                    )}
                    {total === 0 && <div className="w-full h-1 bg-[#ebe7dd]" />}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            {dailySeries.map((day) => (
              <div
                key={day.key}
                className="flex-1 text-center text-[11px] font-mono tabular-nums text-[#5c665f]"
              >
                {day.label}
              </div>
            ))}
          </div>
        </div>

        {/* Verification Pipeline Breakdown */}
        <div className="lg:col-span-4 bg-[#fdfbf7] border border-[#e5e0d5] p-6 space-y-5">
          <div>
            <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
              Proof-to-Pay Funnel
            </h3>
            <p className="text-xs text-[#5c665f] mt-0.5">
              Escrow release depends on Before &amp; After photo audit
            </p>
          </div>

          <div className="space-y-4">
            {[
              {
                label: 'Verified & Paid',
                count: statusBreakdown.counts.approved_paid,
                barClass: 'bg-[#115e4d]',
              },
              {
                label: 'Pending Photo Audit',
                count: statusBreakdown.counts.pending_verification,
                barClass: 'bg-[#eb6a48]',
              },
              {
                label: 'In Progress (Before Uploaded)',
                count: statusBreakdown.counts.in_progress,
                barClass: 'bg-[#1d8a7e]',
              },
              {
                label: 'Assigned / Awaiting GPS Check-In',
                count: statusBreakdown.counts.assigned,
                barClass: 'bg-[#9b968a]',
              },
              {
                label: 'Rejected (Re-Upload Required)',
                count: statusBreakdown.counts.rejected_reupload,
                barClass: 'bg-[#c44d34]',
              },
            ].map((item) => {
              const pct = Math.round((item.count / statusBreakdown.total) * 100);
              return (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#49554d] font-medium">{item.label}</span>
                    <span className="font-mono tabular-nums text-[#14261e] font-semibold">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#ebe7dd] overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full ${item.barClass} transition-all duration-300`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Worker Productivity & Payout Leaderboard */}
      <div className="bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#e5e0d5] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
              Field Workforce Productivity &amp; GPS Compliance
            </h3>
            <p className="text-xs text-[#5c665f]">
              Turnaround speed, on-site geofence accuracy, locked escrow, and released earnings
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#5c665f]">
            {leaderboard.length} personnel tracked
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e5e0d5] bg-[#f7f4ee] font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                <th className="py-3 px-6">Worker &amp; Department</th>
                <th className="py-3 px-4">Live GPS State</th>
                <th className="py-3 px-4 text-right">Completed</th>
                <th className="py-3 px-4 text-right">Pending Audit</th>
                <th className="py-3 px-4 text-right">Avg Turnaround</th>
                <th className="py-3 px-4 text-right">On-Site GPS %</th>
                <th className="py-3 px-4 text-right">Escrow Locked</th>
                <th className="py-3 px-6 text-right">Paid Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e0d5] text-sm">
              {leaderboard.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-[#5c665f]">
                    No workforce activity recorded yet.
                  </td>
                </tr>
              ) : (
                leaderboard.map((w) => {
                  const avgMin =
                    w.durationCount > 0 ? Math.round(w.totalDurationMin / w.durationCount) : null;
                  const gpsPct =
                    w.totalProofs > 0 ? Math.round((w.onSiteProofs / w.totalProofs) * 100) : null;
                  const statusColor =
                    w.geofenceStatus === 'on_site'
                      ? 'text-[#115e4d]'
                      : w.geofenceStatus === 'out_of_zone'
                        ? 'text-[#c44d34]'
                        : w.geofenceStatus === 'en_route'
                          ? 'text-[#eb6a48]'
                          : 'text-[#5c665f]';
                  const statusLabel =
                    w.geofenceStatus === 'on_site'
                      ? 'On-Site Verified'
                      : w.geofenceStatus === 'out_of_zone'
                        ? 'Out of Zone'
                        : w.geofenceStatus === 'en_route'
                          ? 'En Route'
                          : 'No Recent Ping';

                  return (
                    <tr key={w.uid} className="hover:bg-white/70 transition-colors">
                      <td className="py-3.5 px-6">
                        <div className="font-semibold text-[#14261e]">{w.name}</div>
                        <div className="text-xs text-[#5c665f]">{w.department}</div>
                      </td>
                      <td className={`py-3.5 px-4 text-xs font-medium ${statusColor}`}>
                        {statusLabel}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#14261e]">
                        {w.completed}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#eb6a48]">
                        {w.pending}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#49554d]">
                        {avgMin !== null ? `${avgMin}m` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#49554d]">
                        {gpsPct !== null ? `${gpsPct}%` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#5c665f]">
                        {formatInr(w.escrowInr)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums font-semibold text-[#115e4d]">
                        {formatInr(w.paidInr)}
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
