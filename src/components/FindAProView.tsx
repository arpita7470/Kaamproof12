import React, { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, MapPin, Search, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import {
  SAMPLE_PANEL_AFTER,
  SAMPLE_PANEL_BEFORE,
  SAMPLE_SOLAR_AFTER,
  SAMPLE_SOLAR_BEFORE,
} from '../services/kaamproofService';
import type { AccountSignupType, AuthModalMode, ProCategory, WorkerShowcaseProfile } from '../types';
import { formatInr } from '../utils/validation';

interface FindAProViewProps {
  pros: WorkerShowcaseProfile[];
  onViewProfile: (pro: WorkerShowcaseProfile, openBooking?: boolean) => void;
  onOpenSampleProof: () => void;
  onOpenAuth?: (mode: AuthModalMode, accountType: AccountSignupType) => void;
}

const CATEGORIES: Array<{ code: string; id: 'All' | ProCategory; label: string }> = [
  { code: '01', id: 'All', label: 'All work' },
  { code: '02', id: 'Cooling', label: 'Cooling' },
  { code: '03', id: 'Home care', label: 'Home care' },
  { code: '04', id: 'Repairs', label: 'Repairs' },
  { code: '05', id: 'Moving', label: 'Moving' },
];

const SHOWCASE_CASES = [
  {
    id: 'panel',
    code: 'CASE 01',
    title: 'Split AC & Distribution Panel Servicing',
    area: 'Sushant Lok Phase I · Gurugram',
    workerUid: 'pro_arjun_mehta',
    workerName: 'Arjun Mehta',
    gpsDelta: '6m from site pin',
    duration: '1h 58m',
    payoutInr: 1950,
    txRef: 'KP-PAY-8410C',
    beforeUrl: SAMPLE_PANEL_BEFORE,
    afterUrl: SAMPLE_PANEL_AFTER,
    summary:
      'Replaced corroded circuit ties, traced and labelled breakers A1–C5, and balanced cooling load before payment release.',
  },
  {
    id: 'solar',
    code: 'CASE 02',
    title: 'Rooftop Solar & Exterior Deep Clean',
    area: 'DLF CyberCity Phase II · Gurugram',
    workerUid: 'pro_neha_yadav',
    workerName: 'Neha Yadav',
    gpsDelta: '8m from site pin',
    duration: '1h 34m',
    payoutInr: 1850,
    txRef: 'KP-PAY-9482A1',
    beforeUrl: SAMPLE_SOLAR_BEFORE,
    afterUrl: SAMPLE_SOLAR_AFTER,
    summary:
      'Completed deionized wash across all 48 rooftop modules with side-by-side optical clarity verification.',
  },
];

export function FindAProView({
  pros,
  onViewProfile,
  onOpenSampleProof,
  onOpenAuth,
}: FindAProViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProCategory>('All');
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);
  const [sliderPos, setSliderPos] = useState(52);

  const activeCase = SHOWCASE_CASES[activeCaseIdx] || SHOWCASE_CASES[0];

  const filteredPros = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pros.filter((pro) => {
      if (selectedCategory !== 'All' && pro.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        pro.displayName.toLowerCase().includes(q) ||
        pro.specialty.toLowerCase().includes(q) ||
        pro.area.toLowerCase().includes(q) ||
        pro.category.toLowerCase().includes(q) ||
        pro.bio.toLowerCase().includes(q)
      );
    });
  }, [pros, selectedCategory, searchQuery]);

  const handleFindHelpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = document.getElementById('pros-directory');
    target?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-20 pb-16">
      {/* HERO SECTION */}
      <section className="max-w-6xl mx-auto px-6 pt-10 lg:pt-14 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Left Copy & Search */}
        <div className="lg:col-span-6 space-y-6">
          <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#5c665f] font-medium">
            Trusted help, close to home
          </p>

          <h1
            className="font-serif-display text-5xl sm:text-6xl font-bold tracking-tight text-[#14261e] leading-[1.03]"
            style={{ textWrap: 'balance' }}
          >
            Get it done.
            <br />
            <span className="text-[#eb6a48]">See the proof.</span>
          </h1>

          <p className="text-base text-[#49554d] max-w-lg leading-relaxed">
            Book a verified local professional in Gurugram. Follow the work live, see what
            changed, and pay when the job is visible.
          </p>

          <form
            onSubmit={handleFindHelpSubmit}
            className="flex items-stretch bg-[#fdfbf7] border border-[#ddd7ca] focus-within:border-[#14261e] transition-colors p-1.5 max-w-lg shadow-[0_8px_24px_-18px_rgba(20,38,30,0.22)]"
          >
            <div className="flex items-center pl-3 pr-2 text-[#115e4d]">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder='Try "AC service" or "cleaning"'
              className="flex-1 bg-transparent px-2 py-2.5 text-sm text-[#14261e] placeholder:text-[#8b877d] focus:outline-none min-w-0"
            />
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#eb6a48] hover:bg-[#d95836] text-white font-mono text-xs font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Find help
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[#5c665f]">
            <span>
              <strong className="font-semibold text-[#14261e] tabular-nums">4.8/5</strong> average
              rating
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-semibold text-[#14261e] tabular-nums">2,400+</strong> jobs
              documented
            </span>
            <span aria-hidden="true">·</span>
            <strong className="font-semibold text-[#14261e]">Pay after proof</strong>
          </div>
        </div>

        {/* Right Architectural Forest-Teal Panel */}
        <div className="lg:col-span-6">
          <div className="kp-grid-bg relative aspect-[4/3] w-full p-6 sm:p-8 flex flex-col justify-between overflow-hidden border border-[#0d4a3c] shadow-[0_24px_48px_-24px_rgba(17,94,77,0.5)]">
            {/* Top floating verification card */}
            <div className="flex items-start justify-between gap-4 relative z-10">
              <button
                type="button"
                onClick={onOpenSampleProof}
                className="bg-[#fdfbf7] border border-[#e5e0d5] px-4 py-3 flex items-center gap-3.5 text-left shadow-[0_12px_28px_-14px_rgba(20,38,30,0.45)] hover:-translate-y-0.5 transition-transform duration-200 cursor-pointer"
              >
                <span className="w-8 h-8 rounded-full bg-[#115e4d] text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
                <span>
                  <span className="block font-mono text-[10px] tracking-[0.12em] uppercase text-[#6c756e]">
                    Work verified
                  </span>
                  <span className="block text-sm font-semibold text-[#14261e]">
                    Before → after
                  </span>
                </span>
              </button>

              <span className="font-mono text-[11px] tracking-[0.14em] text-[#b4d6cd] pt-2">
                03 / PROOF
              </span>
            </div>

            {/* Architectural House SVG + Dashed GPS Arrival Path */}
            <div className="relative flex-1 flex items-center justify-center my-2">
              <svg
                viewBox="0 0 420 230"
                className="w-full max-w-[360px] h-auto"
                aria-hidden="true"
              >
                {/* House shadow */}
                <ellipse cx="210" cy="218" rx="112" ry="5" fill="rgba(12, 46, 37, 0.35)" />
                {/* House body */}
                <polygon points="210,18 98,94 322,94" fill="#f7f4ee" />
                <rect x="110" y="94" width="200" height="122" fill="#f7f4ee" />
                <line
                  x1="126"
                  y1="104"
                  x2="294"
                  y2="104"
                  stroke="#d5cfc2"
                  strokeWidth="1.5"
                />
                {/* Window */}
                <rect
                  x="148"
                  y="124"
                  width="54"
                  height="54"
                  fill="#fdfbf7"
                  stroke="#115e4d"
                  strokeWidth="6"
                />
                <line x1="175" y1="124" x2="175" y2="178" stroke="#115e4d" strokeWidth="2.5" />
                <line x1="148" y1="151" x2="202" y2="151" stroke="#115e4d" strokeWidth="2.5" />
                {/* Terracotta door */}
                <rect x="234" y="144" width="44" height="72" fill="#eb6a48" />
                <circle cx="243" cy="182" r="2.5" fill="#fdfbf7" />
                {/* Minimal plant accent */}
                <polygon points="282,216 290,182 298,216" fill="#115e4d" />
                <polygon points="292,216 300,192 308,216" fill="#115e4d" />
                {/* Dashed GPS Route Path */}
                <line
                  x1="28"
                  y1="196"
                  x2="386"
                  y2="128"
                  stroke="#eb6a48"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                />
                <circle cx="38" cy="194" r="7" fill="#fdfbf7" />
                <circle cx="38" cy="194" r="3.5" fill="#eb6a48" />
                <circle cx="195" cy="164" r="4" fill="#eb6a48" />
                <circle cx="382" cy="129" r="6" fill="#115e4d" stroke="#fdfbf7" strokeWidth="3" />
              </svg>
            </div>

            {/* Bottom step + live arrival card */}
            <div className="flex items-end justify-between gap-4 relative z-10">
              <span className="font-mono text-[11px] tracking-[0.14em] text-[#b4d6cd] pb-1">
                01 / BOOK
              </span>

              <button
                type="button"
                onClick={() => pros[0] && onViewProfile(pros[0], false)}
                className="bg-[#fdfbf7] border border-[#e5e0d5] px-4 py-3 flex items-center gap-3.5 text-left shadow-[0_12px_28px_-14px_rgba(20,38,30,0.45)] hover:-translate-y-0.5 transition-transform duration-200 cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-[#eb6a48] text-white font-mono text-xs font-semibold flex items-center justify-center shrink-0">
                  AM
                </span>
                <span>
                  <span className="block font-mono text-[10px] tracking-[0.12em] uppercase text-[#6c756e]">
                    Arjun is on the way
                  </span>
                  <span className="block text-sm font-semibold text-[#14261e]">
                    Arriving in 18 min
                  </span>
                </span>
                <ArrowUpRight className="w-4 h-4 text-[#eb6a48] ml-1 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORY SELECTION STRIP */}
      <section className="max-w-6xl mx-auto px-6 pt-10 border-t border-[#e5e0d5] space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#5c665f]">
              Start with the work
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
              Small fix. Big relief.
            </h2>
          </div>
          <p className="text-sm text-[#5c665f] max-w-sm leading-relaxed">
            From an AC that quit on the hottest day to a sink that will not drain, ask for the
            work you can see.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`p-5 text-left border transition-all duration-200 flex flex-col justify-between min-h-[112px] cursor-pointer ${
                  active
                    ? 'bg-[#14261e] border-[#14261e] text-white shadow-[0_10px_24px_-16px_rgba(20,38,30,0.4)]'
                    : 'bg-[#fdfbf7] border-[#e5e0d5] text-[#14261e] hover:border-[#14261e] hover:-translate-y-0.5'
                }`}
              >
                <span className="font-mono text-xs text-[#eb6a48]">{cat.code}</span>
                <span className="text-sm font-semibold">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* WORKER PROFILE EXAMPLES DIRECTORY */}
      <section
        id="pros-directory"
        className="max-w-6xl mx-auto px-6 pt-10 border-t border-[#e5e0d5] space-y-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#5c665f]">
              People you can count on
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
              Ready when you are
            </h2>
          </div>
          <span className="font-mono text-xs tracking-[0.12em] uppercase text-[#5c665f] tabular-nums">
            {filteredPros.length} {filteredPros.length === 1 ? 'professional' : 'professionals'}
          </span>
        </div>

        {filteredPros.length === 0 ? (
          <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#14261e]">
              No professionals matched &ldquo;{searchQuery}&rdquo; in {selectedCategory}.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
              }}
              className="px-4 py-2 text-xs font-mono uppercase tracking-wider bg-[#14261e] text-white cursor-pointer"
            >
              Show All Work
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPros.map((pro) => (
              <article
                key={pro.uid}
                className="kp-card-hover bg-[#fdfbf7] border border-[#e5e0d5] p-6 flex flex-col justify-between gap-6"
              >
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className="w-12 h-12 rounded-full text-white font-mono text-sm font-semibold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: pro.avatarBg || '#1d8a7e' }}
                      >
                        {pro.initials}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] uppercase text-[#115e4d] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{pro.verified ? 'Verified' : 'Pending Verification'}</span>
                        </div>
                        <h3 className="font-serif-display text-xl font-bold text-[#14261e] truncate mt-0.5">
                          {pro.displayName}
                        </h3>
                        <p className="text-xs text-[#5c665f] truncate">
                          {pro.specialty} · {pro.area}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`font-mono text-[10px] tracking-[0.12em] uppercase font-semibold whitespace-nowrap shrink-0 pt-1 ${
                        pro.available ? 'text-[#115e4d]' : 'text-[#c44d34]'
                      }`}
                    >
                      {pro.available ? 'Available' : 'Offline'}
                    </span>
                  </div>

                  <p className="text-sm text-[#49554d] leading-relaxed">{pro.bio}</p>
                </div>

                <div className="space-y-4">
                  <div className="pt-4 border-t border-[#e5e0d5] flex items-center justify-between text-xs text-[#5c665f] font-mono tabular-nums">
                    <span>
                      <strong className="text-sm text-[#14261e] font-sans font-bold">
                        {pro.rating.toFixed(1)}
                      </strong>{' '}
                      rating
                    </span>
                    <span>{pro.reviewsCount} reviews</span>
                    <span className="font-semibold text-[#14261e]">
                      {formatInr(pro.hourlyRateInr)}/hr
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => onViewProfile(pro, false)}
                      className="inline-flex items-center gap-1 font-mono text-[11px] tracking-[0.1em] uppercase font-semibold text-[#115e4d] hover:text-[#14261e] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>View profile</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#eb6a48]" />
                    </button>

                    <button
                      type="button"
                      disabled={!pro.available}
                      onClick={() => onViewProfile(pro, true)}
                      className={`px-4 py-2.5 font-mono text-[11px] tracking-[0.1em] uppercase font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        pro.available
                          ? 'bg-[#14261e] hover:bg-[#1f3b2e] text-white cursor-pointer'
                          : 'bg-[#ebe7dd] text-[#9b968a] cursor-not-allowed'
                      }`}
                    >
                      {pro.available ? 'Book this pro' : 'Not available'}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* INTERACTIVE BEFORE -> AFTER FIELD PROOF SHOWCASE */}
      <section className="max-w-6xl mx-auto px-6 pt-10 border-t border-[#e5e0d5] space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#115e4d] font-semibold">
              Evidence before payment
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
              Inspect real field work, side by side.
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {SHOWCASE_CASES.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveCaseIdx(idx)}
                className={`px-4 py-2 font-mono text-[11px] tracking-[0.1em] uppercase border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCaseIdx === idx
                    ? 'bg-[#14261e] border-[#14261e] text-white font-semibold'
                    : 'bg-[#fdfbf7] border-[#e5e0d5] text-[#5c665f] hover:border-[#14261e] hover:text-[#14261e]'
                }`}
              >
                {item.code} · {item.workerName.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#fdfbf7] border border-[#e5e0d5] grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Interactive Split Comparison Slider */}
          <div className="lg:col-span-7 p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-[#e5e0d5] space-y-4">
            <div className="relative w-full aspect-[16/10] overflow-hidden border border-[#e5e0d5] bg-[#14261e] select-none">
              <img
                src={activeCase.afterUrl}
                alt={`After completion: ${activeCase.title}`}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${sliderPos}%` }}
              >
                <img
                  src={activeCase.beforeUrl}
                  alt={`Before work started: ${activeCase.title}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover max-w-none"
                  style={{ width: '100%', height: '100%' }}
                />
              </div>
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
                style={{ left: `${sliderPos}%` }}
              />
              <span className="absolute bottom-3 left-3 bg-[#14261e]/90 text-white font-mono text-[10px] tracking-wider uppercase px-2.5 py-1">
                Before arrival
              </span>
              <span className="absolute bottom-3 right-3 bg-[#115e4d]/95 text-white font-mono text-[10px] tracking-wider uppercase px-2.5 py-1">
                After completion
              </span>
            </div>

            <div className="flex items-center gap-4">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#5c665f] flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#eb6a48]" />
                Compare proof
              </span>
              <input
                type="range"
                min={5}
                max={95}
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                aria-label="Drag to compare before and after field work"
                className="w-full accent-[#eb6a48] cursor-pointer"
              />
            </div>
          </div>

          {/* Case Details & Escrow Evidence Summary */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="font-mono text-[11px] tracking-[0.12em] uppercase text-[#5c665f]">
                {activeCase.code} · {activeCase.area}
              </div>
              <h3 className="font-serif-display text-2xl font-bold text-[#14261e] leading-snug">
                {activeCase.title}
              </h3>
              <p className="text-sm text-[#49554d] leading-relaxed">{activeCase.summary}</p>
            </div>

            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 py-4 border-y border-[#e5e0d5]">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#6c756e]">
                    GPS Check-In Match
                  </div>
                  <div className="text-sm font-mono font-semibold text-[#115e4d] mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {activeCase.gpsDelta}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#6c756e]">
                    Escrow Released
                  </div>
                  <div className="text-sm font-mono tabular-nums font-bold text-[#14261e] mt-0.5">
                    {formatInr(activeCase.payoutInr)} · {activeCase.duration}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="text-xs text-[#5c665f] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#115e4d] shrink-0" />
                  <span className="font-mono">{activeCase.txRef}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const matchedPro =
                      pros.find((p) => p.uid === activeCase.workerUid) || pros[0];
                    if (matchedPro) onViewProfile(matchedPro, false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-[11px] tracking-[0.1em] uppercase font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>View {activeCase.workerName.split(' ')[0]}&rsquo;s Profile</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#eb6a48]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-STEP HOW IT WORKS */}
      <section className="max-w-6xl mx-auto px-6 pt-10 border-t border-[#e5e0d5] space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#5c665f]">
              How payment protection works
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#14261e]">
              Three steps. Zero guesswork.
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 border border-[#e5e0d5] bg-[#fdfbf7] divide-y md:divide-y-0 md:divide-x divide-[#e5e0d5]">
          <div className="p-7 space-y-3">
            <span className="font-mono text-xs font-semibold text-[#eb6a48]">01 / BOOK</span>
            <h3 className="font-serif-display text-xl font-bold text-[#14261e]">
              Book &amp; lock escrow
            </h3>
            <p className="text-sm text-[#49554d] leading-relaxed">
              Choose a verified specialist, pin your exact service coordinates, and hold the agreed
              payout safely in escrow until proof arrives.
            </p>
          </div>

          <div className="p-7 space-y-3">
            <span className="font-mono text-xs font-semibold text-[#115e4d]">02 / TRACK</span>
            <h3 className="font-serif-display text-xl font-bold text-[#14261e]">
              GPS arrival &amp; Before photo
            </h3>
            <p className="text-sm text-[#49554d] leading-relaxed">
              Your technician logs a live GPS check-in within site range and captures a timestamped
              Before Work photograph before starting repairs.
            </p>
          </div>

          <div className="p-7 space-y-3">
            <span className="font-mono text-xs font-semibold text-[#eb6a48]">03 / VERIFY</span>
            <h3 className="font-serif-display text-xl font-bold text-[#14261e]">
              Inspect After proof &amp; pay
            </h3>
            <p className="text-sm text-[#49554d] leading-relaxed">
              Compare Before and After photos side by side. Operations approves the work evidence
              and releases the payout directly to the worker&rsquo;s UPI.
            </p>
            {onOpenAuth && (
              <div className="pt-2 flex flex-wrap items-center gap-4 font-mono text-[10px] uppercase tracking-wider font-semibold">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup', 'customer')}
                  className="text-[#14261e] underline hover:text-[#eb6a48] cursor-pointer"
                >
                  Customer Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup', 'worker')}
                  className="text-[#115e4d] underline hover:text-[#14261e] cursor-pointer"
                >
                  Worker Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
