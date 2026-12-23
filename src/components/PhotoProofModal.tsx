import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Columns2,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type { FieldTask, UserRole } from '../types';
import {
  approveTaskAndReleasePayout,
  rejectTaskProof,
  submitAfterPhotoProof,
  submitBeforePhotoProof,
  uploadProofImageToServer,
} from '../services/kaamproofService';
import {
  captureCoordinatesWithFallback,
  compressImageToDataUrl,
  formatInr,
  formatTimestamp,
} from '../utils/validation';

interface PhotoProofModalProps {
  task: FieldTask;
  currentUid: string;
  currentName: string;
  effectiveRole: UserRole;
  onClose: () => void;
}

function SafeProofImage({
  src,
  alt,
  label,
}: {
  src?: string;
  alt: string;
  label: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full aspect-[4/3] border border-dashed border-[#d5cfc2] bg-[#f7f4ee] flex flex-col items-center justify-center p-4 text-center space-y-1.5">
        <Camera className="w-6 h-6 text-[#8b877d]" />
        <span className="text-xs font-medium text-[#49554d]">{label}</span>
        <span className="text-[11px] text-[#8b877d]">No photo uploaded yet</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full aspect-[4/3] object-cover border border-[#e5e0d5] bg-[#f7f4ee]"
    />
  );
}

export function PhotoProofModal({
  task,
  currentUid,
  currentName,
  effectiveRole,
  onClose,
}: PhotoProofModalProps) {
  const [compareMode, setCompareMode] = useState<'side_by_side' | 'slider'>('side_by_side');
  const [sliderPos, setSliderPos] = useState(50);
  const [workerNotes, setWorkerNotes] = useState(task.workerNotes || '');
  const [reviewNotes, setReviewNotes] = useState(task.reviewNotes || '');
  const [busyPhase, setBusyPhase] = useState<'before' | 'after' | 'approve' | 'reject' | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isAdminReviewer = effectiveRole === 'admin' || effectiveRole === 'supervisor';
  const canWorkerUpload =
    task.status !== 'approved_paid' &&
    (task.assignedToUid === currentUid || isAdminReviewer || task.createdByUid === currentUid);

  const handlePhotoUpload = async (
    phase: 'before' | 'after',
    inputEl: HTMLInputElement,
  ) => {
    const file = inputEl.files?.[0] || null;
    inputEl.value = '';
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyPhase(phase);
    try {
      const [coords, compressedDataUrl] = await Promise.all([
        captureCoordinatesWithFallback(task.targetLat, task.targetLng),
        compressImageToDataUrl(file, 1280, 0.82),
      ]);
      const uploaded = await uploadProofImageToServer({
        imageBase64: compressedDataUrl,
        taskId: task.id,
        phase,
        workerUid: currentUid,
      });

      const gpsLabel =
        coords.source === 'device_gps'
          ? `GPS verified (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`
          : `Site-pin GPS (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`;

      if (phase === 'before') {
        await submitBeforePhotoProof({
          task,
          workerUid: currentUid,
          workerName: currentName,
          photoUrl: uploaded.url,
          sha256: uploaded.sha256,
          coords,
        });
        setSuccessMsg(
          `Before-Work photo uploaded with ${gpsLabel}. Work timer started — upload After-Work photo when done.`,
        );
      } else {
        await submitAfterPhotoProof({
          task,
          workerUid: currentUid,
          workerName: currentName,
          photoUrl: uploaded.url,
          sha256: uploaded.sha256,
          coords,
          workerNotes: workerNotes || 'Work completed cleanly and verified.',
        });
        setSuccessMsg(
          `After-Work photo submitted with ${gpsLabel}. Payment of ${formatInr(task.payoutInr)} unlocks upon Admin approval.`,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setBusyPhase(null);
    }
  };

  const handleApprove = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyPhase('approve');
    try {
      const txRef = await approveTaskAndReleasePayout({
        task,
        adminUid: currentUid,
        reviewNotes,
      });
      setSuccessMsg(`Approved & Released ${formatInr(task.payoutInr)} (Tx: ${txRef}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setBusyPhase(null);
    }
  };

  const handleReject = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyPhase('reject');
    try {
      await rejectTaskProof({
        task,
        adminUid: currentUid,
        reviewNotes,
      });
      setSuccessMsg('Rejected proof and notified worker to re-upload.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rejection failed.');
    } finally {
      setBusyPhase(null);
    }
  };

  const statusLabelMap: Record<FieldTask['status'], string> = {
    assigned: 'Assigned · Awaiting Before Photo',
    in_progress: 'In Progress · Before Photo Verified',
    pending_verification: 'Pending Admin Photo Audit',
    approved_paid: 'Verified & Paid',
    rejected_reupload: 'Re-Upload Requested',
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14261e]/60 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#fdfbf7] border border-[#e5e0d5] max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#e5e0d5] flex items-start justify-between gap-4 sticky top-0 bg-[#fdfbf7] z-20">
          <div className="space-y-1 min-w-0">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#5c665f] flex flex-wrap items-center gap-2">
              <span>{task.siteName}</span>
              <span aria-hidden="true">·</span>
              <span>{task.assignedToName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#115e4d]">{statusLabelMap[task.status]}</span>
            </div>
            <h2 className="font-serif-display text-xl font-bold text-[#14261e] truncate">
              {task.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-[#5c665f] hover:text-[#14261e] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Task & Escrow Metadata Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-[#e5e0d5]">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                Escrow Payout
              </div>
              <div className="text-base font-mono tabular-nums font-bold text-[#14261e] mt-0.5">
                {formatInr(task.payoutInr)}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                Site Geofence
              </div>
              <div className="text-sm font-mono tabular-nums text-[#14261e] mt-0.5">
                ±{task.geofenceMeters}m radius
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                Work Duration
              </div>
              <div className="text-sm font-mono tabular-nums text-[#14261e] mt-0.5">
                {task.durationMinutes ? `${task.durationMinutes} min` : 'Tracking on Before upload'}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                Transaction Ref
              </div>
              <div className="text-sm font-mono tabular-nums text-[#115e4d] font-semibold mt-0.5">
                {task.payoutTxRef || 'Locked in Escrow'}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-800 text-xs p-3">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="bg-[#edf7f4] border border-[#b7dfd4] text-[#115e4d] text-xs p-3">
              {successMsg}
            </div>
          )}

          {/* Comparison Mode Switch (when both photos exist) */}
          {task.beforePhotoUrl && task.afterPhotoUrl && (
            <div className="flex items-center justify-between gap-4">
              <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#5c665f]">
                Before &amp; After Evidence Inspector
              </span>
              <div className="inline-flex items-center gap-1 p-1 bg-[#f7f4ee] border border-[#e5e0d5]">
                <button
                  type="button"
                  onClick={() => setCompareMode('side_by_side')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                    compareMode === 'side_by_side'
                      ? 'bg-[#14261e] text-white font-semibold'
                      : 'text-[#5c665f] hover:text-[#14261e]'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  Side-by-Side
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode('slider')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                    compareMode === 'slider'
                      ? 'bg-[#14261e] text-white font-semibold'
                      : 'text-[#5c665f] hover:text-[#14261e]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Split Slider
                </button>
              </div>
            </div>
          )}

          {/* Photo Evidence Area */}
          {compareMode === 'slider' && task.beforePhotoUrl && task.afterPhotoUrl ? (
            <div className="space-y-3">
              <div className="relative w-full aspect-[16/10] overflow-hidden border border-[#e5e0d5] bg-[#14261e] select-none">
                <img
                  src={task.afterPhotoUrl}
                  alt="After work completed"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: `${sliderPos}%` }}
                >
                  <img
                    src={task.beforePhotoUrl}
                    alt="Before work started"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover max-w-none"
                    style={{ width: '100%', height: '100%' }}
                  />
                </div>
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
                  style={{ left: `${sliderPos}%` }}
                />
                <div className="absolute bottom-3 left-3 bg-[#14261e]/90 text-white font-mono text-[10px] uppercase tracking-wider px-2.5 py-1">
                  Before Work
                </div>
                <div className="absolute bottom-3 right-3 bg-[#115e4d]/95 text-white font-mono text-[10px] uppercase tracking-wider px-2.5 py-1">
                  After Work
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                className="w-full accent-[#eb6a48] cursor-pointer"
                aria-label="Before and after comparison slider"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* BEFORE WORK */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#14261e]">
                    1. Before Work Photo
                  </span>
                  <span className="text-[11px] font-mono text-[#5c665f]">
                    {task.beforeCapturedAt ? formatTimestamp(task.beforeCapturedAt) : 'Pending'}
                  </span>
                </div>
                <SafeProofImage
                  src={task.beforePhotoUrl}
                  alt={`Before work photo for ${task.title}`}
                  label="Before Work Photo"
                />
                {task.beforePhotoMeta && (
                  <div className="text-[11px] font-mono text-[#5c665f] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#115e4d] shrink-0" />
                    <span className="truncate">{task.beforePhotoMeta}</span>
                  </div>
                )}
                {canWorkerUpload && (
                  <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 font-mono text-xs uppercase tracking-wider font-semibold text-white bg-[#14261e] hover:bg-[#1f3b2e] transition-colors cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {busyPhase === 'before'
                        ? 'Capturing GPS & Uploading...'
                        : task.beforePhotoUrl
                          ? 'Replace Before Work Photo (GPS)'
                          : 'Upload Before Work Photo (GPS)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={busyPhase !== null}
                      onChange={(e) => void handlePhotoUpload('before', e.currentTarget)}
                    />
                  </label>
                )}
              </div>

              {/* AFTER WORK */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#14261e]">
                    2. After Work Photo
                  </span>
                  <span className="text-[11px] font-mono text-[#5c665f]">
                    {task.afterCapturedAt ? formatTimestamp(task.afterCapturedAt) : 'Pending'}
                  </span>
                </div>
                <SafeProofImage
                  src={task.afterPhotoUrl}
                  alt={`After work photo for ${task.title}`}
                  label="After Work Photo"
                />
                {task.afterPhotoMeta && (
                  <div className="text-[11px] font-mono text-[#5c665f] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#115e4d] shrink-0" />
                    <span className="truncate">{task.afterPhotoMeta}</span>
                  </div>
                )}
                {canWorkerUpload && (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={workerNotes}
                      onChange={(e) => setWorkerNotes(e.target.value)}
                      placeholder="Work summary notes (optional)"
                      className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e] focus:outline-none focus:border-[#14261e]"
                    />
                    <label
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 font-mono text-xs uppercase tracking-wider font-semibold transition-colors ${
                        !task.beforePhotoUrl
                          ? 'bg-[#ebe7dd] text-[#9b968a] cursor-not-allowed'
                          : 'bg-[#eb6a48] hover:bg-[#d95836] text-white cursor-pointer'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>
                        {busyPhase === 'after'
                          ? 'Uploading & Submitting for Pay...'
                          : !task.beforePhotoUrl
                            ? 'Upload Before Photo First'
                            : 'Upload After Photo & Claim Pay'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={!task.beforePhotoUrl || busyPhase !== null}
                        onChange={(e) => void handlePhotoUpload('after', e.currentTarget)}
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Worker / Reviewer Notes */}
          {(task.workerNotes || task.reviewNotes) && (
            <div className="bg-[#f7f4ee] border border-[#e5e0d5] p-4 space-y-2 text-xs">
              {task.workerNotes && (
                <div>
                  <span className="font-semibold text-[#14261e]">Worker Notes: </span>
                  <span className="text-[#49554d]">{task.workerNotes}</span>
                </div>
              )}
              {task.reviewNotes && (
                <div>
                  <span className="font-semibold text-[#14261e]">Audit Decision: </span>
                  <span className="text-[#49554d]">{task.reviewNotes}</span>
                </div>
              )}
            </div>
          )}

          {/* Admin Escrow Verification Controls */}
          {isAdminReviewer && task.status !== 'approved_paid' && (
            <div className="pt-4 border-t border-[#e5e0d5] space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#14261e]">
                  <ShieldCheck className="w-4 h-4 text-[#115e4d]" />
                  <span>Admin Proof Verification &amp; Payment Release Gate</span>
                </div>
                {typeof task.afterDistanceMeters === 'number' && (
                  <span
                    className={`text-xs font-mono font-medium ${
                      task.afterDistanceMeters <= task.geofenceMeters
                        ? 'text-[#115e4d]'
                        : 'text-[#c44d34]'
                    }`}
                  >
                    After GPS Offset: {task.afterDistanceMeters}m / {task.geofenceMeters}m
                  </span>
                )}
              </div>

              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Enter verification note or rejection reason (required if rejecting)..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e] focus:outline-none focus:border-[#14261e]"
              />

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={busyPhase !== null}
                  onClick={() => void handleReject()}
                  className="inline-flex items-center gap-2 px-4 py-2 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#c44d34] bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  Reject &amp; Re-Upload
                </button>
                <button
                  type="button"
                  disabled={
                    busyPhase !== null || !task.beforePhotoUrl || !task.afterPhotoUrl
                  }
                  onClick={() => void handleApprove()}
                  className="inline-flex items-center gap-2 px-5 py-2 font-mono text-[11px] uppercase tracking-wider font-semibold text-white bg-[#115e4d] hover:bg-[#0d4a3c] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {busyPhase === 'approve'
                    ? 'Releasing Escrow...'
                    : `Approve & Release ${formatInr(task.payoutInr)}`}
                </button>
              </div>
            </div>
          )}

          {task.status === 'approved_paid' && (
            <div className="bg-[#edf7f4] border border-[#b7dfd4] p-4 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2 text-[#115e4d] font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Verified and paid {formatInr(task.payoutInr)} · Tx Ref {task.payoutTxRef}
                </span>
              </div>
              <span className="font-mono text-[#115e4d] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {formatTimestamp(task.verifiedAt)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
