import React, { useState } from 'react';
import {
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  Printer,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { payForTaskEscrow } from '../services/kaamproofService';
import type { FieldTask } from '../types';
import { formatInr } from '../utils/validation';

interface PaymentModalProps {
  task: FieldTask;
  onClose: () => void;
  onSuccess?: (txRef: string) => void;
}

type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'cash_on_proof';

const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI'];
const BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra'];

export function PaymentModal({ task, onClose, onSuccess }: PaymentModalProps) {
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [upiApp, setUpiApp] = useState('Google Pay');
  const [upiId, setUpiId] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [bank, setBank] = useState('HDFC Bank');

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    txRef: string;
    paidAmountInr: number;
    escrowFeeInr: number;
    methodLabel: string;
    meta: string;
  } | null>(null);

  const fee = method === 'cash_on_proof' ? 0 : Math.round(task.payoutInr * 0.05);
  const totalPayable = task.payoutInr + fee;

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let meta = '';
    if (method === 'upi') {
      const cleaned = upiId.trim();
      if (!cleaned || !cleaned.includes('@')) {
        setError('Please enter a valid UPI ID (for example, name@okaxis or 9876543210@ybl).');
        return;
      }
      meta = `${upiApp} · ${cleaned}`;
    } else if (method === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12) {
        setError('Please enter a valid debit or credit card number.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setError('Please enter card expiry in MM/YY format.');
        return;
      }
      if (cardCvv.replace(/\D/g, '').length < 3) {
        setError('Please enter a valid 3 or 4 digit CVV.');
        return;
      }
      // Never transmit raw card numbers or CVV — store only masked last 4 digits
      meta = `${cardName.trim() || 'Card'} · •••• ${digits.slice(-4)}`;
    } else if (method === 'netbanking') {
      meta = `Net Banking · ${bank}`;
    } else {
      meta = 'Pay Cash After Before/After Proof';
    }

    setProcessing(true);
    try {
      const res = await payForTaskEscrow({
        taskId: task.id,
        method,
        paymentMeta: meta,
      });
      setReceipt({
        txRef: res.txRef,
        paidAmountInr: res.paidAmountInr,
        escrowFeeInr: res.escrowFeeInr,
        methodLabel:
          method === 'upi'
            ? 'UPI Escrow'
            : method === 'card'
              ? 'Card Escrow'
              : method === 'netbanking'
                ? 'Net Banking Escrow'
                : 'Cash on Proof Reservation',
        meta,
      });
      onSuccess?.(res.txRef);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete payment. Please retry.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14261e]/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Escrow Payment Checkout"
    >
      <div className="bg-[#fdfbf7] border border-[#14261e] w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="bg-[#14261e] text-white px-6 py-4 flex items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#b4d6cd] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#eb6a48]" />
              <span>KaamProof Escrow Checkout</span>
            </div>
            <h2 className="font-serif-display text-xl font-bold truncate">{task.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment checkout"
            className="p-1.5 text-[#b4d6cd] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {receipt ? (
            <div className="space-y-5 text-center py-3">
              <div className="w-14 h-14 rounded-full bg-[#115e4d]/10 text-[#115e4d] mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif-display text-2xl font-bold text-[#14261e]">
                  Payment Secured in Escrow
                </h3>
                <p className="text-xs text-[#49554d]">
                  Amount is safely locked and will only release to <strong>{task.assignedToName}</strong>{' '}
                  after Before &amp; After photo proof is verified.
                </p>
              </div>

              <div className="bg-[#f7f4ee] border border-[#e5e0d5] p-4 text-left space-y-2 text-xs font-mono">
                <div className="flex justify-between gap-2">
                  <span className="text-[#5c665f]">Transaction Ref</span>
                  <span className="font-bold text-[#115e4d]">{receipt.txRef}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#5c665f]">Method</span>
                  <span className="text-[#14261e]">{receipt.methodLabel}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#5c665f]">Details</span>
                  <span className="text-[#14261e] truncate max-w-[220px]">{receipt.meta}</span>
                </div>
                <div className="flex justify-between gap-2 pt-2 border-t border-[#e5e0d5] text-sm">
                  <span className="text-[#14261e] font-semibold">Total Paid</span>
                  <span className="font-bold text-[#14261e] tabular-nums">
                    {formatInr(receipt.paidAmountInr)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#14261e] text-[#14261e] font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Receipt
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 bg-[#14261e] hover:bg-[#1f3b2e] text-white font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handlePay(e)} className="space-y-5">
              {/* Summary Bar */}
              <div className="bg-[#f7f4ee] border border-[#e5e0d5] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#5c665f]">Worker</div>
                  <div className="font-semibold text-[#14261e] truncate">{task.assignedToName}</div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#5c665f]">Service Fee (5%)</div>
                  <div className="font-mono font-semibold text-[#14261e] tabular-nums">
                    {formatInr(fee)}
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="font-mono text-[10px] uppercase text-[#5c665f]">Total Payable</div>
                  <div className="font-serif-display text-xl font-bold text-[#eb6a48] tabular-nums">
                    {formatInr(totalPayable)}
                  </div>
                </div>
              </div>

              {/* Payment Method Tabs */}
              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5c665f] font-semibold">
                  Select Payment Option
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'upi' as const, label: 'UPI', icon: Smartphone },
                    { id: 'card' as const, label: 'Card', icon: CreditCard },
                    { id: 'netbanking' as const, label: 'Net Bank', icon: Building2 },
                    { id: 'cash_on_proof' as const, label: 'Cash', icon: Banknote },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = method === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setMethod(opt.id);
                          setError(null);
                        }}
                        className={`p-3 border text-center transition-colors cursor-pointer flex flex-col items-center gap-1.5 ${
                          active
                            ? 'border-[#14261e] bg-[#14261e] text-white'
                            : 'border-[#ddd7ca] bg-white text-[#49554d] hover:border-[#14261e]'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-[#eb6a48]' : 'text-[#115e4d]'}`} />
                        <span className="font-mono text-[11px] uppercase tracking-wider font-semibold">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Method-specific Inputs */}
              {method === 'upi' && (
                <div className="space-y-3 bg-white border border-[#e5e0d5] p-4">
                  <div className="flex flex-wrap gap-1.5">
                    {UPI_APPS.map((app) => (
                      <button
                        key={app}
                        type="button"
                        onClick={() => setUpiApp(app)}
                        className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                          upiApp === app
                            ? 'border-[#115e4d] bg-[#115e4d]/10 text-[#115e4d] font-semibold'
                            : 'border-[#ddd7ca] text-[#5c665f] hover:border-[#14261e]'
                        }`}
                      >
                        {app}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                      Enter UPI ID
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="example@okaxis"
                      className="w-full px-3 py-2.5 text-sm bg-[#fdfbf7] border border-[#ddd7ca] focus:border-[#14261e] focus:outline-none text-[#14261e]"
                    />
                  </div>
                </div>
              )}

              {method === 'card' && (
                <div className="space-y-3 bg-white border border-[#e5e0d5] p-4">
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                      Cardholder Name
                    </label>
                    <input
                      type="text"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      placeholder="Name on card"
                      className="w-full px-3 py-2 text-sm bg-[#fdfbf7] border border-[#ddd7ca] focus:border-[#14261e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                      Card Number
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={19}
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value.replace(/[^\d\s]/g, ''))}
                      placeholder="1234 5678 9012 3456"
                      className="w-full px-3 py-2 text-sm font-mono bg-[#fdfbf7] border border-[#ddd7ca] focus:border-[#14261e] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                        Expiry (MM/YY)
                      </label>
                      <input
                        type="text"
                        maxLength={5}
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        placeholder="08/28"
                        className="w-full px-3 py-2 text-sm font-mono bg-[#fdfbf7] border border-[#ddd7ca] focus:border-[#14261e] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f] mb-1">
                        CVV
                      </label>
                      <input
                        type="password"
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                        placeholder="•••"
                        className="w-full px-3 py-2 text-sm font-mono bg-[#fdfbf7] border border-[#ddd7ca] focus:border-[#14261e] focus:outline-none"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#5c665f]">
                    Demo checkout: only the last 4 digits are recorded on your receipt.
                  </p>
                </div>
              )}

              {method === 'netbanking' && (
                <div className="space-y-2 bg-white border border-[#e5e0d5] p-4">
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                    Choose Your Bank
                  </label>
                  <select
                    value={bank}
                    onChange={(e) => setBank(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#fdfbf7] border border-[#ddd7ca] focus:border-[#14261e] focus:outline-none"
                  >
                    {BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {method === 'cash_on_proof' && (
                <div className="bg-white border border-[#e5e0d5] p-4 text-xs text-[#49554d] leading-relaxed">
                  Reserve this booking with <strong>₹0 escrow fee</strong>. You will pay{' '}
                  <strong>{formatInr(task.payoutInr)}</strong> directly in cash or UPI after
                  verifying the worker&rsquo;s Before &amp; After photos on site.
                </div>
              )}

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-800 text-xs p-3">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={processing}
                className="w-full py-3.5 bg-[#eb6a48] hover:bg-[#d95836] disabled:opacity-60 text-white font-mono text-xs uppercase tracking-[0.12em] font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {processing
                    ? 'Processing Escrow...'
                    : method === 'cash_on_proof'
                      ? `Confirm Cash on Proof · ${formatInr(totalPayable)}`
                      : `Pay ${formatInr(totalPayable)} to Escrow`}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
