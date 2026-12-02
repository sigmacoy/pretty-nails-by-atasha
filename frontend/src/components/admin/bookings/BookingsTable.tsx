'use client';

import { useState } from 'react';
import {
  Calendar,
  Clock,
  Eye,
  ExternalLink,
  Image as ImageIcon,
  QrCode,
  Receipt,
} from 'lucide-react';
import { Pagination } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
  BookingSkeleton,
  DownpaymentBadge,
  StatusBadge,
  getDownpaymentStatus,
} from '@/components/customer/BookingCard';
import { StatusAction } from './StatusAction';
import { BookingDetailsData } from './types';
import { BookingDto, BookingStatus, CustomerListDto } from '@/types';
import {
  formatDate,
  formatPrice,
  formatTime,
  getInitials,
} from '@/lib/utils';

interface BookingsTableProps {
  bookings: BookingDto[];
  isLoading: boolean;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onStatusChange: (bookingId: string, status: BookingStatus) => void;
  onShowCompletionQR?: (bookingId: string) => void;
  onReschedule?: (bookingId: string, data: { appointmentDate: string; startTime: string; endTime?: string }) => void;
  customerMap?: Record<string, CustomerListDto>;
}

function getInspirationImages(booking: BookingDto): string[] {
  const ext = booking as BookingDetailsData;
  if (booking.inspirationImages && booking.inspirationImages.length > 0) {
    return booking.inspirationImages;
  }
  const single = booking.inspirationImg || ext.inspirationImage;
  return single ? [single] : [];
}

function formatPaymentMethod(method?: string): string | null {
  if (!method) return null;
  if (method === 'GCASH') return 'GCash';
  if (method === 'MAYA') return 'Maya';
  return method;
}

/**
 * PURPOSE: Displays the admin bookings queue in a card layout matching customer BookingCard with inspiration images, client notes, payment details, and admin actions.
 * PARAMS: props (BookingsTableProps) - bookings list, loading state, pagination, and action callbacks.
 * RETURNS: JSX.Element - Bookings management card list.
 * SIDE EFFECTS: Opens inspiration or payment proof modals; delegates status/reschedule actions to StatusAction.
 * CALLED BY / CALLS: Calls StatusAction, StatusBadge, DownpaymentBadge, getDownpaymentStatus; used by admin bookings page.
 * GOTCHAS: None.
 */
export function BookingsTable({
  bookings,
  isLoading,
  currentPage,
  totalPages,
  onPageChange,
  onStatusChange,
  onShowCompletionQR,
  onReschedule,
  customerMap = {},
}: BookingsTableProps) {
  const [viewProofBooking, setViewProofBooking] = useState<BookingDto | null>(null);
  const [inspirationModal, setInspirationModal] = useState<{
    booking: BookingDto;
    images: string[];
    activeIndex: number;
  } | null>(null);

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6">
        <BookingSkeleton count={3} />
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="p-8 sm:p-12 text-center font-sans">
        <p className="text-sm text-stone-500">
          No bookings in queue matching current filters
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {bookings.map((row, index) => {
        const extRow = row as BookingDetailsData;
        const queueNum = currentPage * 10 + index + 1;
        const customer = customerMap[row.userId];
        const customerName =
          customer?.name ||
          extRow.customerName ||
          extRow.user?.name ||
          `Customer #${row.userId.slice(-6)}`;
        const customerEmail =
          customer?.email ||
          extRow.customerEmail ||
          extRow.user?.email ||
          row.userId;

        const inspirationImages = getInspirationImages(row);
        const primaryInspirationUrl = inspirationImages[0] || null;
        const downpaymentStatus = getDownpaymentStatus(row);
        const paymentRef = row.payment?.reference || extRow.paymentReference;
        const paymentMethodLabel = formatPaymentMethod(row.payment?.method);
        const hasProof = Boolean(row.payment?.proofImageUrl);
        const totalDuration =
          row.services?.reduce(
            (sum, s) => sum + (s.service?.duration || 0) * (s.quantity || 1),
            0
          ) || 0;

        return (
          <div
            key={row.id}
            className="rounded-2xl border border-rose-200/80 bg-white/95 text-stone-900 shadow-card overflow-hidden transition-colors duration-150 p-5 sm:p-6 lg:p-7 backdrop-blur-sm"
          >
            {/* Header row: Inspiration Thumbnail, Service Title, Badges, Customer Info, Total Fee */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
              <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
                {primaryInspirationUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setInspirationModal({
                        booking: row,
                        images: inspirationImages,
                        activeIndex: 0,
                      })
                    }
                    className="relative h-14 w-14 rounded-xl overflow-hidden border border-rose-200/80 bg-stone-100 shrink-0 group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-800/30 focus-visible:border-rose-800/40"
                    title="View inspiration reference"
                    aria-label="View inspiration photo"
                  >
                    <img
                      src={primaryInspirationUrl}
                      alt="Inspiration reference design"
                      className="h-full w-full object-cover transition-opacity duration-150 group-hover:opacity-85"
                    />
                    {inspirationImages.length > 1 && (
                      <span className="absolute bottom-1 right-1 rounded-full bg-stone-950/80 text-white text-[10px] px-1.5 py-0.5 leading-none font-medium">
                        +{inspirationImages.length - 1}
                      </span>
                    )}
                    <div className="absolute inset-0 bg-stone-950/30 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center text-white">
                      <Eye className="h-4 w-4 stroke-[1.5]" />
                    </div>
                  </button>
                ) : (
                  <div
                    className="h-14 w-14 rounded-xl bg-rose-50/40 border border-rose-200/80 flex items-center justify-center shrink-0 text-rose-800"
                    aria-hidden="true"
                  >
                    <span className="font-serif italic font-normal text-lg">PN</span>
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="font-mono text-xs font-semibold text-rose-900 bg-rose-50/70 border border-rose-200/80 px-2 py-0.5 rounded-md tabular-nums">
                      #{queueNum.toString().padStart(2, '0')}
                    </span>
                    <h3 className="text-lg sm:text-xl font-serif text-stone-900 truncate">
                      {row.services?.length === 1
                        ? row.services[0].service?.name || 'Salon service'
                        : `${row.services?.length || 0} services`}
                    </h3>
                    <StatusBadge status={row.status} />
                    <DownpaymentBadge status={downpaymentStatus} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 font-sans">
                    <span className="inline-flex items-center gap-1.5 font-medium text-stone-800">
                      <span className="h-5 w-5 rounded-full bg-rose-50/60 text-rose-800 border border-rose-200/70 inline-flex items-center justify-center text-[10px] font-medium shrink-0">
                        {getInitials(customerName)}
                      </span>
                      {customerName}
                    </span>
                    <span className="text-stone-400">•</span>
                    <span className="font-mono text-[11px] text-stone-500 truncate max-w-[220px]">
                      {customerEmail}
                    </span>
                    <span className="text-stone-400">•</span>
                    <span className="text-stone-500 tabular-nums">
                      Booked on {formatDate(row.createdAt)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-left sm:text-right shrink-0">
                <div className="text-xl sm:text-2xl font-serif font-medium tabular-nums text-stone-900">
                  {formatPrice(row.totalPrice)}
                </div>
                <p className="text-xs text-stone-500 font-sans">Total service fee</p>
              </div>
            </div>

            {/* Itemized Services Breakdown */}
            <div className="border-t border-b border-rose-200/70 py-4 my-4">
              {row.services && row.services.length > 0 ? (
                <div className="space-y-2.5 font-sans">
                  {row.services.map((bookingService, sIdx) => (
                    <div
                      key={bookingService.id || sIdx}
                      className="flex items-center justify-between text-xs sm:text-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-rose-800 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="font-medium text-stone-900 truncate">
                          {bookingService.service?.name || 'Salon service'}
                        </span>
                        {bookingService.quantity > 1 && (
                          <span className="text-xs font-mono tabular-nums text-stone-500 shrink-0">
                            x{bookingService.quantity}
                          </span>
                        )}
                      </div>
                      <span className="text-xs sm:text-sm font-serif font-medium tabular-nums text-stone-900 shrink-0 ml-4">
                        {formatPrice(bookingService.price)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone-500 font-sans">No services</p>
              )}
            </div>

            {/* Metadata Strip & Admin Action Buttons */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 font-sans">
              <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs sm:text-sm text-stone-600">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 stroke-[1.5] text-rose-800 shrink-0" />
                  <span className="tabular-nums">{formatDate(row.appointmentDate)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 stroke-[1.5] text-rose-800 shrink-0" />
                  <span className="font-mono tabular-nums text-xs sm:text-sm">
                    {formatTime(row.startTime)} - {formatTime(row.endTime)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Receipt className="h-4 w-4 stroke-[1.5] text-rose-800 shrink-0" />
                  <span className="font-medium text-stone-800 tabular-nums">
                    Deposit: {formatPrice(row.downpayment || 10000)}
                  </span>
                  {paymentRef && (
                    <span className="text-xs font-mono tabular-nums bg-rose-50/50 px-2 py-0.5 rounded-md border border-rose-200/80 text-rose-900">
                      Ref: {paymentRef}
                    </span>
                  )}
                  {paymentMethodLabel && (
                    <span className="text-xs font-medium bg-rose-50/50 px-2 py-0.5 rounded-md border border-rose-200/80 text-rose-900">
                      {paymentMethodLabel}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap lg:justify-end">
                {inspirationImages.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setInspirationModal({
                        booking: row,
                        images: inspirationImages,
                        activeIndex: 0,
                      })
                    }
                    className="inline-flex items-center justify-center h-9 px-3.5 rounded-full border border-rose-200/80 bg-white hover:bg-rose-50 text-stone-700 text-xs font-medium gap-1.5 transition-colors"
                  >
                    <ImageIcon className="h-3.5 w-3.5 stroke-[1.5]" />
                    Inspiration
                  </button>
                )}

                {hasProof && (
                  <button
                    type="button"
                    onClick={() => setViewProofBooking(row)}
                    className="inline-flex items-center justify-center h-9 px-3.5 rounded-full border border-rose-200/80 bg-white hover:bg-rose-50 text-stone-700 text-xs font-medium gap-1.5 transition-colors"
                    title="View payment proof"
                  >
                    <Eye className="h-3.5 w-3.5 stroke-[1.5]" />
                    View Proof
                  </button>
                )}

                {row.status === 'COMPLETED' && onShowCompletionQR && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onShowCompletionQR(row.id)}
                    className="h-9 px-3.5 text-xs gap-1.5 rounded-full border-rose-200/80 text-stone-800 hover:bg-rose-100/60"
                    title="Show completion QR code for loyalty stamp"
                  >
                    <QrCode className="h-3.5 w-3.5 stroke-[1.5]" />
                    QR stamp
                  </Button>
                )}

                <StatusAction
                  bookingId={row.id}
                  userId={row.userId}
                  currentStatus={row.status}
                  onStatusChange={onStatusChange}
                  onReschedule={onReschedule}
                  totalDuration={totalDuration}
                />
              </div>
            </div>

            {/* Client Notes */}
            {row.notes && (
              <div className="mt-4 pt-3.5 border-t border-rose-200/60 text-xs font-sans text-stone-500">
                <p>
                  <span className="font-medium text-stone-700">Client notes:</span> {row.notes}
                </p>
              </div>
            )}
          </div>
        );
      })}

      {totalPages > 1 && (
        <div className="pt-2">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={onPageChange}
          />
        </div>
      )}

      {/* View Payment Proof Modal */}
      {viewProofBooking && (
        <Modal
          isOpen={true}
          onClose={() => setViewProofBooking(null)}
          title="Payment Proof"
          description="Payment proof screenshot uploaded by customer"
          size="lg"
        >
          <div className="space-y-4 pt-2 font-sans">
            <div className="relative max-h-[65vh] flex items-center justify-center bg-stone-900/90 rounded-2xl overflow-hidden p-2 border border-rose-200/60">
              <img
                src={viewProofBooking.payment?.proofImageUrl || ''}
                alt="Payment proof"
                className="max-h-[60vh] w-auto max-w-full object-contain rounded-xl"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-stone-500 pt-1">
              <span>Booking: {viewProofBooking.id.slice(-8)}</span>
              <span>Amount: {formatPrice(viewProofBooking.downpayment || 10000)}</span>
            </div>
          </div>
        </Modal>
      )}

      {/* Inspiration Design Modal */}
      {inspirationModal && (
        <Modal
          isOpen={true}
          onClose={() => setInspirationModal(null)}
          title="Inspiration Design"
          description="Customer-provided reference design for this appointment."
          size="lg"
        >
          <div className="space-y-4 pt-2 font-sans">
            <div className="relative max-h-[65vh] flex items-center justify-center bg-stone-900/90 rounded-2xl overflow-hidden p-2 border border-rose-200/60">
              <img
                src={inspirationModal.images[inspirationModal.activeIndex] || inspirationModal.images[0]}
                alt="Inspiration reference design"
                className="max-h-[60vh] w-auto max-w-full object-contain rounded-xl"
              />
            </div>
            {inspirationModal.images.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {inspirationModal.images.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() =>
                      setInspirationModal({
                        ...inspirationModal,
                        activeIndex: idx,
                      })
                    }
                    className={`h-14 w-14 rounded-lg overflow-hidden border-2 transition-colors ${
                      idx === inspirationModal.activeIndex
                        ? 'border-rose-800'
                        : 'border-rose-200/80 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`Inspiration ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between text-xs text-stone-500 pt-1">
              <span>Appointment date: {formatDate(inspirationModal.booking.appointmentDate)}</span>
              <a
                href={inspirationModal.images[inspirationModal.activeIndex] || inspirationModal.images[0]}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-rose-800 hover:underline"
              >
                Open original image <ExternalLink className="h-3 w-3 stroke-[1.5]" />
              </a>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default BookingsTable;
