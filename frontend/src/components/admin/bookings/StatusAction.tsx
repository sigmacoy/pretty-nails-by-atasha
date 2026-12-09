'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, Check, Calendar, Clock, Bell, Eye, Image as ImageIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { cn } from '@/lib/utils';
import { BookingStatus } from '@/types';
import { transitionBookingStatus, adminRescheduleBooking } from './types';
import { toast } from 'sonner';
import { formatDateShort, formatTime } from '@/lib/utils';
import { AvailabilitySlotDto } from '@/types';

interface StatusActionProps {
  bookingId: string;
  userId: string;
  currentStatus: BookingStatus;
  onStatusChange: (bookingId: string, status: BookingStatus) => void;
  onReschedule?: (bookingId: string, data: { appointmentDate: string; startTime: string; endTime?: string }) => void;
  totalDuration?: number;
  hasProof?: boolean;
  onViewProof?: () => void;
  hasInspiration?: boolean;
  onViewInspiration?: () => void;
  onRequestComplete?: () => void;
}

const STATUS_OPTIONS: { value: BookingStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'NO_SHOW', label: 'No show' },
];

function getStatusBadgeStyle(status: BookingStatus) {
  switch (status) {
    case 'CONFIRMED':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200/40';
    case 'PENDING':
      return 'bg-amber-50 text-amber-800 border-amber-200/40';
    case 'COMPLETED':
      return 'bg-stone-100 text-stone-700 border-stone-200/60';
    case 'CANCELLED':
      return 'bg-rose-50 text-rose-800 border-rose-200/40';
    case 'NO_SHOW':
      return 'bg-stone-100 text-stone-600 border-stone-200';
    default:
      return 'bg-stone-100 text-stone-700 border-stone-200';
  }
}

function getSentenceLabel(status: BookingStatus): string {
  switch (status) {
    case 'PENDING':
      return 'Pending';
    case 'CONFIRMED':
      return 'Confirmed';
    case 'COMPLETED':
      return 'Completed';
    case 'CANCELLED':
      return 'Cancelled';
    case 'NO_SHOW':
      return 'No show';
    default:
      return status;
  }
}

/**
 * PURPOSE: Renders status action trigger and management modal (status transitions, reschedule, notify, proof/inspiration) for an admin booking row.
 * PARAMS: props (StatusActionProps) - bookingId, userId, currentStatus, onStatusChange, optional onReschedule, totalDuration, and proof/inspiration/complete callbacks.
 * RETURNS: JSX.Element - Status button and management modals.
 * SIDE EFFECTS: Calls transitionBookingStatus(), adminRescheduleBooking(), adminApi.sendNotification(), and invokes onStatusChange or onRequestComplete.
 * CALLED BY / CALLS: Used by BookingsTable.
 * GOTCHAS: None.
 */
export function StatusAction({
                               bookingId,
                               userId,
                               currentStatus,
                               onStatusChange,
                               onReschedule,
                               totalDuration,
                               hasProof = false,
                               onViewProof,
                               hasInspiration = false,
                               onViewInspiration,
                               onRequestComplete,
                             }: StatusActionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // Cancellation / No-Show reason modal
  const [reasonModalOpen, setReasonModalOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState<'CANCELLED' | 'NO_SHOW' | null>(null);
  const [selectedReason, setSelectedReason] = useState('');
  const [customReason, setCustomReason] = useState('');

  // Reschedule modal
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [availableSlots, setAvailableSlots] = useState<AvailabilitySlotDto[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isRescheduling, setIsRescheduling] = useState(false);

  // Notify modal
  const [notifyModalOpen, setNotifyModalOpen] = useState(false);
  const [notifyMessage, setNotifyMessage] = useState('');
  const [isNotifying, setIsNotifying] = useState(false);

  // Fetch available slots when reschedule date changes
  useEffect(() => {
    if (rescheduleDate) {
      setIsLoadingSlots(true);
      import('@/lib/api').then(({ availabilityApi }) => {
        availabilityApi.getSlots(rescheduleDate, totalDuration && totalDuration > 0 ? totalDuration : undefined)
            .then((response) => {
              setAvailableSlots(response.data || []);
            })
            .catch(() => {
              setAvailableSlots([]);
            })
            .finally(() => {
              setIsLoadingSlots(false);
            });
      });
    } else {
      setAvailableSlots([]);
    }
  }, [rescheduleDate, totalDuration]);

  const executeTransition = async (status: BookingStatus, reason?: string) => {
    setIsUpdating(true);
    try {
      await transitionBookingStatus(bookingId, status, reason);
      toast.success(`Appointment status updated to ${getSentenceLabel(status)}`);
      onStatusChange(bookingId, status);
      setReasonModalOpen(false);
      setTargetStatus(null);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      const msg = error.response?.data?.message || error.message || 'Unable to update appointment status';
      toast.error(msg);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleStatusSelect = (status: BookingStatus) => {
    setIsOpen(false);
    if (status === currentStatus || isUpdating) return;

    if (status === 'COMPLETED' && onRequestComplete) {
      onRequestComplete();
      return;
    }

    if (status === 'CANCELLED' || status === 'NO_SHOW') {
      setTargetStatus(status);
      setSelectedReason('');
      setCustomReason('');
      setReasonModalOpen(true);
      return;
    }

    executeTransition(status);
  };

  const handleConfirmReason = () => {
    if (!targetStatus) return;
    const finalReason = customReason.trim()
        ? selectedReason
            ? `${selectedReason}: ${customReason.trim()}`
            : customReason.trim()
        : selectedReason || `${getSentenceLabel(targetStatus)} by admin`;

    executeTransition(targetStatus, finalReason);
  };

  const handleReschedule = async () => {
    if (!rescheduleDate || !rescheduleTime) return;
    setIsRescheduling(true);
    try {
      const [hours, minutes] = rescheduleTime.split(':').map(Number);
      const startDate = new Date();
      startDate.setHours(hours, minutes, 0, 0);
      const duration = totalDuration && totalDuration > 0 ? totalDuration : 180; // fallback to 3 hours
      const endDate = new Date(startDate.getTime() + duration * 60 * 1000);
      const endTime = endDate.toTimeString().slice(0, 5);

      await adminRescheduleBooking(bookingId, { appointmentDate: rescheduleDate, startTime: rescheduleTime, endTime });
      toast.success('Appointment rescheduled successfully.');
      setRescheduleModalOpen(false);
      setRescheduleDate('');
      setRescheduleTime('');
      setAvailableSlots([]);
      onStatusChange(bookingId, currentStatus); // Refresh the table
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      const msg = error.response?.data?.message || error.message || 'Unable to reschedule appointment';
      toast.error(msg);
    } finally {
      setIsRescheduling(false);
    }
  };

  const handleNotify = async () => {
    if (!notifyMessage.trim()) return;
    setIsNotifying(true);
    try {
      import('@/lib/api').then(({ adminApi }) => {
        adminApi.sendNotification(userId, {
          type: 'BOOKING_UPDATE',
          title: `Booking ${getSentenceLabel(currentStatus)}`,
          message: notifyMessage,
          data: { bookingId, status: currentStatus },
          priority: 2,
        }).then(() => {
          toast.success('Notification sent to customer.');
          setNotifyModalOpen(false);
          setNotifyMessage('');
          setIsNotifying(false);
        }).catch(() => {
          toast.error('Failed to send notification.');
          setIsNotifying(false);
        });
      });
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      const msg = error.response?.data?.message || error.message || 'Unable to send notification';
      toast.error(msg);
      setIsNotifying(false);
    }
  };

  const handleRescheduleClick = () => {
    setIsOpen(false);
    if (isUpdating) return;
    setRescheduleModalOpen(true);
    const today = new Date().toISOString().split('T')[0];
    setRescheduleDate(today);
  };

  const handleNotifyClick = () => {
    setIsOpen(false);
    if (isUpdating) return;
    setNotifyModalOpen(true);
    // Pre-fill with a default message based on status
    if (currentStatus === 'PENDING') {
      setNotifyMessage('Your booking is pending confirmation. Please complete your downpayment to secure your slot.');
    } else if (currentStatus === 'CONFIRMED') {
      setNotifyMessage('Your booking has been confirmed! We look forward to seeing you.');
    }
  };

  const hasExtraActions =
      (hasInspiration && Boolean(onViewInspiration)) ||
      (hasProof && Boolean(onViewProof)) ||
      (Boolean(onReschedule) && (currentStatus === 'PENDING' || currentStatus === 'CONFIRMED')) ||
      ['PENDING', 'CONFIRMED'].includes(currentStatus);

  return (
      <>
        <button
            type="button"
            disabled={isUpdating}
            onClick={() => !isUpdating && setIsOpen(true)}
            className={cn(
                'inline-flex items-center gap-1.5 h-9 px-4 rounded-full border text-xs font-medium cursor-pointer transition-colors select-none disabled:opacity-50',
                getStatusBadgeStyle(currentStatus),
                'hover:opacity-90'
            )}
        >
          <span>{getSentenceLabel(currentStatus)}</span>
          <ChevronDown className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
        </button>

        {/* Centered Manage Appointment Modal */}
        {isOpen && (
            <Modal
                isOpen={isOpen}
                onClose={() => setIsOpen(false)}
                title="Manage Appointment"
                description={`Booking #${bookingId.slice(-6)} · Current status: ${getSentenceLabel(currentStatus)}`}
                size="md"
            >
              <div className="space-y-5 pt-1 font-sans">
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    Change status
                  </p>
                  <div className="space-y-1.5">
                    {STATUS_OPTIONS.map((option) => {
                      const isCurrent = option.value === currentStatus;
                      return (
                          <button
                              key={option.value}
                              type="button"
                              onClick={() => handleStatusSelect(option.value)}
                              disabled={isUpdating || isCurrent}
                              className={cn(
                                  'flex w-full items-center justify-between px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border transition-colors',
                                  isCurrent
                                      ? 'bg-rose-50/70 border-rose-300/80 text-rose-950 font-medium cursor-default'
                                      : 'bg-white border-rose-200/70 text-stone-800 hover:bg-rose-50/60 hover:border-rose-300 cursor-pointer'
                              )}
                          >
                      <span className="flex items-center gap-2.5">
                        <span
                            className={cn(
                                'inline-block h-2 w-2 rounded-full',
                                option.value === 'PENDING' && 'bg-amber-500',
                                option.value === 'CONFIRMED' && 'bg-emerald-500',
                                option.value === 'COMPLETED' && 'bg-stone-500',
                                option.value === 'CANCELLED' && 'bg-rose-500',
                                option.value === 'NO_SHOW' && 'bg-stone-400'
                            )}
                        />
                        <span>{option.label}</span>
                      </span>
                            {isCurrent && (
                                <Check className="h-4 w-4 text-rose-800 stroke-[1.75]" aria-hidden="true" />
                            )}
                          </button>
                      );
                    })}
                  </div>
                </div>

                {hasExtraActions && (
                    <div className="space-y-2 pt-3 border-t border-rose-200/70">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                        Booking actions
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {hasInspiration && onViewInspiration && (
                            <button
                                type="button"
                                onClick={() => {
                                  setIsOpen(false);
                                  onViewInspiration();
                                }}
                                className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-xl border border-rose-200/80 bg-white text-stone-800 hover:bg-rose-50/70 transition-colors"
                            >
                              <ImageIcon className="h-4 w-4 text-rose-800 stroke-[1.5]" />
                              <span>View Inspiration</span>
                            </button>
                        )}

                        {hasProof && onViewProof && (
                            <button
                                type="button"
                                onClick={() => {
                                  // Keep Manage Appointment open so closing the proof returns to it
                                  onViewProof();
                                }}
                                className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-xl border border-rose-200/80 bg-white text-stone-800 hover:bg-rose-50/70 transition-colors"
                            >
                              <Eye className="h-4 w-4 text-rose-800 stroke-[1.5]" />
                              <span>View Payment Proof</span>
                            </button>
                        )}

                        {onReschedule && (currentStatus === 'PENDING' || currentStatus === 'CONFIRMED') && (
                            <button
                                type="button"
                                onClick={handleRescheduleClick}
                                disabled={isUpdating}
                                className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-xl border border-rose-200/80 bg-white text-stone-800 hover:bg-rose-50/70 transition-colors disabled:opacity-50"
                            >
                              <Calendar className="h-4 w-4 text-rose-800 stroke-[1.5]" />
                              <span>Reschedule</span>
                            </button>
                        )}

                        {['PENDING', 'CONFIRMED'].includes(currentStatus) && (
                            <button
                                type="button"
                                onClick={handleNotifyClick}
                                disabled={isUpdating}
                                className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-xl border border-rose-200/80 bg-white text-stone-800 hover:bg-rose-50/70 transition-colors disabled:opacity-50"
                            >
                              <Bell className="h-4 w-4 text-rose-800 stroke-[1.5]" />
                              <span>Notify Customer</span>
                            </button>
                        )}
                      </div>
                    </div>
                )}
              </div>
            </Modal>
        )}

        {/* Reason Modal for Cancel / No-Show */}
        {reasonModalOpen && (
            <Modal
                isOpen={reasonModalOpen}
                onClose={() => {
                  setReasonModalOpen(false);
                  setTargetStatus(null);
                }}
                title={targetStatus === 'NO_SHOW' ? 'Reason for no-show' : 'Reason for cancellation'}
                description={`Provide context for marking booking #${bookingId.slice(-6)} as ${
                    targetStatus ? getSentenceLabel(targetStatus).toLowerCase() : ''
                }.`}
                size="md"
            >
              <div className="space-y-4">
                <div className="space-y-1.5">
                  {[
                    targetStatus === 'NO_SHOW'
                        ? 'Customer did not arrive within grace period'
                        : 'Customer requested cancellation',
                    targetStatus === 'NO_SHOW'
                        ? 'Unreachable via contact number'
                        : 'Scheduling conflict / Rescheduled',
                    targetStatus === 'NO_SHOW'
                        ? 'Refused service upon arrival'
                        : 'Downpayment not received',
                    'Other reason',
                  ].map((r) => (
                      <button
                          key={r}
                          type="button"
                          onClick={() => setSelectedReason(r)}
                          className={cn(
                              'w-full text-left px-3 py-2 text-xs rounded-md border transition-colors',
                              selectedReason === r
                                  ? 'border-primary bg-primary/10 text-primary font-medium'
                                  : 'border-border hover:bg-muted/50 text-foreground'
                          )}
                      >
                        {r}
                      </button>
                  ))}
                </div>

                <div>
                  <label htmlFor="modal-notes" className="block text-xs font-medium text-foreground mb-1">
                    Custom notes (optional):
                  </label>
                  <Textarea
                      id="modal-notes"
                      rows={2}
                      placeholder="Additional remarks..."
                      value={customReason}
                      onChange={(e) => setCustomReason(e.target.value)}
                      className="text-xs rounded-md border-border"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-border">
                  <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setReasonModalOpen(false);
                        setTargetStatus(null);
                      }}
                      disabled={isUpdating}
                      className="h-9 rounded-md text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                      size="sm"
                      variant={targetStatus === 'NO_SHOW' ? 'secondary' : 'destructive'}
                      onClick={handleConfirmReason}
                      isLoading={isUpdating}
                      disabled={!selectedReason && !customReason.trim()}
                      className="h-9 rounded-md text-xs"
                  >
                    Apply status
                  </Button>
                </div>
              </div>
            </Modal>
        )}

        {/* Reschedule Modal */}
        {rescheduleModalOpen && (
            <Modal
                isOpen={rescheduleModalOpen}
                onClose={() => {
                  setRescheduleModalOpen(false);
                  setRescheduleDate('');
                  setRescheduleTime('');
                  setAvailableSlots([]);
                }}
                title="Reschedule Appointment"
                description="Select a new date and time for this appointment."
                size="lg"
            >
              <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleReschedule();
                  }}
                  className="space-y-4 pt-2 font-sans"
              >
                <div className="space-y-1.5">
                  <label className="block text-xs sm:text-sm font-medium text-stone-900">
                    New date <span className="text-rose-700">*</span>
                  </label>
                  <input
                      type="date"
                      value={rescheduleDate}
                      onChange={(e) => {
                        setRescheduleDate(e.target.value);
                        setRescheduleTime('');
                        setAvailableSlots([]);
                      }}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full h-11 pl-4 pr-4 border border-rose-200/80 rounded-xl bg-white text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-rose-800/30 focus:border-rose-800/40"
                      required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs sm:text-sm font-medium text-stone-900">
                    New time <span className="text-rose-700">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                      <Clock className="h-4 w-4 stroke-[1.5]" />
                    </div>
                    <select
                        value={rescheduleTime}
                        onChange={(e) => setRescheduleTime(e.target.value)}
                        disabled={!rescheduleDate || isLoadingSlots}
                        className="w-full h-11 pl-10 pr-4 border border-rose-200/80 rounded-xl bg-white text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-rose-800/30 focus:border-rose-800/40 disabled:opacity-50"
                        required
                    >
                      <option value="">Select a time slot</option>
                      {availableSlots.map((slot) => (
                          <option key={slot.startTime} value={slot.startTime}>
                            {slot.startTime} – {slot.endTime} ({(totalDuration && totalDuration > 0 ? totalDuration : 180)} min)
                          </option>
                      ))}
                    </select>
                  </div>
                  {isLoadingSlots && (
                      <p className="text-xs text-rose-800 flex items-center gap-1.5">
                        <span className="h-3.5 w-3.5 animate-spin border-2 border-rose-800 border-t-transparent rounded-full" />
                        Loading available slots...
                      </p>
                  )}
                  {availableSlots.length === 0 && rescheduleDate && !isLoadingSlots && (
                      <p className="text-xs text-amber-800">
                        No available slots for this date. Please select another date.
                      </p>
                  )}
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-rose-200/80">
                  <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRescheduleModalOpen(false);
                        setRescheduleDate('');
                        setRescheduleTime('');
                        setAvailableSlots([]);
                      }}
                      disabled={isRescheduling}
                      className="h-9 rounded-md text-xs"
                  >
                    Cancel
                  </Button>
                  <button
                      type="submit"
                      disabled={isRescheduling || !rescheduleDate || !rescheduleTime}
                      className="inline-flex items-center justify-center h-10 px-6 rounded-full bg-rose-900 hover:bg-rose-950 disabled:opacity-60 text-white font-medium text-xs sm:text-sm transition-colors"
                  >
                    {isRescheduling ? (
                        <>
                          <span className="h-3.5 w-3.5 mr-1.5 animate-spin border-2 border-white border-t-transparent rounded-full" />
                          Rescheduling...
                        </>
                    ) : (
                        'Reschedule Appointment'
                    )}
                  </button>
                </div>
              </form>
            </Modal>
        )}

        {/* Notify Modal */}
        {notifyModalOpen && (
            <Modal
                isOpen={notifyModalOpen}
                onClose={() => {
                  setNotifyModalOpen(false);
                  setNotifyMessage('');
                }}
                title="Notify Customer"
                description="Send a notification to the customer about their booking."
                size="md"
            >
              <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleNotify();
                  }}
                  className="space-y-4 pt-2 font-sans"
              >
                <div className="space-y-1.5">
                  <label className="block text-xs sm:text-sm font-medium text-stone-900">
                    Message <span className="text-rose-700">*</span>
                  </label>
                  <Textarea
                      id="notify-message"
                      rows={4}
                      placeholder="Enter your message to the customer..."
                      value={notifyMessage}
                      onChange={(e) => setNotifyMessage(e.target.value)}
                      className="text-xs rounded-md border-rose-200/80 bg-white focus:ring-rose-800/30 focus:border-rose-800/40"
                      required
                  />
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-rose-200/80">
                  <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setNotifyModalOpen(false);
                        setNotifyMessage('');
                      }}
                      disabled={isNotifying}
                      className="h-9 rounded-md text-xs"
                  >
                    Cancel
                  </Button>
                  <button
                      type="submit"
                      disabled={isNotifying || !notifyMessage.trim()}
                      className="inline-flex items-center justify-center h-10 px-6 rounded-full bg-rose-900 hover:bg-rose-950 disabled:opacity-60 text-white font-medium text-xs sm:text-sm transition-colors"
                  >
                    {isNotifying ? (
                        <>
                          <span className="h-3.5 w-3.5 mr-1.5 animate-spin border-2 border-white border-t-transparent rounded-full" />
                          Sending...
                        </>
                    ) : (
                        'Send Notification'
                    )}
                  </button>
                </div>
              </form>
            </Modal>
        )}
      </>
  );
}