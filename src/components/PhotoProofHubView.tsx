import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  MapPin,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createQuickSelfProofTask,
  SAMPLE_PANEL_AFTER,
  SAMPLE_PANEL_BEFORE,
  SAMPLE_SOLAR_AFTER,
  SAMPLE_SOLAR_BEFORE,
  submitAfterPhotoProof,
  submitBeforePhotoProof,
  uploadProofImageToServer,
} from '../services/kaamproofService';
import type { FieldTask, ProCategory } from '../types';
import {
  captureCoordinatesWithFallback,
  compressImageToDataUrl,
  formatInr,
  formatTimestamp,
} from '../utils/validation';

interface PhotoProofHubViewProps {
  onOpenSignIn: () => void;
  onInspectTask: (task: FieldTask) => void;
}

export function PhotoProofHubView({
  onOpenSignIn,
  onInspectTask,
}: PhotoProofHubViewProps) {
  const { user, profile, tasks } = useAuth();

  const myUploadableTasks = useMemo(() => {
    if (!user) return [];
    return tasks.filter(
      (t) => t.assignedToUid === user.uid || t.createdByUid === user.uid,
    );
  }, [user, tasks]);

  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const activeTask = useMemo(
    () =>
      myUploadableTasks.find((t) => t.id === selectedTaskId) ||
      myUploadableTasks[0] ||
      null,
    [myUploadableTasks, selectedTaskId],
  );

  // Quick proof job creator state
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [quickTitle, setQuickTitle] = useState('AC Split Unit & Coil Servicing');
  const [quickCategory, setQuickCategory] = useState<ProCategory>('Cooling');
  const [quickSiteName, setQuickSiteName] = useState('Sushant Lok Block C');
  const [quickPayout, setQuickPayout] = useState('1600');
  const [creatingJob, setCreatingJob] = useState(false);

  // Upload state
  const [workerNotes, setWorkerNotes] = useState('');
  const [busyPhase, setBusyPhase] = useState<'before' | 'after' | null>(null);
  const [uploadFeedback, setUploadFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [sliderPos, setSliderPos] = useState(50);

  const handleQuickJobCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) {
      onOpenSignIn();
      return;
    }
    setCreatingJob(true);
    setUploadFeedback(null);
    try {
      const coords = await captureCoordinatesWithFallback(28.464, 77.082);
      const newTaskId = await createQuickSelfProofTask({
        uid: user.uid,
        displayName: profile.displayName,
        title: quickTitle,
        category: quickCategory,
        siteName: quickSiteName,
        payoutInr: Number(quickPayout) || 1200,
        lat: coords.lat,
        lng: coords.lng,
      });
      setSelectedTaskId(newTaskId);
      setShowQuickCreate(false);
      setUploadFeedback({
        type: 'ok',
        text: 'Proof job ready! Upload Step 1 (Before Work) and Step 2 (After Work) photos below.',
      });
    } catch (err) {
      setUploadFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to create proof job.',
      });
    } finally {
      setCreatingJob(false);
    }
  };

  const handleDirectUpload = async (
    phase: 'before' | 'after',
    inputEl: HTMLInputElement,
  ) => {
    const file = inputEl.files?.[0] || null;
    inputEl.value = '';
    if (!file || !activeTask || !user || !profile) return;

    setUploadFeedback(null);
    setBusyPhase(phase);
    try {
      const [coords, compressedDataUrl] = await Promise.all([
        captureCoordinatesWithFallback(activeTask.targetLat, activeTask.targetLng),
        compressImageToDataUrl(file, 1280, 0.82),
      ]);

      const uploaded = await uploadProofImageToServer({
        imageBase64: compressedDataUrl,
        taskId: activeTask.id,
        phase,
        workerUid: user.uid,
      });

      const gpsLabel =
        coords.source === 'device_gps'
          ? `Live GPS (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`
          : `Site-Pin GPS (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`;

      if (phase === 'before') {
        await submitBeforePhotoProof({
          task: activeTask,
          workerUid: user.uid,
          workerName: profile.displayName,
          photoUrl: uploaded.url,
          sha256: uploaded.sha256,
          coords,
        });
        setUploadFeedback({
          type: 'ok',
          text: `Before-Work photo saved (${gpsLabel}, hash ${uploaded.sha256.slice(0, 8)}). Now upload After-Work photo when work finishes.`,
        });
      } else {
        await submitAfterPhotoProof({
          task: activeTask,
          workerUid: user.uid,
          workerName: profile.displayName,
          photoUrl: uploaded.url,
          sha256: uploaded.sha256,
          coords,
          workerNotes:
            workerNotes.trim() || 'Work completed cleanly with Before/After photographic proof.',
        });
        setUploadFeedback({
          type: 'ok',
          text: `After-Work photo submitted (${gpsLabel})! Escrow payout of ${formatInr(activeTask.payoutInr)} is now queued for Admin release.`,
        });
      }
    } catch (err) {
      setUploadFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Photo upload failed.',
      });
    } finally {
      setBusyPhase(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-[#e5e0d5]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#115e4d] font-semibold">
            Before &amp; After Verification Studio
          </p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
            Upload work photos. Unlock payment.
          </h1>
          <p className="text-sm text-[#49554d]">
            Workers capture a Before-Work photo on arrival and an After-Work photo upon finish. Each
            photo is SHA-256 checksummed and GPS-stamped before escrow payout releases.
          </p>
        </div>

        {!user ? (
          <button
            type="button"
            onClick={onOpenSignIn}
            className="px-6 py-3 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Sign In to Upload Photos
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowQuickCreate((prev) => !prev)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showQuickCreate ? 'Close Quick Job Form' : 'Start Quick Proof Job'}
          </button>
        )}
      </div>

      {/* Quick Proof Job Form */}
      {user && (showQuickCreate || myUploadableTasks.length === 0) && (
        <form
          onSubmit={(e) => void handleQuickJobCreate(e)}
          className="bg-[#fdfbf7] border border-[#e5e0d5] p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#e5e0d5] pb-3">
            <div>
              <h2 className="font-serif-display text-xl font-bold text-[#14261e]">
                Create a Proof Job to Upload Photos Now
              </h2>
              <p className="text-xs text-[#5c665f]">
                No admin task assigned yet? Start a field work order assigned to your account in one
                click.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                Work Order Title
              </label>
              <input
                required
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                Category
              </label>
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value as ProCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
              >
                <option value="Cooling">Cooling</option>
                <option value="Home care">Home care</option>
                <option value="Repairs">Repairs</option>
                <option value="Moving">Moving</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                Escrow Amount (INR)
              </label>
              <input
                type="number"
                min={100}
                required
                value={quickPayout}
                onChange={(e) => setQuickPayout(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex-1 min-w-[220px]">
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                Site Location Name
              </label>
              <input
                required
                value={quickSiteName}
                onChange={(e) => setQuickSiteName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
              />
            </div>

            <button
              type="submit"
              disabled={creatingJob}
              className="px-6 py-2.5 bg-[#115e4d] hover:bg-[#0d4a3c] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer disabled:opacity-50"
            >
              {creatingJob ? 'Creating Proof Job...' : 'Create Job & Open Uploader'}
            </button>
          </div>
        </form>
      )}

      {uploadFeedback && (
        <div
          className={`p-4 border text-xs ${
            uploadFeedback.type === 'ok'
              ? 'bg-[#edf7f4] border-[#b7dfd4] text-[#115e4d]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {uploadFeedback.text}
        </div>
      )}

      {/* Active Before/After Interactive Upload Studio */}
      {user && activeTask && (
        <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#e5e0d5]">
            <div className="space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#115e4d] font-semibold">
                Selected Active Job · {activeTask.siteName}
              </div>
              <h2 className="font-serif-display text-2xl font-bold text-[#14261e]">
                {activeTask.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={activeTask.id}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-white border border-[#ddd7ca] text-[#14261e] max-w-[260px]"
              >
                {myUploadableTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.status.replace(/_/g, ' ')})
                  </option>
                ))}
              </select>

              <div className="px-3.5 py-2 border border-[#e5e0d5] bg-[#f7f4ee] font-mono text-xs font-bold text-[#14261e] tabular-nums">
                {formatInr(activeTask.payoutInr)}
              </div>

              <button
                type="button"
                onClick={() => onInspectTask(activeTask)}
                className="px-3.5 py-2 border border-[#14261e] text-[#14261e] font-mono text-[11px] uppercase tracking-wider font-semibold hover:bg-[#14261e] hover:text-white transition-colors cursor-pointer"
              >
                Full Inspector
              </button>
            </div>
          </div>

          {/* 2-Column Upload Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Step 1: Before Work */}
            <div className="bg-white border border-[#e5e0d5] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-wider font-bold text-[#14261e]">
                  Step 01 · Before Work Photo
                </span>
                <span className="font-mono text-[11px] text-[#5c665f]">
                  {activeTask.beforeCapturedAt
                    ? formatTimestamp(activeTask.beforeCapturedAt)
                    : 'Required first'}
                </span>
              </div>

              {activeTask.beforePhotoUrl ? (
                <img
                  src={activeTask.beforePhotoUrl}
                  alt="Before work uploaded proof"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/3] object-cover border border-[#e5e0d5]"
                />
              ) : (
                <div className="w-full aspect-[4/3] border border-dashed border-[#c9c3b6] bg-[#f7f4ee] flex flex-col items-center justify-center p-6 text-center space-y-2">
                  <Camera className="w-7 h-7 text-[#8b877d]" />
                  <div className="text-xs font-semibold text-[#14261e]">
                    Select Before-Work photo from gallery or camera
                  </div>
                  <p className="text-[11px] text-[#5c665f] max-w-xs">
                    Automatically stamps GPS coordinates &amp; SHA-256 verification hash.
                  </p>
                </div>
              )}

              {activeTask.beforePhotoMeta && (
                <div className="text-[11px] font-mono text-[#115e4d] flex items-center gap-1.5 bg-[#edf7f4] px-3 py-2 border border-[#b7dfd4]">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{activeTask.beforePhotoMeta}</span>
                </div>
              )}

              {activeTask.status !== 'approved_paid' && (
                <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer transition-colors">
                  <Upload className="w-4 h-4" />
                  <span>
                    {busyPhase === 'before'
                      ? 'Uploading Before Photo...'
                      : activeTask.beforePhotoUrl
                        ? 'Replace Before Work Photo'
                        : 'Upload Before Work Photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={busyPhase !== null}
                    onChange={(e) => void handleDirectUpload('before', e.currentTarget)}
                  />
                </label>
              )}
            </div>

            {/* Step 2: After Work */}
            <div className="bg-white border border-[#e5e0d5] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-wider font-bold text-[#14261e]">
                  Step 02 · After Work Photo
                </span>
                <span className="font-mono text-[11px] text-[#5c665f]">
                  {activeTask.afterCapturedAt
                    ? formatTimestamp(activeTask.afterCapturedAt)
                    : 'Unlocks payment'}
                </span>
              </div>

              {activeTask.afterPhotoUrl ? (
                <img
                  src={activeTask.afterPhotoUrl}
                  alt="After work uploaded proof"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/3] object-cover border border-[#e5e0d5]"
                />
              ) : (
                <div className="w-full aspect-[4/3] border border-dashed border-[#c9c3b6] bg-[#f7f4ee] flex flex-col items-center justify-center p-6 text-center space-y-2">
                  <CheckCircle2 className="w-7 h-7 text-[#8b877d]" />
                  <div className="text-xs font-semibold text-[#14261e]">
                    {activeTask.beforePhotoUrl
                      ? 'Ready for After-Work photo proof'
                      : 'Complete Step 01 (Before Work) first'}
                  </div>
                  <p className="text-[11px] text-[#5c665f] max-w-xs">
                    Once After-Work photo is submitted, Admin verifies side-by-side and releases{' '}
                    {formatInr(activeTask.payoutInr)}.
                  </p>
                </div>
              )}

              {activeTask.afterPhotoMeta && (
                <div className="text-[11px] font-mono text-[#115e4d] flex items-center gap-1.5 bg-[#edf7f4] px-3 py-2 border border-[#b7dfd4]">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{activeTask.afterPhotoMeta}</span>
                </div>
              )}

              {activeTask.status !== 'approved_paid' && (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={workerNotes}
                    onChange={(e) => setWorkerNotes(e.target.value)}
                    placeholder="Completion note (parts replaced, readings checked...)"
                    className="w-full px-3 py-2 text-xs bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
                  />
                  <label
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 font-mono text-xs uppercase tracking-wider font-semibold transition-colors ${
                      !activeTask.beforePhotoUrl
                        ? 'bg-[#ebe7dd] text-[#9b968a] cursor-not-allowed'
                        : 'bg-[#eb6a48] hover:bg-[#d95836] text-white cursor-pointer'
                    }`}
                  >
                    <Camera className="w-4 h-4" />
                    <span>
                      {busyPhase === 'after'
                        ? 'Uploading After Photo...'
                        : !activeTask.beforePhotoUrl
                          ? 'Upload Before Photo First'
                          : 'Upload After Photo & Claim Pay'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={!activeTask.beforePhotoUrl || busyPhase !== null}
                      onChange={(e) => void handleDirectUpload('after', e.currentTarget)}
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Split Comparison when both photos are uploaded */}
          {activeTask.beforePhotoUrl && activeTask.afterPhotoUrl && (
            <div className="pt-4 border-t border-[#e5e0d5] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-wider font-semibold text-[#115e4d] flex items-center gap-1.5">
                  <SlidersHorizontal className="w-4 h-4" />
                  Live Before → After Visual Comparison
                </span>
                <span className="font-mono text-xs text-[#5c665f]">
                  {activeTask.status === 'approved_paid'
                    ? `Verified & Paid (${activeTask.payoutTxRef})`
                    : 'Pending Admin Release'}
                </span>
              </div>
              <div className="relative w-full max-w-2xl mx-auto aspect-[16/10] overflow-hidden border border-[#e5e0d5] bg-[#14261e] select-none">
                <img
                  src={activeTask.afterPhotoUrl}
                  alt="After work"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: `${sliderPos}%` }}
                >
                  <img
                    src={activeTask.beforePhotoUrl}
                    alt="Before work"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover max-w-none"
                    style={{ width: '100%', height: '100%' }}
                  />
                </div>
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
                  style={{ left: `${sliderPos}%` }}
                />
                <span className="absolute bottom-3 left-3 bg-[#14261e]/90 text-white font-mono text-[10px] uppercase px-2.5 py-1">
                  Before
                </span>
                <span className="absolute bottom-3 right-3 bg-[#115e4d]/95 text-white font-mono text-[10px] uppercase px-2.5 py-1">
                  After
                </span>
              </div>
              <div className="max-w-2xl mx-auto">
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={sliderPos}
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  aria-label="Compare before and after upload"
                  className="w-full accent-[#eb6a48] cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Curated Field Proof Verification Examples */}
      <div className="space-y-6 pt-4 border-t border-[#e5e0d5]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#5c665f]">
              Verified Evidence Benchmark
            </p>
            <h2 className="font-serif-display text-2xl font-bold text-[#14261e]">
              Recent Before &amp; After Approved Proofs
            </h2>
          </div>
          <span className="text-xs text-[#5c665f] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#115e4d]" />
            Every release matched GPS + cryptographic hash
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              title: 'Split AC & Distribution Panel Servicing',
              worker: 'Arjun Mehta · Sushant Lok',
              payout: 1950,
              tx: 'KP-PAY-8410C',
              before: SAMPLE_PANEL_BEFORE,
              after: SAMPLE_PANEL_AFTER,
            },
            {
              title: 'Rooftop Solar & Exterior Wash',
              worker: 'Neha Yadav · DLF CyberCity',
              payout: 1850,
              tx: 'KP-PAY-9482A1',
              before: SAMPLE_SOLAR_BEFORE,
              after: SAMPLE_SOLAR_AFTER,
            },
          ].map((item) => (
            <div key={item.tx} className="bg-[#fdfbf7] border border-[#e5e0d5] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#5c665f]">{item.worker}</p>
                </div>
                <div className="text-right font-mono">
                  <div className="text-sm font-bold text-[#115e4d]">{formatInr(item.payout)}</div>
                  <div className="text-[10px] text-[#5c665f]">{item.tx}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <img
                    src={item.before}
                    alt="Before example"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover border border-[#e5e0d5]"
                  />
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                    01 · Before Arrival
                  </div>
                </div>
                <div className="space-y-1">
                  <img
                    src={item.after}
                    alt="After example"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover border border-[#e5e0d5]"
                  />
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#115e4d] font-semibold">
                    02 · Verified Complete
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
