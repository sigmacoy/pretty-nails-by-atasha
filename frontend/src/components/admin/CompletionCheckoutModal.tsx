'use client';

import { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { formatPrice, cn } from '@/lib/utils';
import { BookingDto } from '@/types';
import { completeBookingAdmin } from '@/components/admin/bookings/types';
import { Award, Plus, X, CheckCircle2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export interface CompletionCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: BookingDto | null;
  customerName?: string;
  onCompleted: () => void;
}

/**
 * PURPOSE: Admin checkout modal shown when marking an appointment as COMPLETED.
 * Displays total payment, allows adding an extra amount with a "For?" reason,
 * and asks whether to award a loyalty stamp to the customer.
 */
export function CompletionCheckoutModal({
  isOpen,
  onClose,
  booking,
  customerName,
  onCompleted,
}: CompletionCheckoutModalProps) {
  const [showAddAmount, setShowAddAmount] = useState(false);
  const [extraAmountPhp, setExtraAmountPhp] = useState('');
  const [extraReason, setExtraReason] = useState('');
  const [addStamp, setAddStamp] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShowAddAmount(false);
      setExtraAmountPhp('');
      setExtraReason('');
      setAddStamp(true);
      setIsSubmitting(false);
    }
  }, [isOpen, booking?.id]);

  if (!booking) return null;

  const baseTotal = booking.totalPrice ?? 0;
  const downpayment = booking.downpayment ?? 0;

  const parsedExtraPhp = parseFloat(extraAmountPhp);
  const extraCentavos =
    showAddAmount && !isNaN(parsedExtraPhp) && parsedExtraPhp > 0
      ? Math.round(parsedExtraPhp * 100)
      : 0;

  const finalTotal = baseTotal + extraCentavos;
  const remainingBalance = Math.max(0, finalTotal - downpayment);

  const serviceSummary = booking.services
    ?.map((s) => s.service?.name || s.serviceId)
    .join(', ');

  const handleClearExtra = () => {
    setShowAddAmount(false);
    setExtraAmountPhp('');
    setExtraReason('');
  };

  const handleConfirmComplete = async () => {
    if (showAddAmount && extraAmountPhp.trim() !== '' && (isNaN(parsedExtraPhp) || parsedExtraPhp < 0)) {
      toast.error('Please enter a valid positive amount.');
      return;
    }

    setIsSubmitting(true);
    try {
      await completeBookingAdmin(booking.id, {
        additionalAmount: extraCentavos > 0 ? extraCentavos : undefined,
        additionalReason: extraCentavos > 0 && extraReason.trim() ? extraReason.trim() : undefined,
        addStamp,
      });

      const awardedStamps = finalTotal > 100000 ? 2 : 1;
      toast.success(
        addStamp
          ? `Appointment completed and +${awardedStamps} loyalty ${awardedStamps === 1 ? 'stamp' : 'stamps'} added.`
          : 'Appointment completed without adding a loyalty stamp.'
      );
      onCompleted();
      onClose();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(error.response?.data?.message || error.message || 'Unable to complete appointment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Complete Appointment"
      description="Review total payment, add any extra charges, and choose whether to award a loyalty stamp."
      size="md"
    >
      <div className="space-y-4 font-sans">
        {/* Client & Booking Summary */}
        <div className="bg-rose-50/50 p-4 rounded-2xl border border-rose-200/80 text-xs space-y-2">
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">Client:</span>
            <span className="font-medium text-stone-900">
              {customerName || 'Walk-in client'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">Booking ref:</span>
            <span className="font-mono font-medium text-stone-900 tabular-nums">
              #{booking.id.slice(-8)}
            </span>
          </div>
          {serviceSummary && (
            <div className="flex justify-between gap-2">
              <span className="text-stone-500 shrink-0">Services:</span>
              <span className="text-stone-900 text-right truncate max-w-[240px]">
                {serviceSummary}
              </span>
            </div>
          )}
        </div>

        {/* Payment Summary */}
        <div className="bg-white p-4 rounded-2xl border border-rose-200/80 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-800">
              Payment Summary
            </span>
            {!showAddAmount && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAddAmount(true)}
                className="h-7 px-3 text-[11px] rounded-full border-rose-300/80 text-rose-900 hover:bg-rose-50 gap-1"
              >
                <Plus className="h-3 w-3 stroke-[2]" />
                Add Amount
              </Button>
            )}
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-stone-600">
              <span>Planned Service Total</span>
              <span className="font-mono tabular-nums text-stone-900">{formatPrice(baseTotal)}</span>
            </div>

            {extraCentavos > 0 && (
              <div className="flex justify-between text-rose-900">
                <span className="truncate max-w-[220px]">
                  Added Amount{extraReason.trim() ? ` (${extraReason.trim()})` : ''}
                </span>
                <span className="font-mono tabular-nums font-medium">
                  +{formatPrice(extraCentavos)}
                </span>
              </div>
            )}

            <div className="flex justify-between text-stone-600">
              <span>Downpayment Paid</span>
              <span className="font-mono tabular-nums text-emerald-700">
                -{formatPrice(downpayment)}
              </span>
            </div>

            <div className="border-t border-rose-200/70 pt-2 mt-2 flex justify-between items-baseline">
              <span className="font-medium text-stone-800">Total Payment</span>
              <span className="font-mono text-sm font-semibold text-stone-900 tabular-nums">
                {formatPrice(finalTotal)}
              </span>
            </div>

            <div className="flex justify-between items-baseline">
              <span className="font-semibold text-rose-950">Remaining Balance Due</span>
              <span className="font-mono text-base font-bold text-rose-950 tabular-nums">
                {formatPrice(remainingBalance)}
              </span>
            </div>
          </div>

          {/* Inline Add Amount + "For?" Form */}
          {showAddAmount && (
            <div className="mt-3 pt-3 border-t border-rose-200/70 space-y-3 bg-rose-50/40 p-3 rounded-xl">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-900">
                  Additional Charge
                </span>
                <button
                  type="button"
                  onClick={handleClearExtra}
                  className="inline-flex items-center gap-1 text-[11px] text-stone-500 hover:text-stone-800"
                >
                  <X className="h-3 w-3" />
                  Remove
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Input
                  label="Amount (₱)"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="e.g. 150"
                  value={extraAmountPhp}
                  onChange={(e) => setExtraAmountPhp(e.target.value)}
                  className="h-9 text-xs bg-white"
                />
                <Input
                  label="For?"
                  type="text"
                  placeholder="e.g. Extra nail art, extensions"
                  value={extraReason}
                  onChange={(e) => setExtraReason(e.target.value)}
                  className="h-9 text-xs bg-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Loyalty Stamp Prompt */}
        <div className="bg-white p-4 rounded-2xl border border-rose-200/80 space-y-2.5">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-rose-800 stroke-[1.75]" />
            <span className="text-xs font-semibold text-stone-900">
              Add loyalty stamp to this customer?
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAddStamp(true)}
              className={cn(
                'flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-medium transition-colors',
                addStamp
                  ? 'bg-rose-900 text-white border-rose-900 shadow-xs'
                  : 'bg-white text-stone-700 border-rose-200/80 hover:bg-rose-50/60'
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5 stroke-[1.75]" />
              {finalTotal > 100000 ? 'Yes, Add 2 Stamps' : 'Yes, Add Stamp'}
            </button>
            <button
              type="button"
              onClick={() => setAddStamp(false)}
              className={cn(
                'flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-medium transition-colors',
                !addStamp
                  ? 'bg-stone-800 text-white border-stone-800 shadow-xs'
                  : 'bg-white text-stone-700 border-rose-200/80 hover:bg-stone-50'
              )}
            >
              No, Skip Stamp
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-10 px-5 rounded-full border-rose-200/80 text-stone-700"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleConfirmComplete}
            disabled={isSubmitting}
            className="h-10 px-6 rounded-full bg-rose-900 hover:bg-rose-950 text-white gap-1.5"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Completing...
              </>
            ) : (
              'Complete Appointment'
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default CompletionCheckoutModal;
