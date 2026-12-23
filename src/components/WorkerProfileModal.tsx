import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Crosshair,
  MapPin,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import type { WorkerReview, WorkerShowcaseProfile } from '../types';
import { createFieldTask, submitWorkerReview } from '../services/kaamproofService';
import { formatInr, formatTimestamp, getBrowserCoordinates } from '../utils/validation';

interface WorkerProfileModalProps {
  pro: WorkerShowcaseProfile;
  reviews?: WorkerReview[];
  initialBookingTab?: boolean;
  currentUserUid?: string;
  currentUserName?: string;
  onRequireSignIn: () => Promise<unknown>;
  onClose: () => void;
  onBookedSuccess: () => void;
}

export function WorkerProfileModal({
  pro,
  reviews = [],
  initialBookingTab = false,
  currentUserUid,
  currentUserName = 'KaamProof Client',
  onRequireSignIn,
  onClose,
  onBookedSuccess,
}: WorkerProfileModalProps) {
  const [tab, setTab] = useState<'profile' | 'book' | 'feedback'>(
    initialBookingTab ? 'book' : 'profile',
  );
  const [sliderPos, setSliderPos] = useState(50);

  // Feedback form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTag, setReviewTag] = useState('On-Time GPS & Clean Finish');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewStatus, setReviewStatus] = useState<string | null>(null);

  const workerReviews = useMemo(
    () => reviews.filter((r) => r.workerUid === pro.uid),
    [reviews, pro.uid],
  );

  // Booking form state
  const [title, setTitle] = useState(`${pro.specialty} Service Request`);
  const [description, setDescription] = useState('');
  const [siteName, setSiteName] = useState(`${pro.area} Residence`);
  const [siteAddress, setSiteAddress] = useState(`${pro.area}, Gurugram`);
  const [targetLat, setTargetLat] = useState('28.4595');
  const [targetLng, setTargetLng] = useState('77.0266');
  const [payoutInr, setPayoutInr] = useState(String(pro.hourlyRateInr * 2));
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleUseMyGps = async () => {
    setErr(null);
    try {
      const coords = await getBrowserCoordinates();
      setTargetLat(String(coords.lat));
      setTargetLng(String(coords.lng));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to fetch GPS.');
    }
  };

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!currentUserUid) {
      await onRequireSignIn();
      return;
    }
    setBusy(true);
    try {
      await createFieldTask({
        title,
        description,
        category: pro.category,
        siteName,
        siteAddress,
        targetLat: Number(targetLat) || 28.4595,
        targetLng: Number(targetLng) || 77.0266,
        geofenceMeters: 250,
        assignedToUid: pro.uid,
        assignedToName: pro.displayName,
        createdByUid: currentUserUid,
        priority: 'high',
        payoutInr: Number(payoutInr) || pro.hourlyRateInr,
        dueDate,
      });
      onBookedSuccess();
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to book service.');
    } finally {
      setBusy(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setReviewStatus(null);
    if (!currentUserUid) {
      await onRequireSignIn();
      return;
    }
    if (reviewComment.trim().length < 3) {
      setErr('Please enter a short review comment.');
      return;
    }
    setReviewBusy(true);
    try {
      await submitWorkerReview({
        workerUid: pro.uid,
        workerName: pro.displayName,
        authorUid: currentUserUid,
        authorName: currentUserName,
        rating: reviewRating,
        workQualityTag: reviewTag,
        comment: reviewComment.trim(),
      });
      setReviewComment('');
      setReviewStatus('Feedback saved to this worker profile.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to post feedback.');
    } finally {
      setReviewBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14261e]/60 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#fdfbf7] border border-[#e5e0d5] max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#e5e0d5] flex items-start justify-between gap-4 sticky top-0 bg-[#fdfbf7] z-20">
          <div className="flex items-center gap-4">
            <span
              className="w-12 h-12 rounded-full text-white font-mono text-sm font-semibold flex items-center justify-center shrink-0"
              style={{ backgroundColor: pro.avatarBg || '#1d8a7e' }}
            >
              {pro.initials}
            </span>
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] uppercase text-[#115e4d] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{pro.verified ? 'Verified KaamProof Pro' : 'Registered Pro'}</span>
                <span aria-hidden="true">·</span>
                <span>{pro.category}</span>
              </div>
              <h2 className="font-serif-display text-2xl font-bold text-[#14261e]">
                {pro.displayName}
              </h2>
              <p className="text-xs text-[#5c665f]">
                {pro.specialty} · {pro.area} · {formatInr(pro.hourlyRateInr)}/hr
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-[#5c665f] hover:text-[#14261e] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-6 pt-4 border-b border-[#e5e0d5] flex items-center gap-6 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`pb-3 font-mono text-xs tracking-wider uppercase font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'profile'
                ? 'border-[#eb6a48] text-[#14261e]'
                : 'border-transparent text-[#6c756e] hover:text-[#14261e]'
            }`}
          >
            Profile &amp; Proof Samples
          </button>
          <button
            type="button"
            onClick={() => setTab('book')}
            className={`pb-3 font-mono text-xs tracking-wider uppercase font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'book'
                ? 'border-[#eb6a48] text-[#14261e]'
                : 'border-transparent text-[#6c756e] hover:text-[#14261e]'
            }`}
          >
            Book This Pro
          </button>
          <button
            type="button"
            onClick={() => setTab('feedback')}
            className={`pb-3 font-mono text-xs tracking-wider uppercase font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'feedback'
                ? 'border-[#eb6a48] text-[#14261e]'
                : 'border-transparent text-[#6c756e] hover:text-[#14261e]'
            }`}
          >
            Feedback ({workerReviews.length})
          </button>
        </div>

        <div className="p-6 space-y-6">
          {tab === 'profile' && (
            <>
              <p className="text-sm text-[#49554d] leading-relaxed">{pro.bio}</p>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-[#e5e0d5]">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#6c756e]">
                    Rating
                  </div>
                  <div className="text-lg font-bold text-[#14261e] font-mono tabular-nums">
                    {pro.rating.toFixed(1)} / 5.0
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#6c756e]">
                    Verified Jobs
                  </div>
                  <div className="text-lg font-bold text-[#14261e] font-mono tabular-nums">
                    {pro.reviewsCount}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#6c756e]">
                    Standard Rate
                  </div>
                  <div className="text-lg font-bold text-[#115e4d] font-mono tabular-nums">
                    {formatInr(pro.hourlyRateInr)}/hr
                  </div>
                </div>
              </div>

              {pro.sampleBeforeUrl && pro.sampleAfterUrl && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#14261e]">
                      Recent Before → After Proof Sample
                    </span>
                    <span className="text-xs text-[#5c665f]">Drag slider to inspect</span>
                  </div>

                  <div className="relative w-full aspect-[16/10] overflow-hidden border border-[#e5e0d5] bg-[#14261e] select-none">
                    <img
                      src={pro.sampleAfterUrl}
                      alt="Sample after work"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ width: `${sliderPos}%` }}
                    >
                      <img
                        src={pro.sampleBeforeUrl}
                        alt="Sample before work"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover max-w-none"
                        style={{ width: '100%', height: '100%' }}
                      />
                    </div>
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-white"
                      style={{ left: `${sliderPos}%` }}
                    />
                    <span className="absolute bottom-3 left-3 bg-[#14261e]/85 text-white font-mono text-[10px] uppercase px-2.5 py-1">
                      Before
                    </span>
                    <span className="absolute bottom-3 right-3 bg-[#115e4d]/90 text-white font-mono text-[10px] uppercase px-2.5 py-1">
                      After
                    </span>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sliderPos}
                    onChange={(e) => setSliderPos(Number(e.target.value))}
                    className="w-full accent-[#eb6a48] cursor-pointer"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTab('feedback')}
                  className="px-4 py-2.5 border border-[#ddd7ca] hover:border-[#14261e] text-[#14261e] font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
                >
                  Read &amp; Give Feedback ({workerReviews.length})
                </button>
                <button
                  type="button"
                  disabled={!pro.available}
                  onClick={() => setTab('book')}
                  className={`px-6 py-2.5 font-mono text-xs uppercase tracking-wider font-semibold ${
                    pro.available
                      ? 'bg-[#14261e] hover:bg-[#1f3b2e] text-white cursor-pointer'
                      : 'bg-[#ebe7dd] text-[#9b968a] cursor-not-allowed'
                  }`}
                >
                  {pro.available ? 'Book This Pro' : 'Currently Offline'}
                </button>
              </div>
            </>
          )}

          {tab === 'feedback' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => void handleReviewSubmit(e)}
                className="bg-[#f7f4ee] border border-[#e5e0d5] p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif-display text-lg font-bold text-[#14261e]">
                    Leave Feedback for {pro.displayName}
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        onClick={() => setReviewRating(starVal)}
                        className="p-1 cursor-pointer"
                        aria-label={`Rate ${starVal} stars`}
                      >
                        <Star
                          className={`w-4 h-4 ${
                            starVal <= reviewRating
                              ? 'fill-[#eb6a48] text-[#eb6a48]'
                              : 'text-[#9b968a]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {err && (
                  <div className="bg-red-50 border border-red-200 text-red-800 text-xs p-2.5">
                    {err}
                  </div>
                )}
                {reviewStatus && (
                  <div className="bg-[#edf7f4] border border-[#b7dfd4] text-[#115e4d] text-xs p-2.5">
                    {reviewStatus}
                  </div>
                )}

                <select
                  value={reviewTag}
                  onChange={(e) => setReviewTag(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
                >
                  <option value="On-Time GPS & Clean Finish">On-Time GPS &amp; Clean Finish</option>
                  <option value="Spotless Photo Proof">Spotless Photo Proof</option>
                  <option value="Fair Pricing">Fair Pricing</option>
                  <option value="Clear Diagnosis">Clear Diagnosis</option>
                </select>

                <textarea
                  rows={2}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share how this pro handled arrival, repair quality, and Before/After photos..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={reviewBusy}
                    className="px-5 py-2 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {reviewBusy
                      ? 'Submitting...'
                      : currentUserUid
                        ? 'Post Feedback'
                        : 'Sign In & Post'}
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {workerReviews.length === 0 ? (
                  <p className="text-xs text-[#5c665f] text-center py-4">
                    No client reviews yet for {pro.displayName}.
                  </p>
                ) : (
                  workerReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white border border-[#e5e0d5] p-4 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#14261e]">
                          {rev.authorName} ·{' '}
                          <span className="text-[#115e4d] font-mono">{rev.workQualityTag}</span>
                        </span>
                        <span className="font-mono font-bold text-[#14261e] flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-[#eb6a48] text-[#eb6a48]" />
                          {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="text-[#49554d] leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
                      <div className="text-[10px] font-mono text-[#6c756e]">
                        {formatTimestamp(rev.createdAt)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'book' && (
            <form onSubmit={(e) => void handleBookSubmit(e)} className="space-y-4">
              {!currentUserUid && (
                <div className="bg-[#f7f4ee] border border-[#e5e0d5] p-3.5 text-xs text-[#49554d] flex items-center justify-between gap-4">
                  <span>
                    Sign in with your email and password to confirm booking and lock escrow
                    payment.
                  </span>
                  <button
                    type="button"
                    onClick={() => void onRequireSignIn()}
                    className="px-3 py-1.5 bg-[#14261e] text-white font-mono text-[11px] uppercase tracking-wider shrink-0 cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {err && (
                <div className="bg-red-50 border border-red-200 text-red-800 text-xs p-3">
                  {err}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Job Title
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Escrow Amount (INR)
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={payoutInr}
                    onChange={(e) => setPayoutInr(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                    Site / Building Name
                  </label>
                  <input
                    required
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#ddd7ca] text-[#14261e]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-mono text-[11px] uppercase tracking-wider text-[#5c665f] flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    Full Address &amp; GPS Geofence
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleUseMyGps()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#115e4d] hover:underline cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    Pin My Current GPS
                  </button>
                </div>
                <input
                  required
                  value={siteAddress}
                  onChange={(e) => setSiteAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
                />
                <div className="text-[11px] font-mono text-[#6c756e] mt-1">
                  Site Geofence Coordinates: {targetLat}, {targetLng} (±250m)
                </div>
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Work Details &amp; Proof Checklist
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue and what Before/After photos should confirm..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-4 border-t border-[#e5e0d5]">
                <span className="text-xs text-[#5c665f] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#115e4d]" />
                  Payment releases only after Before &amp; After proof
                </span>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Booking...' : currentUserUid ? 'Confirm Booking' : 'Sign In & Book'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
