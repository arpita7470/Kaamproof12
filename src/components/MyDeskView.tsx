import React from 'react';
import { Camera, CheckCircle2, Clock, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { FieldTask } from '../types';
import { formatInr } from '../utils/validation';

interface MyDeskViewProps {
  onInspectTask: (task: FieldTask) => void;
  onBrowsePros: () => void;
  onOpenSignIn?: () => void;
}

export function MyDeskView({ onInspectTask, onBrowsePros, onOpenSignIn }: MyDeskViewProps) {
  const { user, tasks } = useAuth();

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-5">
        <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#5c665f]">
          My Desk
        </p>
        <h1 className="font-serif-display text-4xl font-bold text-[#14261e]">
          Track your booked pros and verify Before &amp; After proof.
        </h1>
        <p className="text-sm text-[#49554d] max-w-lg mx-auto">
          Sign in with your email and password to view your booked services, live worker arrival
          coordinates, and completed photo checklists.
        </p>
        <div className="flex items-center justify-center gap-4 pt-2">
          {onOpenSignIn && (
            <button
              type="button"
              onClick={onOpenSignIn}
              className="px-6 py-3 bg-[#14261e] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
            >
              Sign In
            </button>
          )}
          <button
            type="button"
            onClick={onBrowsePros}
            className="px-6 py-3 border border-[#14261e] text-[#14261e] font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
          >
            Browse Pros
          </button>
        </div>
      </div>
    );
  }

  const myBookings = tasks.filter((t) => t.createdByUid === user.uid);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#e5e0d5]">
        <div className="space-y-1">
          <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#5c665f]">
            My Desk · Active Bookings
          </p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
            Your scheduled work &amp; proof log
          </h1>
        </div>

        <button
          type="button"
          onClick={onBrowsePros}
          className="px-5 py-2.5 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
        >
          Book Another Pro
        </button>
      </div>

      {myBookings.length === 0 ? (
        <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-10 text-center space-y-3">
          <Camera className="w-7 h-7 text-[#8b877d] mx-auto" />
          <div className="text-base font-semibold text-[#14261e]">No bookings created yet</div>
          <p className="text-xs text-[#5c665f]">
            Visit Find a Pro to book a verified specialist with escrow-backed Before &amp; After
            photo proof.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {myBookings.map((task) => (
            <div
              key={task.id}
              className="bg-[#fdfbf7] border border-[#e5e0d5] p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-[#5c665f]">
                  <span>
                    {task.siteName} · {task.assignedToName}
                  </span>
                  <span className="font-bold text-[#14261e]">{formatInr(task.payoutInr)}</span>
                </div>
                <h3 className="font-serif-display text-xl font-bold text-[#14261e]">
                  {task.title}
                </h3>
                <div className="text-xs text-[#115e4d] font-medium flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {task.siteAddress}
                  </span>
                  {task.durationMinutes && (
                    <span className="inline-flex items-center gap-1 text-[#5c665f]">
                      <Clock className="w-3.5 h-3.5" />
                      {task.durationMinutes}m
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#e5e0d5]">
                <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#14261e] flex items-center gap-1.5">
                  {task.status === 'approved_paid' && (
                    <CheckCircle2 className="w-4 h-4 text-[#115e4d]" />
                  )}
                  {task.status.replace(/_/g, ' ')}
                </span>
                <button
                  type="button"
                  onClick={() => onInspectTask(task)}
                  className="px-4 py-2 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
                >
                  See Before &amp; After
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
