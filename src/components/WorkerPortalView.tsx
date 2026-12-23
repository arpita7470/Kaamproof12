import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Crosshair,
  Plus,
  Save,
  ShieldCheck,
  Star,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createQuickSelfProofTask,
  recordWorkerGpsPing,
  saveWorkerRegistrationProfile,
} from '../services/kaamproofService';
import type { AccountSignupType, AuthModalMode, FieldTask, ProCategory } from '../types';
import {
  captureCoordinatesWithFallback,
  formatInr,
  formatTimestamp,
} from '../utils/validation';

interface WorkerPortalViewProps {
  onInspectTask: (task: FieldTask) => void;
  onOpenSignIn?: (mode?: AuthModalMode, accountType?: AccountSignupType) => void;
}

export function WorkerPortalView({ onInspectTask, onOpenSignIn }: WorkerPortalViewProps) {
  const {
    user,
    profile,
    privateInfo,
    myShowcasePro,
    reviews,
    tasks,
    payouts,
    authError,
  } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [category, setCategory] = useState<ProCategory>('Cooling');
  const [specialty, setSpecialty] = useState('AC repair');
  const [area, setArea] = useState('Sushant Lok, Gurugram');
  const [bio, setBio] = useState(
    'Verified field specialist capturing GPS check-ins and clear Before/After work photos.',
  );
  const [hourlyRateInr, setHourlyRateInr] = useState('550');
  const [available, setAvailable] = useState(true);
  const [phone, setPhone] = useState('');
  const [upiId, setUpiId] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(myShowcasePro?.displayName || profile.displayName || '');
      setHourlyRateInr(String(myShowcasePro?.hourlyRateInr || profile.hourlyRateInr || 500));
    }
    if (myShowcasePro) {
      setCategory(myShowcasePro.category);
      setSpecialty(myShowcasePro.specialty);
      setArea(myShowcasePro.area);
      setBio(myShowcasePro.bio);
      setAvailable(myShowcasePro.available);
    }
    if (privateInfo) {
      setPhone(privateInfo.phone === 'Not added' ? '' : privateInfo.phone);
      setUpiId(privateInfo.upiId === 'Not added' ? '' : privateInfo.upiId);
      setEmergencyContact(privateInfo.emergencyContact || '');
    }
  }, [profile, myShowcasePro, privateInfo]);

  if (!user || !profile) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-12 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#115e4d] font-semibold">
              For Professionals · Worker Portal
            </p>
            <h1 className="font-serif-display text-4xl sm:text-5xl font-bold text-[#14261e] leading-tight">
              Sign in or register as a worker, and get paid with photo proof.
            </h1>
            <p className="text-base text-[#49554d] leading-relaxed max-w-xl">
              Separate worker onboarding lets you register your trade details &amp; UPI ID, capture
              live GPS check-ins, and upload Before &amp; After work photos so your payout releases
              automatically upon audit.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-4 space-y-1.5">
                <span className="font-mono text-xs text-[#eb6a48]">01</span>
                <div className="text-sm font-semibold text-[#14261e]">Profile &amp; UPI Vault</div>
                <p className="text-xs text-[#5c665f]">
                  Enter your trade, service area, hourly rate, and private payout UPI ID.
                </p>
              </div>
              <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-4 space-y-1.5">
                <span className="font-mono text-xs text-[#eb6a48]">02</span>
                <div className="text-sm font-semibold text-[#14261e]">Before &amp; After Proof</div>
                <p className="text-xs text-[#5c665f]">
                  Upload Before work photo at arrival and After work photo upon completion.
                </p>
              </div>
              <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-4 space-y-1.5">
                <span className="font-mono text-xs text-[#eb6a48]">03</span>
                <div className="text-sm font-semibold text-[#14261e]">Guaranteed Payout</div>
                <p className="text-xs text-[#5c665f]">
                  Escrow unlocks right after Admin verifies your photo evidence and GPS match.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#fdfbf7] border border-[#e5e0d5] p-8 space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#115e4d] font-semibold">
                <UserCheck className="w-4 h-4" />
                <span>Worker Authentication</span>
              </div>
              <h2 className="font-serif-display text-2xl font-bold text-[#14261e]">
                Worker Sign In &amp; Sign Up
              </h2>
              <p className="text-xs text-[#5c665f]">
                Returning field pros can sign in directly; new technicians can sign up with trade
                category, locality, and UPI payout ID.
              </p>
            </div>

            {authError && (
              <div className="bg-red-50 border border-red-200 text-red-800 text-xs p-3">
                {authError}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onOpenSignIn?.('signin', 'worker')}
                className="w-full py-3 px-4 bg-[#115e4d] hover:bg-[#0d4a3c] text-white font-mono text-xs uppercase tracking-wider font-semibold transition-colors cursor-pointer"
              >
                Worker Sign In (Existing Pro)
              </button>
              <button
                type="button"
                onClick={() => onOpenSignIn?.('signup', 'worker')}
                className="w-full py-3 px-4 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-xs uppercase tracking-wider font-semibold transition-colors cursor-pointer"
              >
                Worker Sign Up (New Pro)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const myTasks = tasks.filter(
    (t) => t.assignedToUid === user.uid || t.createdByUid === user.uid,
  );
  const myReleasedTotal = payouts
    .filter((p) => p.workerUid === user.uid)
    .reduce((sum, p) => sum + p.amountInr, 0);
  const myEscrowTotal = myTasks
    .filter((t) => t.status !== 'approved_paid')
    .reduce((sum, t) => sum + t.payoutInr, 0);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSaving(true);
    try {
      await saveWorkerRegistrationProfile({
        uid: user.uid,
        displayName,
        category,
        specialty,
        area,
        bio,
        hourlyRateInr: Number(hourlyRateInr) || 450,
        available,
        email: user.email || privateInfo?.email || '',
        phone,
        upiId,
        emergencyContact,
        employeeCode: privateInfo?.employeeCode || `KP-${user.uid.slice(0, 4).toUpperCase()}`,
        existingShowcase: myShowcasePro,
      });
      setStatusMsg({
        type: 'ok',
        text: 'Your worker profile & private UPI payout details are saved and published to the Find a Pro directory.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save worker details.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickGpsCheckIn = async () => {
    setStatusMsg(null);
    setGpsLoading(true);
    try {
      const firstOpenTask = myTasks.find((t) => t.status !== 'approved_paid') || null;
      const coords = await captureCoordinatesWithFallback(
        firstOpenTask?.targetLat ?? 28.4595,
        firstOpenTask?.targetLng ?? 77.0266,
      );
      const res = await recordWorkerGpsPing({
        uid: user.uid,
        displayName: displayName || profile.displayName,
        coords,
        activeTask: firstOpenTask,
        eventType: 'check_in',
      });
      const modeLabel = coords.source === 'device_gps' ? 'Device GPS' : 'Site Fallback GPS';
      setStatusMsg({
        type: 'ok',
        text: firstOpenTask
          ? `${modeLabel} Check-In logged (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}) · ${res.distanceMeters}m from ${firstOpenTask.siteName}.`
          : `${modeLabel} beacon updated (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}).`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update GPS.',
      });
    } finally {
      setGpsLoading(false);
    }
  };

  const handleCreateStarterJob = async () => {
    setStatusMsg(null);
    try {
      const coords = await captureCoordinatesWithFallback(28.464, 77.082);
      await createQuickSelfProofTask({
        uid: user.uid,
        displayName: displayName || profile.displayName,
        title: `${specialty || category} Inspection & Proof`,
        category,
        siteName: area || 'Gurugram Site',
        payoutInr: (Number(hourlyRateInr) || 500) * 2,
        lat: coords.lat,
        lng: coords.lng,
      });
      setStatusMsg({
        type: 'ok',
        text: 'Starter job created! Click "Upload Before / After" on the right to attach proof photos.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to create starter job.',
      });
    }
  };

  const myReviews = reviews.filter((r) => r.workerUid === user.uid);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
      {/* Header & Worker Wallet Strip */}
      <div className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-[#e5e0d5]">
        <div className="space-y-1">
          <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#115e4d] font-semibold">
            Worker Portal · {privateInfo?.employeeCode || 'Registered Pro'}
          </p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
            Welcome, {displayName || profile.displayName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-6 bg-[#fdfbf7] border border-[#e5e0d5] px-5 py-3.5">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#6c756e] flex items-center gap-1">
              <Wallet className="w-3 h-3 text-[#115e4d]" />
              Released Earnings
            </div>
            <div className="text-lg font-mono tabular-nums font-bold text-[#115e4d]">
              {formatInr(myReleasedTotal)}
            </div>
          </div>
          <div className="h-8 w-px bg-[#e5e0d5]" />
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#6c756e]">
              Locked in Escrow
            </div>
            <div className="text-lg font-mono tabular-nums font-bold text-[#14261e]">
              {formatInr(myEscrowTotal)}
            </div>
          </div>
          <button
            type="button"
            disabled={gpsLoading}
            onClick={() => void handleQuickGpsCheckIn()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#eb6a48]" />
            {gpsLoading ? 'Locating...' : 'Update GPS'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-4 border text-xs ${
            statusMsg.type === 'ok'
              ? 'bg-[#edf7f4] border-[#b7dfd4] text-[#115e4d]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Worker Details & Registration Form */}
        <form
          onSubmit={(e) => void handleSaveDetails(e)}
          className="lg:col-span-5 bg-[#fdfbf7] border border-[#e5e0d5] p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#e5e0d5] pb-3">
            <div>
              <h2 className="font-serif-display text-xl font-bold text-[#14261e]">
                My Profile &amp; Payout Details
              </h2>
              <p className="text-xs text-[#5c665f]">
                Update your public directory card &amp; private bank/UPI info
              </p>
            </div>
            <ShieldCheck className="w-5 h-5 text-[#115e4d]" />
          </div>

          <div className="space-y-3">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                Full Name
              </label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Trade Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProCategory)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
                >
                  <option value="Cooling">Cooling</option>
                  <option value="Home care">Home care</option>
                  <option value="Repairs">Repairs</option>
                  <option value="Moving">Moving</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Rate (₹/hr)
                </label>
                <input
                  type="number"
                  required
                  min={100}
                  value={hourlyRateInr}
                  onChange={(e) => setHourlyRateInr(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Specialty
                </label>
                <input
                  required
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="e.g. AC repair"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Service Area
                </label>
                <input
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. Sushant Lok"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                Work Bio (Shown on Directory Card)
              </label>
              <textarea
                rows={2}
                required
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
              />
            </div>

            <div className="pt-2 border-t border-[#e5e0d5] space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#115e4d] font-semibold">
                Private PII Vault (Visible Only to You &amp; Admin)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Mobile Phone
                  </label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Payout UPI ID
                  </label>
                  <input
                    required
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="name@okaxis"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Emergency Contact (Optional)
                </label>
                <input
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Name & phone"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
                />
              </div>
            </div>

            <label className="flex items-center justify-between pt-2 cursor-pointer">
              <span className="text-xs font-medium text-[#14261e]">
                Available for new bookings
              </span>
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
                className="w-4 h-4 accent-[#115e4d]"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 px-4 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-xs uppercase tracking-wider font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving Profile...' : 'Save Details & Publish Card'}
          </button>
        </form>

        {/* Right: Before & After Photo Proof Upload Portal & Client Feedback */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif-display text-2xl font-bold text-[#14261e]">
                Before &amp; After Photo Proof Portal
              </h2>
              <p className="text-xs text-[#5c665f]">
                Upload both Before Work and After Work photos to unlock payment
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-[#5c665f] tabular-nums">
                {myTasks.length} jobs
              </span>
              <button
                type="button"
                onClick={() => void handleCreateStarterJob()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Quick Proof Job
              </button>
            </div>
          </div>

          {myTasks.length === 0 ? (
            <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-10 text-center space-y-3">
              <Camera className="w-7 h-7 text-[#8b877d] mx-auto" />
              <div className="text-sm font-semibold text-[#14261e]">
                No jobs assigned to your account yet
              </div>
              <p className="text-xs text-[#5c665f] max-w-md mx-auto">
                Click &ldquo;Quick Proof Job&rdquo; above to start a field proof upload right away,
                or save your profile on the left to receive customer bookings.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {myTasks.map((task) => {
                const paid = task.status === 'approved_paid';
                return (
                  <div
                    key={task.id}
                    className="bg-[#fdfbf7] border border-[#e5e0d5] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-wider text-[#5c665f]">
                          {task.siteName} · Due {task.dueDate}
                        </div>
                        <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
                          {task.title}
                        </h3>
                      </div>
                      <div className="text-right">
                        <div className="font-mono tabular-nums text-base font-bold text-[#14261e]">
                          {formatInr(task.payoutInr)}
                        </div>
                        <div
                          className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${
                            paid
                              ? 'text-[#115e4d]'
                              : task.status === 'pending_verification'
                                ? 'text-[#b45309]'
                                : 'text-[#eb6a48]'
                          }`}
                        >
                          {task.status.replace(/_/g, ' ')}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="border border-[#e5e0d5] bg-white p-2.5 flex items-center gap-3">
                        {task.beforePhotoUrl ? (
                          <img
                            src={task.beforePhotoUrl}
                            alt="Before"
                            referrerPolicy="no-referrer"
                            className="w-12 h-10 object-cover border border-[#e5e0d5]"
                          />
                        ) : (
                          <div className="w-12 h-10 border border-dashed border-[#d5cfc2] flex items-center justify-center">
                            <Camera className="w-4 h-4 text-[#8b877d]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#14261e]">1. Before Work</div>
                          <div className="text-[11px] text-[#5c665f] truncate">
                            {task.beforePhotoUrl ? 'Uploaded & GPS tagged' : 'Upload on arrival'}
                          </div>
                        </div>
                      </div>

                      <div className="border border-[#e5e0d5] bg-white p-2.5 flex items-center gap-3">
                        {task.afterPhotoUrl ? (
                          <img
                            src={task.afterPhotoUrl}
                            alt="After"
                            referrerPolicy="no-referrer"
                            className="w-12 h-10 object-cover border border-[#e5e0d5]"
                          />
                        ) : (
                          <div className="w-12 h-10 border border-dashed border-[#d5cfc2] flex items-center justify-center">
                            <Camera className="w-4 h-4 text-[#8b877d]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#14261e]">2. After Work</div>
                          <div className="text-[11px] text-[#5c665f] truncate">
                            {task.afterPhotoUrl ? 'Submitted for pay' : 'Upload on finish'}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#e5e0d5]">
                      <span className="text-xs text-[#5c665f]">
                        {paid ? (
                          <span className="inline-flex items-center gap-1 text-[#115e4d] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Paid · {task.payoutTxRef}
                          </span>
                        ) : (
                          'Both photos required before Admin releases escrow'
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectTask(task)}
                        className="px-4 py-2 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
                      >
                        {paid ? 'View Proof' : 'Upload Before / After'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Client Feedback Received Panel */}
          <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#e5e0d5] pb-3">
              <div>
                <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
                  Client Feedback Received
                </h3>
                <p className="text-xs text-[#5c665f]">
                  Ratings &amp; comments from customers and Operations reviewers
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#14261e] flex items-center gap-1">
                <Star className="w-4 h-4 fill-[#eb6a48] text-[#eb6a48]" />
                {myShowcasePro ? myShowcasePro.rating.toFixed(1) : '4.9'} ({myReviews.length})
              </span>
            </div>

            {myReviews.length === 0 ? (
              <p className="text-xs text-[#5c665f] py-2">
                Complete Before/After photo proofs and invite clients to rate you in the Feedback
                section.
              </p>
            ) : (
              <div className="space-y-3">
                {myReviews.map((rev) => (
                  <div key={rev.id} className="bg-white border border-[#e5e0d5] p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#14261e]">
                        {rev.authorName} ·{' '}
                        <span className="font-mono text-[#115e4d]">{rev.workQualityTag}</span>
                      </span>
                      <span className="font-mono font-bold text-[#14261e]">
                        {rev.rating.toFixed(1)} ★
                      </span>
                    </div>
                    <p className="text-[#49554d]">&ldquo;{rev.comment}&rdquo;</p>
                    <div className="font-mono text-[10px] text-[#6c756e]">
                      {formatTimestamp(rev.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
