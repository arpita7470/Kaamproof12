import React, { useMemo, useState } from 'react';
import { Camera, CheckCircle2, Clock, MapPin, Search } from 'lucide-react';
import type { FieldTask, TaskStatus, UserRole } from '../types';
import { formatInr } from '../utils/validation';

interface TasksBoardViewProps {
  tasks: FieldTask[];
  effectiveRole: UserRole;
  onInspectTask: (task: FieldTask) => void;
}

const STATUS_TABS: Array<{ id: 'all' | TaskStatus; label: string }> = [
  { id: 'all', label: 'All Tasks' },
  { id: 'pending_verification', label: 'Pending Audit' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'assigned', label: 'Assigned' },
  { id: 'rejected_reupload', label: 'Re-Upload' },
  { id: 'approved_paid', label: 'Paid' },
];

export function TasksBoardView({
  tasks,
  effectiveRole,
  onInspectTask,
}: TasksBoardViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.siteName.toLowerCase().includes(q) ||
        t.assignedToName.toLowerCase().includes(q)
      );
    });
  }, [tasks, statusFilter, search]);

  const statusText = (s: TaskStatus) => {
    switch (s) {
      case 'approved_paid':
        return { label: 'Verified & Paid', color: 'text-[#115e4d]' };
      case 'pending_verification':
        return { label: 'Pending Photo Audit', color: 'text-[#eb6a48]' };
      case 'in_progress':
        return { label: 'Before Photo Uploaded', color: 'text-[#1d8a7e]' };
      case 'rejected_reupload':
        return { label: 'Re-Upload Required', color: 'text-[#c44d34]' };
      default:
        return { label: 'Assigned · Awaiting Check-In', color: 'text-[#5c665f]' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter & Search Toolbar */}
      <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#f7f4ee] border border-[#e5e0d5]">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#14261e] text-white font-semibold'
                  : 'text-[#5c665f] hover:text-[#14261e]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 max-w-xs">
          <Search className="w-4 h-4 text-[#115e4d] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search task, site, or worker..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e] focus:outline-none focus:border-[#14261e]"
          />
        </div>
      </div>

      {/* Tasks List */}
      {filtered.length === 0 ? (
        <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-10 text-center space-y-2">
          <Camera className="w-7 h-7 text-[#8b877d] mx-auto" />
          <div className="text-sm font-semibold text-[#14261e]">No matching work orders</div>
          <p className="text-xs text-[#5c665f]">
            Adjust your filter or dispatch a new task from the Admin Control portal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((task) => {
            const st = statusText(task.status);
            const actionLabel =
              effectiveRole === 'worker' ||
              task.status === 'assigned' ||
              task.status === 'in_progress' ||
              task.status === 'rejected_reupload'
                ? task.status === 'approved_paid'
                  ? 'View Verified Proof'
                  : 'Upload Before / After Proof'
                : task.status === 'pending_verification'
                  ? 'Audit Proof & Release Pay'
                  : 'Inspect Work Order';

            return (
              <div
                key={task.id}
                className="kp-card-hover bg-[#fdfbf7] border border-[#e5e0d5] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-[#5c665f] flex flex-wrap items-center gap-1.5">
                        <span>{task.siteName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.assignedToName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">Due {task.dueDate}</span>
                      </div>
                      <h4 className="font-serif-display text-lg font-bold text-[#14261e] leading-snug">
                        {task.title}
                      </h4>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-mono tabular-nums font-bold text-[#14261e]">
                        {formatInr(task.payoutInr)}
                      </div>
                      <div className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${st.color}`}>
                        {st.label}
                      </div>
                    </div>
                  </div>

                  {task.description && (
                    <p className="text-xs text-[#49554d] line-clamp-2 leading-relaxed">
                      {task.description}
                    </p>
                  )}

                  {/* Before / After Photo Proof Status Strip */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="border border-[#e5e0d5] p-2.5 bg-white flex items-center gap-2.5">
                      {task.beforePhotoUrl ? (
                        <img
                          src={task.beforePhotoUrl}
                          alt="Before thumbnail"
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 object-cover border border-[#e5e0d5] shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 border border-dashed border-[#d5cfc2] flex items-center justify-center shrink-0">
                          <Camera className="w-4 h-4 text-[#8b877d]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[#14261e]">Before Photo</div>
                        <div className="text-[11px] text-[#5c665f] truncate">
                          {task.beforePhotoUrl ? 'Captured & GPS tagged' : 'Required'}
                        </div>
                      </div>
                    </div>

                    <div className="border border-[#e5e0d5] p-2.5 bg-white flex items-center gap-2.5">
                      {task.afterPhotoUrl ? (
                        <img
                          src={task.afterPhotoUrl}
                          alt="After thumbnail"
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 object-cover border border-[#e5e0d5] shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 border border-dashed border-[#d5cfc2] flex items-center justify-center shrink-0">
                          <Camera className="w-4 h-4 text-[#8b877d]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[#14261e]">After Photo</div>
                        <div className="text-[11px] text-[#5c665f] truncate">
                          {task.afterPhotoUrl ? 'Submitted' : 'Unlocks payout'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#e5e0d5] flex items-center justify-between gap-3">
                  <div className="text-[11px] font-mono text-[#5c665f] flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#115e4d]" />
                      ±{task.geofenceMeters}m
                    </span>
                    {task.durationMinutes ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#5c665f]" />
                        {task.durationMinutes}m
                      </span>
                    ) : null}
                    {task.payoutTxRef ? (
                      <span className="inline-flex items-center gap-1 text-[#115e4d] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {task.payoutTxRef}
                      </span>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectTask(task)}
                    className={`px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      task.status === 'pending_verification' && effectiveRole !== 'worker'
                        ? 'bg-[#eb6a48] hover:bg-[#d95836] text-white'
                        : 'bg-[#14261e] hover:bg-[#1f3b2e] text-white'
                    }`}
                  >
                    {actionLabel}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
