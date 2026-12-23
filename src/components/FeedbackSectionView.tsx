import React, { useMemo, useState } from 'react';
import { CheckCircle2, MessageSquarePlus, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { submitWorkerReview } from '../services/kaamproofService';
import type { WorkerShowcaseProfile } from '../types';
import { formatTimestamp } from '../utils/validation';

interface FeedbackSectionViewProps {
  onOpenSignIn: () => void;
  onViewPro: (pro: WorkerShowcaseProfile) => void;
}

const QUALITY_TAGS = [
  'On-Time GPS & Clean Finish',
  'Spotless Photo Proof',
  'Fair Pricing',
  'Clear Diagnosis',
  'Polite & Careful',
];

export function FeedbackSectionView({
  onOpenSignIn,
  onViewPro,
}: FeedbackSectionViewProps) {
  const { user, profile, showcasePros, reviews, tasks } = useAuth();

  const [selectedWorkerUid, setSelectedWorkerUid] = useState(
    showcasePros[0]?.uid || 'pro_arjun_mehta',
  );
  const [filterWorkerUid, setFilterWorkerUid] = useState<string>('ALL');
  const [rating, setRating] = useState(5);
  const [qualityTag, setQualityTag] = useState(QUALITY_TAGS[0]);
  const [comment, setComment] = useState('');
  const [linkedTaskId, setLinkedTaskId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedWorker =
    showcasePros.find((p) => p.uid === selectedWorkerUid) || showcasePros[0];

  const filteredReviews = useMemo(() => {
    if (filterWorkerUid === 'ALL') return reviews;
    return reviews.filter((r) => r.workerUid === filterWorkerUid);
  }, [reviews, filterWorkerUid]);

  const avgRating = useMemo(() => {
    if (filteredReviews.length === 0) return 4.9;
    const total = filteredReviews.reduce((s, r) => s + r.rating, 0);
    return Number((total / filteredReviews.length).toFixed(1));
  }, [filteredReviews]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!user || !profile) {
      onOpenSignIn();
      return;
    }
    if (!selectedWorker) return;
    if (comment.trim().length < 3) {
      setStatusMsg({ type: 'err', text: 'Please write at least a few words of feedback.' });
      return;
    }

    setSubmitting(true);
    try {
      await submitWorkerReview({
        workerUid: selectedWorker.uid,
        workerName: selectedWorker.displayName,
        authorUid: user.uid,
        authorName: profile.displayName,
        rating,
        workQualityTag: qualityTag,
        comment: comment.trim(),
        taskId: linkedTaskId || undefined,
      });
      setComment('');
      setLinkedTaskId('');
      setStatusMsg({
        type: 'ok',
        text: `Thank you! Your ${rating}-star feedback for ${selectedWorker.displayName} is now live.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save feedback.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-[#e5e0d5]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#115e4d] font-semibold">
            Client Ratings &amp; Worker Feedback
          </p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
            Rate the work. Help neighbors hire with confidence.
          </h1>
          <p className="text-sm text-[#49554d]">
            Share honest ratings on timeliness, Before/After photo clarity, and clean execution.
            Feedback updates every worker&rsquo;s public scorecard immediately.
          </p>
        </div>

        <div className="bg-[#fdfbf7] border border-[#e5e0d5] px-5 py-3 text-right">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
            Verified Community Average
          </div>
          <div className="font-serif-display text-2xl font-bold text-[#14261e] tabular-nums">
            {avgRating} / 5.0{' '}
            <span className="font-mono text-xs font-normal text-[#5c665f]">
              ({filteredReviews.length} reviews)
            </span>
          </div>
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
        {/* Left: Submit Feedback Form */}
        <form
          onSubmit={(e) => void handleSubmitReview(e)}
          className="lg:col-span-5 bg-[#fdfbf7] border border-[#e5e0d5] p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[#e5e0d5] pb-3">
            <div>
              <h2 className="font-serif-display text-xl font-bold text-[#14261e]">
                Give Worker Feedback
              </h2>
              <p className="text-xs text-[#5c665f]">
                Reviews are linked to verified KaamProof professionals
              </p>
            </div>
            <MessageSquarePlus className="w-5 h-5 text-[#eb6a48]" />
          </div>

          <div className="space-y-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                Select Professional
              </label>
              <select
                value={selectedWorker?.uid || ''}
                onChange={(e) => setSelectedWorkerUid(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
              >
                {showcasePros.map((pro) => (
                  <option key={pro.uid} value={pro.uid}>
                    {pro.displayName} — {pro.specialty} ({pro.area})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1.5">
                Star Rating
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <button
                    key={starVal}
                    type="button"
                    onClick={() => setRating(starVal)}
                    className={`p-2 border transition-colors cursor-pointer ${
                      starVal <= rating
                        ? 'bg-[#14261e] border-[#14261e] text-[#eb6a48]'
                        : 'bg-white border-[#ddd7ca] text-[#9b968a]'
                    }`}
                    aria-label={`Rate ${starVal} stars`}
                  >
                    <Star
                      className={`w-5 h-5 ${starVal <= rating ? 'fill-[#eb6a48]' : ''}`}
                    />
                  </button>
                ))}
                <span className="font-mono text-xs font-semibold text-[#14261e] ml-2">
                  {rating}.0 / 5
                </span>
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1.5">
                Standout Quality
              </label>
              <select
                value={qualityTag}
                onChange={(e) => setQualityTag(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
              >
                {QUALITY_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>

            {tasks.length > 0 && (
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                  Link Completed Work Order (Optional)
                </label>
                <select
                  value={linkedTaskId}
                  onChange={(e) => setLinkedTaskId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#ddd7ca] text-[#14261e]"
                >
                  <option value="">General service feedback</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.siteName})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                Your Review
              </label>
              <textarea
                required
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was the work quality, punctuality, and Before/After photo proof?"
                className="w-full px-3 py-2 text-sm bg-white border border-[#ddd7ca] text-[#14261e]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? 'Posting Feedback...'
              : user
                ? 'Submit Worker Feedback'
                : 'Sign In to Post Feedback'}
          </button>
        </form>

        {/* Right: Reviews Stream */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif-display text-2xl font-bold text-[#14261e]">
              Recent Client Reviews
            </h2>
            <select
              value={filterWorkerUid}
              onChange={(e) => setFilterWorkerUid(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-[#fdfbf7] border border-[#ddd7ca] text-[#14261e]"
            >
              <option value="ALL">All Professionals ({reviews.length})</option>
              {showcasePros.map((pro) => (
                <option key={pro.uid} value={pro.uid}>
                  {pro.displayName}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            {filteredReviews.length === 0 ? (
              <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-8 text-center text-xs text-[#5c665f]">
                No reviews for this worker yet. Be the first to leave feedback on the left!
              </div>
            ) : (
              filteredReviews.map((rev) => {
                const proMatch = showcasePros.find((p) => p.uid === rev.workerUid);
                return (
                  <article
                    key={rev.id}
                    className="bg-[#fdfbf7] border border-[#e5e0d5] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#14261e]">{rev.workerName}</span>
                          <span aria-hidden="true" className="text-[#8b877d]">
                            ·
                          </span>
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#115e4d] font-semibold">
                            {rev.workQualityTag}
                          </span>
                        </div>
                        <div className="text-xs text-[#5c665f] flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#115e4d]" />
                          <span>Reviewed by {rev.authorName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{formatTimestamp(rev.createdAt)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 font-mono text-xs font-bold text-[#14261e]">
                        <Star className="w-4 h-4 fill-[#eb6a48] text-[#eb6a48]" />
                        <span>{rev.rating.toFixed(1)}</span>
                      </div>
                    </div>

                    <p className="text-sm text-[#49554d] leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>

                    {proMatch && (
                      <div className="pt-2 border-t border-[#e5e0d5] flex items-center justify-between text-xs">
                        <span className="text-[#5c665f]">
                          {proMatch.specialty} · {proMatch.area}
                        </span>
                        <button
                          type="button"
                          onClick={() => onViewPro(proMatch)}
                          className="font-mono text-[11px] uppercase tracking-wider font-semibold text-[#115e4d] hover:underline cursor-pointer"
                        >
                          View Profile / Book
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
