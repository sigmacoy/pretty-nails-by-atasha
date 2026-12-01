'use client';

import { DataTable, DataTableColumn } from '@/components/admin/DataTable';
import { Pagination } from '@/components/ui/Table';
import { StatusAction } from './StatusAction';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  formatPrice,
  formatDateShort,
  formatTime,
  getInitials,
  cn,
} from '@/lib/utils';
import { BookingDto, BookingStatus, CustomerListDto } from '@/types';
import { BookingDetailsData } from './types';
import { QrCode, CheckCircle2, AlertCircle, Clock, Eye, FileText } from 'lucide-react';
import { useState } from 'react';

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

// Restrained status badge styles adhering to studio design tokens
function getRestrainedStatusBadge(status: BookingStatus) {
  switch (status) {
    case 'CONFIRMED':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60';
    case 'PENDING':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60';
    case 'COMPLETED':
      return 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-850 dark:text-stone-300 dark:border-stone-700/60';
    case 'CANCELLED':
      return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60';
    case 'NO_SHOW':
      return 'bg-stone-100 text-stone-600 border-stone-200 dark:bg-stone-850 dark:text-stone-400 dark:border-stone-800';
    default:
      return 'bg-stone-100 text-stone-700 border-stone-200';
  }
}

function getSentenceStatusLabel(status: BookingStatus): string {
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
  // 1. Render Queue Order column
  const renderQueueOrder = (_row: BookingDto, index: number) => {
    const queueNum = currentPage * 10 + index + 1;
    return (
      <div className="flex items-center gap-1.5 py-0.5">
        <span className="font-mono text-xs font-semibold text-rose-900 dark:text-rose-300 tabular-nums">
          #{queueNum.toString().padStart(2, '0')}
        </span>
      </div>
    );
  };

  // 2. Render Client Name column
  const renderCustomer = (row: BookingDto) => {
    const extRow = row as BookingDetailsData;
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

    return (
      <div className="flex items-center gap-2.5 py-0.5">
        <div className="h-8 w-8 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200/70 dark:border-rose-900/60 flex items-center justify-center font-medium text-xs shrink-0">
          {getInitials(customerName)}
        </div>
        <div className="min-w-0">
          <p className="font-medium text-xs text-foreground truncate">
            {customerName}
          </p>
          <p className="text-[11px] text-muted-foreground truncate max-w-[170px] tabular-nums font-mono">
            {customerEmail}
          </p>
        </div>
      </div>
    );
  };

  // 3. Render Appointment Time column
  const renderDateTime = (row: BookingDto) => (
    <div className="py-0.5">
      <p className="text-xs font-medium text-foreground tabular-nums">
        {formatDateShort(row.appointmentDate)}
      </p>
      <p className="text-[11px] text-muted-foreground flex items-center gap-1 tabular-nums mt-0.5 font-mono">
        <Clock className="h-3 w-3 stroke-[1.5] text-muted-foreground/70" />
        {formatTime(row.startTime)} – {formatTime(row.endTime)}
      </p>
    </div>
  );

  // 4. Render Service column
  const renderServices = (row: BookingDto) => {
    const extRow = row as BookingDetailsData;
    const hasInspiration = Boolean(extRow.inspirationImg || extRow.inspirationImage);

    if (!row.services || row.services.length === 0) {
      return <span className="text-xs text-muted-foreground">No services</span>;
    }

    return (
      <div className="space-y-1 py-0.5">
        <div className="flex flex-wrap gap-1.5 items-center">
          {row.services.map((service, index) => (
            <Badge
              key={service.id || index}
              variant="outline"
              className="text-[11px] py-0.5 px-2 font-normal rounded-full bg-white/80 dark:bg-stone-900/80 border-rose-200/70 dark:border-rose-900/60 text-stone-800 dark:text-rose-200"
            >
              {service.service?.name || service.serviceId}
              {service.variantId && ` (${service.variantId})`}
              {service.quantity > 1 && ` ×${service.quantity}`}
            </Badge>
          ))}
          {hasInspiration && (
            <Badge
              variant="outline"
              className="text-[10px] py-0.5 px-2 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60 font-medium"
              title="Customer attached an inspiration photo"
            >
              Client Inspo
            </Badge>
          )}
        </div>
      </div>
    );
  };

  // 5. Render Deposit Proof column
  const renderDepositProof = (row: BookingDto) => {
    const extRow = row as BookingDetailsData;
    const payment = extRow.payment;
    const paymentStatus = payment?.status || (extRow.paymentReference ? 'PENDING' : 'UNPAID');
    const depositAmount = row.downpayment || payment?.amount || 10000;
    const hasProof = payment?.proofImageUrl;

    return (
      <div className="py-0.5 flex items-center gap-2">
        {paymentStatus === 'PAID' ? (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60 tabular-nums font-mono">
            <CheckCircle2 className="h-3 w-3 stroke-[1.5] text-emerald-600 dark:text-emerald-400" />
            <span>Verified {formatPrice(depositAmount)}</span>
          </div>
        ) : paymentStatus === 'PENDING' || extRow.paymentReference ? (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60 tabular-nums font-mono">
            <Clock className="h-3 w-3 stroke-[1.5] text-amber-600 dark:text-amber-400" />
            <span>Verify {formatPrice(depositAmount)}</span>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-stone-100 text-stone-600 border border-stone-200 dark:bg-stone-850 dark:text-stone-400 dark:border-stone-800 tabular-nums font-mono">
            <AlertCircle className="h-3 w-3 stroke-[1.5] text-stone-500" />
            <span>Unpaid ({formatPrice(depositAmount)})</span>
          </span>
        )}
        {hasProof && (
          <button
            type="button"
            onClick={() => setViewProofBooking(row)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200/80 dark:border-rose-900/60 hover:bg-rose-100/80 dark:hover:bg-rose-950/60 transition-colors"
            title="View payment proof"
          >
            <Eye className="h-3 w-3 stroke-[1.5]" />
            <span className="hidden sm:inline">View Proof</span>
          </button>
        )}
      </div>
    );
  };

  // 6. Render Total Price column
  const renderPrice = (row: BookingDto) => {
    return (
      <div className="text-right py-0.5">
        <p className="text-xs font-semibold text-foreground tabular-nums font-mono">
          {formatPrice(row.totalPrice)}
        </p>
      </div>
    );
  };

  // 7. Render Status column
  const renderStatus = (row: BookingDto) => (
    <div className="py-0.5">
      <Badge
        variant="outline"
        className={cn(
          'text-[11px] font-medium py-0.5 px-2.5 rounded-full select-none border',
          getRestrainedStatusBadge(row.status)
        )}
      >
        {getSentenceStatusLabel(row.status)}
      </Badge>
    </div>
  );

  // 8. Render Actions column
  const renderActions = (row: BookingDto) => (
    <div className="flex items-center justify-end gap-1.5 py-0.5">
      {row.status === 'COMPLETED' && onShowCompletionQR && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onShowCompletionQR(row.id)}
          className="h-9 px-3 text-xs gap-1.5 rounded-full border-rose-200/80 dark:border-rose-800/60 text-stone-800 dark:text-rose-200 hover:bg-rose-100/60 dark:hover:bg-rose-950/50"
          title="Show completion QR code for loyalty stamp"
        >
          <QrCode className="h-3.5 w-3.5 stroke-[1.5]" />
          <span className="hidden sm:inline">QR stamp</span>
        </Button>
      )}

      <StatusAction
        bookingId={row.id}
        userId={row.userId}
        currentStatus={row.status}
        onStatusChange={onStatusChange}
        onReschedule={onReschedule}
          totalDuration={row.services?.reduce((sum, s) => sum + (s.service?.duration || 0) * (s.quantity || 1), 0) || 0}
      />
    </div>
  );

  // Mobile card render
  const renderMobileCard = (row: BookingDto) => {
    const extRow = row as BookingDetailsData;
    const customer = customerMap[row.userId];
    const customerName =
      customer?.name ||
      extRow.customerName ||
      extRow.user?.name ||
      `Customer #${row.userId.slice(-6)}`;

    return (
      <div className="space-y-3">
        {/* Header with customer name and status */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200/70 dark:border-rose-900/60 flex items-center justify-center font-medium text-xs shrink-0">
                {getInitials(customerName)}
              </div>
              <div>
                <p className="font-medium text-sm text-stone-900 dark:text-rose-50 truncate">
                  {customerName}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                  #{currentPage * 10 + bookings.indexOf(row) + 1}
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge
              variant="outline"
              className={cn(
                'text-[10px] font-medium py-0.5 px-2 rounded-full select-none border',
                getRestrainedStatusBadge(row.status)
              )}
            >
              {getSentenceStatusLabel(row.status)}
            </Badge>
          </div>
        </div>

        {/* Fields */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-stone-400 shrink-0 stroke-[1.5]" />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-stone-500 dark:text-stone-400">Appointment</p>
              <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
                {formatDateShort(row.appointmentDate)} at {formatTime(row.startTime)} – {formatTime(row.endTime)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <span className="text-xs text-stone-500 dark:text-stone-400 shrink-0 w-20">Service</span>
            <div className="flex-1 min-w-0 flex flex-wrap gap-1">
              {row.services?.map((service, index) => (
                <Badge
                  key={service.id || index}
                  variant="outline"
                  className="text-[10px] py-0.5 px-2 font-normal rounded-full bg-white/80 dark:bg-stone-900/80 border-rose-200/70 dark:border-rose-900/60 text-stone-700 dark:text-rose-300"
                >
                  {service.service?.name || service.serviceId}
                  {service.variantId && ` (${service.variantId})`}
                  {service.quantity > 1 && ` ×${service.quantity}`}
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-500 dark:text-stone-400 shrink-0 w-20">Deposit</span>
            <div className="flex-1 min-w-0">
              {renderDepositProof(row)}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-500 dark:text-stone-400 shrink-0 w-20">Total</span>
            <p className="text-sm font-semibold text-stone-800 dark:text-stone-200 tabular-nums font-mono">
              {formatPrice(row.totalPrice)}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-2 border-t border-rose-200/60 dark:border-rose-950/50 flex justify-end gap-1.5 flex-wrap">
          {row.payment?.proofImageUrl && (
            <button
              type="button"
              onClick={() => setViewProofBooking(row)}
              className="h-9 px-3 text-xs gap-1.5 rounded-full border-rose-200/80 dark:border-rose-800/60 text-stone-800 dark:text-rose-200 hover:bg-rose-100/60 dark:hover:bg-rose-950/50 inline-flex items-center"
              title="View payment proof"
            >
              <Eye className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>View Proof</span>
            </button>
          )}
          {row.status === 'COMPLETED' && onShowCompletionQR && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onShowCompletionQR(row.id)}
              className="h-9 px-3 text-xs gap-1.5 rounded-full border-rose-200/80 dark:border-rose-800/60 text-stone-800 dark:text-rose-200 hover:bg-rose-100/60 dark:hover:bg-rose-950/50"
              title="Show completion QR code for loyalty stamp"
            >
              <QrCode className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>QR stamp</span>
            </Button>
          )}

          <StatusAction
            bookingId={row.id}
            userId={row.userId}
            currentStatus={row.status}
            onStatusChange={onStatusChange}
            totalDuration={row.services?.reduce((sum, s) => sum + (s.service?.duration || 0) * (s.quantity || 1), 0) || 0}
          />
        </div>
      </div>
    );
  };

  const columns: DataTableColumn<BookingDto>[] = [
    {
      key: 'queue',
      header: 'Queue',
      render: renderQueueOrder,
      className: 'w-16 min-w-[64px]',
      showOnMobile: false,
      hidePriority: 1,
    },
    {
      key: 'customer',
      header: 'Client',
      render: renderCustomer,
      className: 'min-w-[180px]',
      showOnMobile: true,
      hidePriority: 99, // Never hide
    },
    {
      key: 'datetime',
      header: 'Appointment',
      render: renderDateTime,
      className: 'min-w-[150px]',
      showOnMobile: true,
      hidePriority: 2,
    },
    {
      key: 'services',
      header: 'Service',
      render: renderServices,
      className: 'min-w-[200px]',
      showOnMobile: true,
      hidePriority: 3,
    },
    {
      key: 'deposit',
      header: 'Deposit',
      render: renderDepositProof,
      className: 'min-w-[140px]',
      showOnMobile: true,
      hidePriority: 4,
    },
    {
      key: 'price',
      header: 'Total',
      render: renderPrice,
      className: 'min-w-[90px] text-right',
      headerClassName: 'text-right',
      showOnMobile: true,
      hidePriority: 5,
    },
    {
      key: 'status',
      header: 'Status',
      render: renderStatus,
      className: 'min-w-[110px]',
      showOnMobile: true,
      hidePriority: 99, // Never hide
    },
  ];

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={bookings}
        keyExtractor={(row) => row.id}
        isLoading={isLoading}
        emptyMessage="No bookings in queue matching current filters"
        renderRowActions={renderActions}
        striped
        hoverable
        enableColumnToggle
        columnToggleTitle="Columns"
        renderMobileCard={renderMobileCard}
        mobileCardTitleKey="customer"
        mobileCardSubtitleKey="datetime"
      />
      {totalPages > 1 && (
        <div className="px-4 pb-4">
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
            <div className="relative max-h-[65vh] flex items-center justify-center bg-stone-900/90 rounded-2xl overflow-hidden p-2 border border-rose-200/60 dark:border-rose-950/50">
              <img
                src={viewProofBooking.payment?.proofImageUrl || ''}
                alt="Payment proof"
                className="max-h-[60vh] w-auto max-w-full object-contain rounded-xl"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 pt-1">
              <span>Booking: {viewProofBooking.id.slice(-8)}</span>
              <span>Amount: {formatPrice(viewProofBooking.downpayment || 10000)}</span>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default BookingsTable;