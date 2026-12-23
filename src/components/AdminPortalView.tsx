import React, { useMemo, useState } from 'react';
import {
  Activity,
  BellRing,
  CheckCircle2,
  Crosshair,
  Download,
  Eye,
  FileJson,
  Plus,
  Printer,
  Search,
  Shield,
  ToggleLeft,
  ToggleRight,
  Trash2,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  AutomationRule,
  FieldTask,
  PayoutLedger,
  ProCategory,
  TaskPriority,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  WorkerReview,
  WorkerShowcaseProfile,
} from '../types';
import {
  adminOnboardWorker,
  adminSetWorkerAvailability,
  adminToggleWorkerVerified,
  adminUpdateUserRole,
  createFieldTask,
  deleteFieldTask,
  fetchUserPrivateInfo,
  triggerServerReportExport,
  updateAutomationRule,
} from '../services/kaamproofService';
import { formatInr, getBrowserCoordinates } from '../utils/validation';

interface AdminPortalViewProps {
  adminUid: string;
  users: UserProfile[];
  tasks: FieldTask[];
  payouts?: PayoutLedger[];
  reviews?: WorkerReview[];
  automationRules: AutomationRule[];
  showcasePros?: WorkerShowcaseProfile[];
  onInspectTask: (task: FieldTask) => void;
}

const PRESET_SITES = [
  {
    name: 'Sushant Lok Phase I',
    address: 'Block B, Sushant Lok, Gurugram',
    lat: 28.464,
    lng: 77.082,
  },
  {
    name: 'CyberHub Rooftop Array B',
    address: 'DLF CyberCity Phase II, Gurugram',
    lat: 28.495,
    lng: 77.0894,
  },
  {
    name: 'Sector 56 Service Hub',
    address: 'Plot 18, Sector 56, Gurugram',
    lat: 28.4258,
    lng: 77.1011,
  },
];

interface WorkerSummaryRow {
  uid: string;
  displayName: string;
  category: ProCategory;
  specialty: string;
  area: string;
  role: UserRole;
  hourlyRateInr: number;
  available: boolean;
  verified: boolean;
  active: boolean;
  assignedCount: number;
  completedCount: number;
  pendingAuditCount: number;
  totalMinutesWorked: number;
  totalEarnedInr: number;
  escrowPendingInr: number;
  rating: number;
  showcasePro: WorkerShowcaseProfile;
  completedTasks: FieldTask[];
}

export function AdminPortalView({
  adminUid,
  users,
  tasks,
  payouts = [],
  reviews = [],
  automationRules,
  showcasePros = [],
  onInspectTask,
}: AdminPortalViewProps) {
  const [activeTab, setActiveTab] = useState<'workforce' | 'dispatch' | 'roles' | 'automation'>(
    'workforce',
  );
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [workforceSearch, setWorkforceSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'offline' | 'earned'>('all');
  const [expandedWorkerUid, setExpandedWorkerUid] = useState<string | null>(null);
  const [exportingType, setExportingType] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Dispatch Task State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Cooling');
  const [siteName, setSiteName] = useState(PRESET_SITES[0].name);
  const [siteAddress, setSiteAddress] = useState(PRESET_SITES[0].address);
  const [targetLat, setTargetLat] = useState(String(PRESET_SITES[0].lat));
  const [targetLng, setTargetLng] = useState(String(PRESET_SITES[0].lng));
  const [geofenceMeters, setGeofenceMeters] = useState('250');
  const [assignedToUid, setAssignedToUid] = useState(
    showcasePros[0]?.uid || users[0]?.uid || adminUid,
  );
  const [priority, setPriority] = useState<TaskPriority>('high');
  const [payoutInr, setPayoutInr] = useState('1800');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [submittingTask, setSubmittingTask] = useState(false);

  // Onboard User/Worker State
  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerDept, setNewWorkerDept] = useState('AC & Split Panel Service');
  const [newWorkerCategory, setNewWorkerCategory] = useState<ProCategory>('Cooling');
  const [newWorkerArea, setNewWorkerArea] = useState('Sushant Lok, Gurugram');
  const [newWorkerRole, setNewWorkerRole] = useState<UserRole>('worker');
  const [newWorkerRate, setNewWorkerRate] = useState('500');
  const [newWorkerEmail, setNewWorkerEmail] = useState('');
  const [newWorkerPhone, setNewWorkerPhone] = useState('');
  const [newWorkerUpi, setNewWorkerUpi] = useState('');
  const [privateInfoCache, setPrivateInfoCache] = useState<Record<string, UserPrivateInfo | null>>(
    {},
  );

  // Combined Worker / Pro Analytics & Availability Ledger
  const workforceRows = useMemo<WorkerSummaryRow[]>(() => {
    const map: Record<string, WorkerSummaryRow> = {};

    // Seed from showcasePros first (all directory specialists)
    for (const pro of showcasePros) {
      map[pro.uid] = {
        uid: pro.uid,
        displayName: pro.displayName,
        category: pro.category,
        specialty: pro.specialty,
        area: pro.area,
        role: 'worker',
        hourlyRateInr: pro.hourlyRateInr,
        available: pro.available,
        verified: pro.verified,
        active: true,
        assignedCount: 0,
        completedCount: 0,
        pendingAuditCount: 0,
        totalMinutesWorked: 0,
        totalEarnedInr: 0,
        escrowPendingInr: 0,
        rating: pro.rating,
        showcasePro: pro,
        completedTasks: [],
      };
    }

    // Merge operational user accounts (excluding pure customers unless they did tasks)
    for (const u of users) {
      if (u.role === 'customer') continue;
      if (map[u.uid]) {
        map[u.uid].role = u.role;
        map[u.uid].active = u.active;
        map[u.uid].hourlyRateInr = u.hourlyRateInr || map[u.uid].hourlyRateInr;
      } else {
        const cleanName = u.displayName || 'Field Member';
        const parts = cleanName.split(/\s+/).filter(Boolean);
        const initials =
          parts.length >= 2
            ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
            : cleanName.slice(0, 2).toUpperCase();
        map[u.uid] = {
          uid: u.uid,
          displayName: cleanName,
          category: 'Repairs',
          specialty: u.department || 'Field Operations',
          area: 'Gurugram',
          role: u.role,
          hourlyRateInr: u.hourlyRateInr,
          available: u.active,
          verified: true,
          active: u.active,
          assignedCount: 0,
          completedCount: 0,
          pendingAuditCount: 0,
          totalMinutesWorked: 0,
          totalEarnedInr: 0,
          escrowPendingInr: 0,
          rating: 4.9,
          showcasePro: {
            uid: u.uid,
            displayName: cleanName,
            initials,
            category: 'Repairs',
            specialty: u.department || 'Field Operations',
            area: 'Gurugram',
            bio: 'Registered KaamProof field member.',
            hourlyRateInr: u.hourlyRateInr,
            rating: 4.9,
            reviewsCount: 1,
            available: u.active,
            verified: true,
            avatarBg: u.avatarColor || '#1d8a7e',
          },
          completedTasks: [],
        };
      }
    }

    // Aggregate tasks per worker
    for (const t of tasks) {
      const row = map[t.assignedToUid];
      if (!row) continue;
      row.assignedCount += 1;
      row.totalMinutesWorked += t.durationMinutes || 0;
      if (t.status === 'approved_paid') {
        row.completedCount += 1;
        row.totalEarnedInr += t.payoutInr;
        row.completedTasks.push(t);
      } else {
        row.escrowPendingInr += t.payoutInr;
        if (t.status === 'pending_verification') {
          row.pendingAuditCount += 1;
        }
      }
    }

    // Include any payout ledger credits not already counted by task
    const paidTaskIds = new Set(tasks.filter((t) => t.status === 'approved_paid').map((t) => t.id));
    for (const p of payouts) {
      const row = map[p.workerUid];
      if (row && !paidTaskIds.has(p.taskId)) {
        row.totalEarnedInr += p.amountInr;
        row.completedCount += 1;
      }
    }

    // Apply live review rating overrides
    for (const row of Object.values(map)) {
      const wRevs = reviews.filter((r) => r.workerUid === row.uid);
      if (wRevs.length > 0) {
        const avg = wRevs.reduce((s, r) => s + r.rating, 0) / wRevs.length;
        row.rating = Number(avg.toFixed(1));
      }
    }

    return Object.values(map).sort((a, b) => {
      if (b.totalEarnedInr !== a.totalEarnedInr) return b.totalEarnedInr - a.totalEarnedInr;
      if (a.available !== b.available) return a.available ? -1 : 1;
      return a.displayName.localeCompare(b.displayName);
    });
  }, [showcasePros, users, tasks, payouts, reviews]);

  const filteredWorkforce = useMemo(() => {
    const q = workforceSearch.trim().toLowerCase();
    return workforceRows.filter((w) => {
      if (availabilityFilter === 'available' && !w.available) return false;
      if (availabilityFilter === 'offline' && w.available) return false;
      if (availabilityFilter === 'earned' && w.totalEarnedInr <= 0 && w.completedCount <= 0) {
        return false;
      }
      if (!q) return true;
      return (
        w.displayName.toLowerCase().includes(q) ||
        w.specialty.toLowerCase().includes(q) ||
        w.area.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q)
      );
    });
  }, [workforceRows, workforceSearch, availabilityFilter]);

  const summaryStats = useMemo(() => {
    const availableCount = workforceRows.filter((w) => w.available).length;
    const totalPaidCount = workforceRows.reduce((s, w) => s + w.completedCount, 0);
    const totalEarnedAll = workforceRows.reduce((s, w) => s + w.totalEarnedInr, 0);
    const totalEscrowAll = workforceRows.reduce((s, w) => s + w.escrowPendingInr, 0);
    const customerCount = users.filter((u) => u.role === 'customer').length;
    return {
      totalPros: workforceRows.length,
      availableCount,
      offlineCount: workforceRows.length - availableCount,
      totalPaidCount,
      totalEarnedAll,
      totalEscrowAll,
      customerCount,
    };
  }, [workforceRows, users]);

  // Combined assignable pros list for Dispatch tab
  const assignableRoster = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ uid: string; label: string; displayName: string }> = [];
    for (const u of users) {
      if (u.role === 'customer') continue;
      seen.add(u.uid);
      list.push({
        uid: u.uid,
        displayName: u.displayName,
        label: `${u.displayName} (${u.role})`,
      });
    }
    for (const p of showcasePros) {
      if (seen.has(p.uid)) continue;
      seen.add(p.uid);
      list.push({
        uid: p.uid,
        displayName: p.displayName,
        label: `${p.displayName} (${p.specialty} · ${p.available ? 'Available' : 'Offline'})`,
      });
    }
    return list;
  }, [users, showcasePros]);

  const handleToggleAvailability = async (row: WorkerSummaryRow) => {
    setFeedback(null);
    setBusyUid(row.uid);
    try {
      await adminSetWorkerAvailability(row.showcasePro, !row.available);
      setFeedback({
        type: 'ok',
        text: `${row.displayName} is now marked as ${!row.available ? 'Available' : 'Offline'} across Find a Pro & Admin Control.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update worker availability.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleVerified = async (row: WorkerSummaryRow) => {
    setFeedback(null);
    setBusyUid(row.uid);
    try {
      await adminToggleWorkerVerified(row.showcasePro, !row.verified);
      setFeedback({
        type: 'ok',
        text: `${row.displayName} badge updated to ${!row.verified ? 'Verified Pro' : 'Pending Verification'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update verification badge.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleGenerateReport = async (
    reportKind: 'earnings' | 'availability' | 'tasks',
    format: 'csv' | 'json',
  ) => {
    const key = `${reportKind}_${format}`;
    setExportingType(key);
    setFeedback(null);
    try {
      if (reportKind === 'earnings') {
        const rows = filteredWorkforce.map((w) => ({
          workerUid: w.uid,
          workerName: w.displayName,
          category: w.category,
          specialty: w.specialty,
          area: w.area,
          availabilityStatus: w.available ? 'Available' : 'Offline',
          verifiedStatus: w.verified ? 'Verified' : 'Pending',
          hourlyRateInr: w.hourlyRateInr,
          assignedJobs: w.assignedCount,
          completedAndPaidJobs: w.completedCount,
          pendingPhotoAuditJobs: w.pendingAuditCount,
          totalMinutesWorked: w.totalMinutesWorked,
          totalPaisaEarnedInr: w.totalEarnedInr,
          escrowPendingInr: w.escrowPendingInr,
          averageRating: w.rating,
        }));
        await triggerServerReportExport(format, 'kaamproof-worker-earnings', rows);
      } else if (reportKind === 'availability') {
        const rows = workforceRows.map((w) => ({
          workerUid: w.uid,
          workerName: w.displayName,
          availability: w.available ? 'Available' : 'Offline',
          accountActive: w.active ? 'Active' : 'Suspended',
          verified: w.verified ? 'Verified' : 'Pending',
          tradeCategory: w.category,
          specialty: w.specialty,
          serviceArea: w.area,
          hourlyRateInr: w.hourlyRateInr,
        }));
        await triggerServerReportExport(format, 'kaamproof-availability-roster', rows);
      } else {
        const rows = tasks.map((t) => ({
          taskId: t.id,
          title: t.title,
          siteName: t.siteName,
          workerName: t.assignedToName,
          status: t.status,
          payoutInr: t.payoutInr,
          durationMinutes: t.durationMinutes ?? 0,
          beforePhotoAttached: Boolean(t.beforePhotoUrl),
          afterPhotoAttached: Boolean(t.afterPhotoUrl),
          payoutTxRef: t.payoutTxRef || 'ESCROW_LOCKED',
          dueDate: t.dueDate,
        }));
        await triggerServerReportExport(format, 'kaamproof-work-orders-audit', rows);
      }
      setFeedback({
        type: 'ok',
        text: `Generated and downloaded ${reportKind.toUpperCase()} report in ${format.toUpperCase()} format.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to generate report.',
      });
    } finally {
      setExportingType(null);
    }
  };

  const handleUseMyLocationForSite = async () => {
    setFeedback(null);
    try {
      const coords = await getBrowserCoordinates();
      setTargetLat(String(coords.lat));
      setTargetLng(String(coords.lng));
      setSiteName('Current GPS Test Site');
      setSiteAddress(`Captured GPS (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
      setFeedback({ type: 'ok', text: 'Site coordinates populated from your current GPS fix.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to fetch GPS.',
      });
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmittingTask(true);
    try {
      const targetEntry = assignableRoster.find((r) => r.uid === assignedToUid) || assignableRoster[0];
      await createFieldTask({
        title,
        description,
        category,
        siteName,
        siteAddress,
        targetLat: Number(targetLat) || 28.4595,
        targetLng: Number(targetLng) || 77.0266,
        geofenceMeters: Number(geofenceMeters) || 250,
        assignedToUid: targetEntry?.uid || adminUid,
        assignedToName: targetEntry?.displayName || 'Field Worker',
        createdByUid: adminUid,
        priority,
        payoutInr: Number(payoutInr) || 1000,
        dueDate,
      });
      setTitle('');
      setDescription('');
      setFeedback({
        type: 'ok',
        text: `Work order dispatched to ${targetEntry?.displayName || 'worker'} and notification sent.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to create task.',
      });
    } finally {
      setSubmittingTask(false);
    }
  };

  const handleOnboardWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await adminOnboardWorker({
        displayName: newWorkerName,
        department: newWorkerDept,
        role: newWorkerRole,
        hourlyRateInr: Number(newWorkerRate) || 450,
        email: newWorkerEmail,
        phone: newWorkerPhone,
        upiId: newWorkerUpi,
        adminUid,
        category: newWorkerCategory,
        area: newWorkerArea,
      });
      setNewWorkerName('');
      setNewWorkerEmail('');
      setNewWorkerPhone('');
      setNewWorkerUpi('');
      setFeedback({
        type: 'ok',
        text: `${newWorkerRole === 'customer' ? 'Customer' : 'Personnel'} account created with isolated PII vault.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to onboard account.',
      });
    }
  };

  const handleRevealPii = async (uid: string) => {
    try {
      const info = await fetchUserPrivateInfo(uid);
      setPrivateInfoCache((prev) => ({ ...prev, [uid]: info }));
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to fetch private info.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#fdfbf7] border border-[#e5e0d5]">
          {[
            { id: 'workforce', label: 'Availability, Work & Earnings', icon: Activity },
            { id: 'dispatch', label: 'Task Dispatch & Control', icon: Plus },
            { id: 'roles', label: 'Users, Customers & RBAC', icon: Users },
            { id: 'automation', label: 'Automated Alert Rules', icon: BellRing },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`inline-flex items-center gap-2 px-4 py-2 font-mono text-[11px] uppercase tracking-wider font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-[#14261e] text-white' : 'text-[#5c665f] hover:text-[#14261e]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          className={`text-xs px-4 py-3 border no-print ${
            feedback.type === 'ok'
              ? 'bg-[#edf7f4] border-[#b7dfd4] text-[#115e4d]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: WORKFORCE AVAILABILITY, WORK LOG & EARNINGS + REPORT GENERATION */}
      {activeTab === 'workforce' && (
        <div className="space-y-6">
          {/* Top 5 Executive Control KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 border border-[#e5e0d5] bg-[#fdfbf7] divide-y sm:divide-y-0 sm:divide-x divide-[#e5e0d5]">
            <div className="p-5 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                Available Now
              </div>
              <div className="font-serif-display text-3xl font-bold text-[#115e4d] tabular-nums">
                {summaryStats.availableCount}
                <span className="text-sm font-mono font-normal text-[#5c665f]">
                  /{summaryStats.totalPros}
                </span>
              </div>
              <div className="text-[11px] text-[#5c665f]">
                {summaryStats.offlineCount} marked offline
              </div>
            </div>

            <div className="p-5 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                Completed &amp; Paid Jobs
              </div>
              <div className="font-serif-display text-3xl font-bold text-[#14261e] tabular-nums">
                {summaryStats.totalPaidCount}
              </div>
              <div className="text-[11px] text-[#5c665f]">{tasks.length} total orders</div>
            </div>

            <div className="p-5 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f] flex items-center gap-1">
                <Wallet className="w-3 h-3 text-[#115e4d]" />
                Total Paisa Paid
              </div>
              <div className="font-serif-display text-3xl font-bold text-[#115e4d] tabular-nums">
                {formatInr(summaryStats.totalEarnedAll)}
              </div>
              <div className="text-[11px] text-[#5c665f]">Verified proof payouts</div>
            </div>

            <div className="p-5 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                Pending Escrow
              </div>
              <div className="font-serif-display text-3xl font-bold text-[#eb6a48] tabular-nums">
                {formatInr(summaryStats.totalEscrowAll)}
              </div>
              <div className="text-[11px] text-[#5c665f]">Awaiting audit release</div>
            </div>

            <div className="p-5 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                Customers Signed Up
              </div>
              <div className="font-serif-display text-3xl font-bold text-[#14261e] tabular-nums">
                {summaryStats.customerCount}
              </div>
              <div className="text-[11px] text-[#5c665f]">{users.length} total accounts</div>
            </div>
          </div>

          {/* Dedicated Report Generator Strip */}
          <div className="bg-[#14261e] text-white p-5 flex flex-wrap items-center justify-between gap-4 no-print">
            <div className="space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#b4d6cd] font-semibold">
                Admin Report Generator
              </div>
              <div className="text-sm font-medium text-white">
                Generate instant reports for Worker Availability, Who Worked, and Total Money Earned
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exportingType !== null}
                onClick={() => void handleGenerateReport('earnings', 'csv')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {exportingType === 'earnings_csv' ? 'Exporting...' : 'Work & Earnings CSV'}
              </button>

              <button
                type="button"
                disabled={exportingType !== null}
                onClick={() => void handleGenerateReport('availability', 'csv')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#115e4d] hover:bg-[#0d4a3c] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Availability Roster CSV
              </button>

              <button
                type="button"
                disabled={exportingType !== null}
                onClick={() => void handleGenerateReport('tasks', 'json')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5" />
                Audit JSON
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-[#14261e] hover:bg-[#f7f4ee] font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Report
              </button>
            </div>
          </div>

          {/* Availability & Worker Earnings Master Table */}
          <div className="bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#e5e0d5] flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
                  Live Availability, Work Completed &amp; Earnings Control
                </h3>
                <p className="text-xs text-[#5c665f]">
                  Toggle worker availability instantly, verify profiles, and inspect how much each
                  worker earned
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8b877d] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={workforceSearch}
                    onChange={(e) => setWorkforceSearch(e.target.value)}
                    placeholder="Filter worker or area..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#ddd7ca] text-[#14261e] w-48"
                  />
                </div>
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'available', label: 'Available' },
                    { id: 'offline', label: 'Offline' },
                    { id: 'earned', label: 'With Earnings' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAvailabilityFilter(f.id)}
                    className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider font-semibold border cursor-pointer ${
                      availabilityFilter === f.id
                        ? 'bg-[#14261e] border-[#14261e] text-white'
                        : 'bg-white border-[#ddd7ca] text-[#5c665f] hover:border-[#14261e]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e5e0d5] bg-[#f7f4ee] font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                    <th className="py-3 px-6">Worker &amp; Trade</th>
                    <th className="py-3 px-4">Availability Control</th>
                    <th className="py-3 px-4">Verified</th>
                    <th className="py-3 px-4 text-right">Work Done</th>
                    <th className="py-3 px-4 text-right">Earned (Paisa)</th>
                    <th className="py-3 px-4 text-right">Escrow Held</th>
                    <th className="py-3 px-6 text-right no-print">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e0d5] text-xs">
                  {filteredWorkforce.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#5c665f]">
                        No workers matched your current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredWorkforce.map((row) => {
                      const isExpanded = expandedWorkerUid === row.uid;
                      return (
                        <React.Fragment key={row.uid}>
                          <tr className="hover:bg-white/70 transition-colors">
                            <td className="py-3.5 px-6">
                              <div className="font-semibold text-[#14261e]">{row.displayName}</div>
                              <div className="text-[11px] text-[#5c665f]">
                                {row.category} · {row.specialty} · {row.area} · ₹
                                {row.hourlyRateInr}/hr
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <button
                                type="button"
                                disabled={busyUid === row.uid}
                                onClick={() => void handleToggleAvailability(row)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 border font-mono text-[10px] uppercase tracking-wider font-semibold cursor-pointer ${
                                  row.available
                                    ? 'bg-[#edf7f4] border-[#b7dfd4] text-[#115e4d]'
                                    : 'bg-red-50 border-red-200 text-[#c44d34]'
                                }`}
                              >
                                {row.available ? (
                                  <ToggleRight className="w-3.5 h-3.5" />
                                ) : (
                                  <ToggleLeft className="w-3.5 h-3.5" />
                                )}
                                {row.available ? 'Available' : 'Offline'}
                              </button>
                            </td>

                            <td className="py-3.5 px-4">
                              <button
                                type="button"
                                disabled={busyUid === row.uid}
                                onClick={() => void handleToggleVerified(row)}
                                className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider font-semibold cursor-pointer ${
                                  row.verified ? 'text-[#115e4d]' : 'text-[#eb6a48]'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {row.verified ? 'Verified' : 'Verify'}
                              </button>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                              <div className="font-semibold text-[#14261e]">
                                {row.completedCount} paid / {row.assignedCount} total
                              </div>
                              <div className="text-[10px] text-[#5c665f]">
                                {row.totalMinutesWorked} min · {row.pendingAuditCount} pending audit
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#115e4d]">
                              {formatInr(row.totalEarnedInr)}
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#eb6a48]">
                              {formatInr(row.escrowPendingInr)}
                            </td>

                            <td className="py-3.5 px-6 text-right no-print">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedWorkerUid(isExpanded ? null : row.uid)
                                  }
                                  className="px-2.5 py-1 border border-[#ddd7ca] bg-white hover:border-[#14261e] font-mono text-[10px] uppercase tracking-wider font-semibold cursor-pointer"
                                >
                                  {isExpanded ? 'Hide Work' : 'Work Log'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAssignedToUid(row.uid);
                                    setActiveTab('dispatch');
                                  }}
                                  className="px-2.5 py-1 bg-[#14261e] text-white font-mono text-[10px] uppercase tracking-wider font-semibold cursor-pointer"
                                >
                                  Assign
                                </button>
                              </div>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-[#f7f4ee]/60">
                              <td colSpan={7} className="px-6 py-4">
                                <div className="space-y-2">
                                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                                    Work &amp; Earnings History for {row.displayName} (Rating{' '}
                                    {row.rating.toFixed(1)} ★)
                                  </div>
                                  {tasks.filter((t) => t.assignedToUid === row.uid).length === 0 ? (
                                    <p className="text-xs text-[#5c665f]">
                                      No work orders logged yet for this worker. Click &ldquo;Assign&rdquo;
                                      to dispatch a job or Load Sample Operations above.
                                    </p>
                                  ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                      {tasks
                                        .filter((t) => t.assignedToUid === row.uid)
                                        .map((t) => (
                                          <div
                                            key={t.id}
                                            className="bg-white border border-[#e5e0d5] p-3 flex items-center justify-between gap-3"
                                          >
                                            <div className="min-w-0">
                                              <div className="font-semibold text-[#14261e] truncate">
                                                {t.title}
                                              </div>
                                              <div className="text-[11px] text-[#5c665f]">
                                                {t.siteName} · {t.status.replace(/_/g, ' ')} ·{' '}
                                                {formatInr(t.payoutInr)}
                                              </div>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => onInspectTask(t)}
                                              className="px-2.5 py-1 border border-[#ddd7ca] font-mono text-[10px] uppercase tracking-wider font-semibold cursor-pointer shrink-0"
                                            >
                                              Proof
                                            </button>
                                          </div>
                                        ))}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TASK DISPATCH & CONTROL */}
      {activeTab === 'dispatch' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Create Task Form */}
          <form
            onSubmit={(e) => void handleCreateTask(e)}
            className="lg:col-span-5 bg-[#fdfbf7] border border-[#e5e0d5] p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#e5e0d5]">
              <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
                Dispatch New Work Order
              </h3>
              <button
                type="button"
                onClick={() => void handleUseMyLocationForSite()}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#115e4d] hover:underline cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
                Use My GPS
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Task Title
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Transformer Oil Inspection & Cleaning"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e] focus:outline-none focus:border-[#14261e]"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Preset Work Site
                </label>
                <select
                  onChange={(e) => {
                    const site = PRESET_SITES.find((s) => s.name === e.target.value);
                    if (site) {
                      setSiteName(site.name);
                      setSiteAddress(site.address);
                      setTargetLat(String(site.lat));
                      setTargetLng(String(site.lng));
                    }
                  }}
                  className="w-full px-3 py-2 text-xs border border-[#ddd7ca] bg-white text-[#14261e]"
                >
                  {PRESET_SITES.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Assign Worker
                  </label>
                  <select
                    value={assignedToUid}
                    onChange={(e) => setAssignedToUid(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#ddd7ca] bg-white text-[#14261e]"
                  >
                    {assignableRoster.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Escrow Payout (INR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={payoutInr}
                    onChange={(e) => setPayoutInr(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Target Lat
                  </label>
                  <input
                    value={targetLat}
                    onChange={(e) => setTargetLat(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Target Lng
                  </label>
                  <input
                    value={targetLng}
                    onChange={(e) => setTargetLng(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Geofence (m)
                  </label>
                  <input
                    type="number"
                    min={25}
                    value={geofenceMeters}
                    onChange={(e) => setGeofenceMeters(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Category
                  </label>
                  <input
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full px-2.5 py-2 text-xs border border-[#ddd7ca] bg-white text-[#14261e]"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Instructions &amp; Photo Requirements
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Specify what must be visible in Before and After photos..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingTask}
              className="w-full py-3 px-4 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-xs uppercase tracking-wider font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {submittingTask ? 'Dispatching...' : 'Create & Assign Work Order'}
            </button>
          </form>

          {/* All Tasks Control Table */}
          <div className="lg:col-span-7 bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#e5e0d5] flex items-center justify-between">
              <div>
                <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
                  Master Work Order Control
                </h3>
                <p className="text-xs text-[#5c665f]">
                  Audit Before/After proofs, release payments, or remove cancelled orders
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#5c665f]">
                {tasks.length} orders
              </span>
            </div>

            <div className="divide-y divide-[#e5e0d5] max-h-[540px] overflow-y-auto">
              {tasks.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#5c665f]">
                  No tasks dispatched yet.
                </div>
              ) : (
                tasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 hover:bg-white/70 flex items-center justify-between gap-4 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs text-[#5c665f] flex items-center gap-2">
                        <span>{t.siteName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t.assignedToName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#14261e] font-semibold">
                          {formatInr(t.payoutInr)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#14261e] truncate">
                        {t.title}
                      </div>
                      <div className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#115e4d]">
                        {t.status.replace(/_/g, ' ')}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onInspectTask(t)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#14261e] bg-white border border-[#ddd7ca] hover:border-[#14261e] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteFieldTask(t.id)}
                        title="Delete task"
                        className="p-2 text-[#8b877d] hover:text-[#c44d34] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: USERS, CUSTOMERS & RBAC */}
      {activeTab === 'roles' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Onboard New Personnel or Customer */}
          <form
            onSubmit={(e) => void handleOnboardWorker(e)}
            className="lg:col-span-4 bg-[#fdfbf7] border border-[#e5e0d5] p-6 space-y-4"
          >
            <div className="flex items-center gap-2 pb-2 border-b border-[#e5e0d5]">
              <UserPlus className="w-4 h-4 text-[#115e4d]" />
              <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
                Onboard Worker or Customer
              </h3>
            </div>
            <p className="text-xs text-[#5c665f] leading-relaxed">
              PII (phone, email, UPI) is stored in a strictly isolated subcollection accessible only
              to the user and Admin.
            </p>

            <div className="space-y-3">
              <input
                required
                value={newWorkerName}
                onChange={(e) => setNewWorkerName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newWorkerRole}
                  onChange={(e) => setNewWorkerRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-xs border border-[#ddd7ca] bg-white text-[#14261e]"
                >
                  <option value="worker">Field Worker</option>
                  <option value="customer">Customer</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="admin">Admin</option>
                </select>
                {newWorkerRole !== 'customer' ? (
                  <select
                    value={newWorkerCategory}
                    onChange={(e) => setNewWorkerCategory(e.target.value as ProCategory)}
                    className="w-full px-3 py-2 text-xs border border-[#ddd7ca] bg-white text-[#14261e]"
                  >
                    <option value="Cooling">Cooling</option>
                    <option value="Home care">Home care</option>
                    <option value="Repairs">Repairs</option>
                    <option value="Moving">Moving</option>
                  </select>
                ) : (
                  <input
                    value={newWorkerArea}
                    onChange={(e) => setNewWorkerArea(e.target.value)}
                    placeholder="Customer Locality"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                )}
              </div>

              {newWorkerRole !== 'customer' && (
                <div className="grid grid-cols-2 gap-3">
                  <input
                    value={newWorkerDept}
                    onChange={(e) => setNewWorkerDept(e.target.value)}
                    placeholder="Specialty / Trade"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                  <input
                    type="number"
                    value={newWorkerRate}
                    onChange={(e) => setNewWorkerRate(e.target.value)}
                    placeholder="Hourly Rate (INR)"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
              )}

              <input
                type="email"
                required
                value={newWorkerEmail}
                onChange={(e) => setNewWorkerEmail(e.target.value)}
                placeholder="Account Email (Private PII)"
                className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
              />
              <input
                required
                value={newWorkerPhone}
                onChange={(e) => setNewWorkerPhone(e.target.value)}
                placeholder="Mobile Number (Private PII)"
                className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
              />
              <input
                required={newWorkerRole !== 'customer'}
                value={newWorkerUpi}
                onChange={(e) => setNewWorkerUpi(e.target.value)}
                placeholder={
                  newWorkerRole === 'customer'
                    ? 'Preferred UPI (Optional)'
                    : 'Payout UPI ID (Private PII)'
                }
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-xs uppercase tracking-wider font-semibold transition-colors cursor-pointer"
            >
              Add Account &amp; Secure Vault
            </button>
          </form>

          {/* Role Management Directory */}
          <div className="lg:col-span-8 bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#e5e0d5] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#115e4d]" />
                <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
                  Role-Based Access Control (RBAC)
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#5c665f]">
                {users.length} accounts
              </span>
            </div>

            <div className="divide-y divide-[#e5e0d5]">
              {users.map((u) => {
                const pii = privateInfoCache[u.uid];
                const proCard = showcasePros.find((p) => p.uid === u.uid);
                return (
                  <div key={u.uid} className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-[#14261e]">{u.displayName}</div>
                        <div className="text-xs text-[#5c665f]">
                          {u.department} ·{' '}
                          {u.role === 'customer' ? 'Customer Account' : `Rate ₹${u.hourlyRateInr}/hr`} ·{' '}
                          <span className={u.active ? 'text-[#115e4d]' : 'text-[#c44d34]'}>
                            {u.active ? 'Active' : 'Suspended'}
                          </span>
                          {proCard && (
                            <>
                              {' · '}
                              <span
                                className={
                                  proCard.available ? 'text-[#115e4d] font-medium' : 'text-[#c44d34]'
                                }
                              >
                                {proCard.available ? 'Available' : 'Offline'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            void adminUpdateUserRole({
                              targetUser: u,
                              newRole: e.target.value as UserRole,
                              active: u.active,
                              hourlyRateInr: u.hourlyRateInr,
                              department: u.department,
                              adminUid,
                            })
                          }
                          className="px-2.5 py-1.5 text-xs font-medium border border-[#ddd7ca] bg-white text-[#14261e]"
                        >
                          <option value="worker">Worker</option>
                          <option value="customer">Customer</option>
                          <option value="supervisor">Supervisor</option>
                          <option value="admin">Admin</option>
                        </select>

                        <button
                          type="button"
                          onClick={() =>
                            void adminUpdateUserRole({
                              targetUser: u,
                              newRole: u.role,
                              active: !u.active,
                              hourlyRateInr: u.hourlyRateInr,
                              department: u.department,
                              adminUid,
                            })
                          }
                          className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider font-semibold border border-[#ddd7ca] bg-white hover:border-[#14261e] cursor-pointer"
                        >
                          {u.active ? 'Suspend' : 'Activate'}
                        </button>

                        {proCard && (
                          <button
                            type="button"
                            onClick={() =>
                              void adminToggleWorkerVerified(proCard, !proCard.verified)
                            }
                            className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider font-semibold border border-[#ddd7ca] bg-white hover:border-[#14261e] cursor-pointer"
                          >
                            {proCard.verified ? 'Unverify Card' : 'Verify Pro Card'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleRevealPii(u.uid)}
                          className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider font-semibold text-[#115e4d] bg-[#edf7f4] border border-[#b7dfd4] hover:bg-[#dff1eb] cursor-pointer"
                        >
                          {pii === undefined ? 'View Private PII' : 'Refresh PII'}
                        </button>
                      </div>
                    </div>

                    {pii && (
                      <div className="bg-[#f7f4ee] border border-[#e5e0d5] px-3.5 py-2.5 text-xs font-mono text-[#14261e] flex flex-wrap gap-x-6 gap-y-1">
                        <span>Code: {pii.employeeCode}</span>
                        <span>Email: {pii.email}</span>
                        <span>Phone: {pii.phone}</span>
                        <span>UPI: {pii.upiId}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AUTOMATED ALERT RULES */}
      {activeTab === 'automation' && (
        <div className="bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#e5e0d5]">
            <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
              Automated Notification &amp; Geofence Rules
            </h3>
            <p className="text-xs text-[#5c665f] mt-0.5">
              Control automatic alerts triggered by Before/After uploads, GPS boundary breaches, and
              escrow releases
            </p>
          </div>
          <div className="divide-y divide-[#e5e0d5]">
            {automationRules.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#5c665f]">
                Load Sample Operations from the command bar or dispatch tasks to initialize rules.
              </div>
            ) : (
              automationRules.map((rule) => (
                <div
                  key={rule.id}
                  className="p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[#14261e]">{rule.name}</div>
                    <div className="text-xs text-[#5c665f]">
                      Trigger: <span className="font-mono">{rule.trigger}</span> · Channel:{' '}
                      {rule.channel.replace(/_/g, ' ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {rule.trigger === 'on_geofence_breach' && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-[#5c665f]">Limit (m):</span>
                        <input
                          type="number"
                          value={rule.thresholdValue}
                          onChange={(e) =>
                            void updateAutomationRule({
                              rule,
                              enabled: rule.enabled,
                              thresholdValue: Number(e.target.value) || 250,
                              adminUid,
                            })
                          }
                          className="w-20 px-2 py-1 font-mono bg-white border border-[#ddd7ca]"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void updateAutomationRule({
                          rule,
                          enabled: !rule.enabled,
                          thresholdValue: rule.thresholdValue,
                          adminUid,
                        })
                      }
                      className={`px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider font-semibold border cursor-pointer transition-colors ${
                        rule.enabled
                          ? 'bg-[#edf7f4] border-[#b7dfd4] text-[#115e4d]'
                          : 'bg-[#f7f4ee] border-[#e5e0d5] text-[#5c665f]'
                      }`}
                    >
                      {rule.enabled ? 'Enabled' : 'Paused'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
