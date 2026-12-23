import React, { useState } from 'react';
import { Bell, Check } from 'lucide-react';
import type { FieldTask, NotificationItem } from '../types';
import { markNotificationRead } from '../services/kaamproofService';
import { formatTimestamp } from '../utils/validation';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  tasks: FieldTask[];
  onInspectTask: (task: FieldTask) => void;
}

export function NotificationsView({
  notifications,
  tasks,
  onInspectTask,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const filtered = notifications.filter((n) => (filter === 'unread' ? !n.read : true));

  const categoryColor = (cat: NotificationItem['category']) => {
    switch (cat) {
      case 'payout_released':
        return 'text-[#115e4d]';
      case 'gps_alert':
      case 'proof_rejected':
        return 'text-[#c44d34]';
      case 'proof_submitted':
        return 'text-[#eb6a48]';
      default:
        return 'text-[#1d8a7e]';
    }
  };

  return (
    <div className="bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden">
      <div className="px-6 py-4 border-b border-[#e5e0d5] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#115e4d]" />
          <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
            Automated Workflow Notifications
          </h3>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#f7f4ee] border border-[#e5e0d5]">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1 font-mono text-[11px] uppercase tracking-wider cursor-pointer ${
              filter === 'all' ? 'bg-[#14261e] text-white font-semibold' : 'text-[#5c665f]'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`px-3 py-1 font-mono text-[11px] uppercase tracking-wider cursor-pointer ${
              filter === 'unread' ? 'bg-[#14261e] text-white font-semibold' : 'text-[#5c665f]'
            }`}
          >
            Unread ({notifications.filter((n) => !n.read).length})
          </button>
        </div>
      </div>

      <div className="divide-y divide-[#e5e0d5]">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#5c665f]">
            No notifications in this view.
          </div>
        ) : (
          filtered.map((n) => {
            const linkedTask = n.taskId ? tasks.find((t) => t.id === n.taskId) : undefined;
            return (
              <div
                key={n.id}
                className={`p-5 flex flex-wrap items-start justify-between gap-4 ${
                  n.read ? 'bg-[#fdfbf7]' : 'bg-white'
                }`}
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="font-mono text-[10px] uppercase tracking-wider flex items-center gap-2">
                    <span className={`font-semibold ${categoryColor(n.category)}`}>
                      {n.category.replace(/_/g, ' ')}
                    </span>
                    <span aria-hidden="true" className="text-[#d5cfc2]">
                      ·
                    </span>
                    <span className="text-[#5c665f]">{formatTimestamp(n.createdAt)}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#14261e]">{n.title}</div>
                  <p className="text-xs text-[#49554d] leading-relaxed">{n.message}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {linkedTask && (
                    <button
                      type="button"
                      onClick={() => onInspectTask(linkedTask)}
                      className="px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#14261e] bg-white border border-[#ddd7ca] hover:border-[#14261e] cursor-pointer"
                    >
                      Open Task
                    </button>
                  )}
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(n.id)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#115e4d] bg-[#edf7f4] border border-[#b7dfd4] hover:bg-[#dff1eb] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
