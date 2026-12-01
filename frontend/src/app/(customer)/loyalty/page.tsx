'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@/hooks/useApi';
import { loyaltyApi } from '@/lib/api';
import { LoyaltyCardDto, StampResponse, LoyaltySettingsDto, StampHistoryDto, StampHistoryEntryDto, LoyaltyTiersDto, LoyaltyTierDto, LoyaltyStampDto } from '@/types';
import { LoyaltyCard } from '@/components/customer/LoyaltyCard';
import { QRScanner } from '@/components/loyalty/QRScanner';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { formatDate, formatMemberCardId } from '@/lib/utils';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';
import { QRCodeSVG } from 'qrcode.react';
import { Gift, Clock, Info, AlertCircle, QrCode, Check, Copy, Wallet, Download, History, Award, ChevronRight } from 'lucide-react';

export default function LoyaltyPage() {
  const { isAuthenticated } = useAuth();
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isCustomerQROpen, setIsCustomerQROpen] = useState(false);
  const [isAddingStamp, setIsAddingStamp] = useState(false);
  const [hasCopiedVoucher, setHasCopiedVoucher] = useState(false);
  const [activeTab, setActiveTab] = useState<'card' | 'history' | 'tiers'>('card');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'EARNED' | 'REDEEMED' | 'EXPIRED' | 'ADJUSTMENT'>('all');

  type HistoryFilter = 'all' | 'EARNED' | 'REDEEMED' | 'EXPIRED' | 'ADJUSTMENT';

  const { data: loyaltyData, isLoading, error, refetch } = useQuery(
    () => loyaltyApi.getCard(),
    { enabled: isAuthenticated }
  );

  // Fetch loyalty settings for dynamic MAX_STAMPS from public endpoint
  const { data: settingsData } = useQuery(
    () => loyaltyApi.getSettings(),
    { enabled: isAuthenticated }
  );

  // Fetch stamp history
  const { data: historyData } = useQuery(
    () => loyaltyApi.getStampHistory(),
    { enabled: isAuthenticated }
  );

  // Fetch loyalty tiers
  const { data: tiersData } = useQuery(
    () => loyaltyApi.getTiers(),
    { enabled: isAuthenticated }
  );

  const loyaltyCard = loyaltyData?.data;
  // Loyalty reward threshold: dynamic from backend settings, fallback to 10
  const MAX_STAMPS = settingsData?.data?.rewardThreshold ?? 10;
  const stampCount = loyaltyCard?.stampCount || 0;
  const isComplete = stampCount >= MAX_STAMPS;
  const voucherCode = loyaltyCard ? `PN-${loyaltyCard.id.slice(0, 8).toUpperCase()}` : '';

  // Transform backend LoyaltyStampDto[] to frontend StampHistoryDto format
  const transformStampHistory = (stamps: LoyaltyStampDto[]): StampHistoryDto => {
    const entries: StampHistoryEntryDto[] = stamps.map((stamp) => {
      const source = stamp.source || 'SERVICE';
      let type: StampHistoryEntryDto['type'] = 'EARNED';
      let description = 'Stamp earned';

      switch (source) {
        case 'SERVICE':
        case 'AMOUNT':
          type = 'EARNED';
          description = 'Spending threshold reached';
          break;
        case 'QR_SCAN':
        case 'QR_SCAN_STAFF':
        case 'MANUAL_STAFF':
          type = 'EARNED';
          description = 'Service completed';
          break;
        case 'REWARD_REDEMPTION':
          type = 'REDEEMED';
          description = 'Reward redeemed';
          break;
        default:
          type = 'ADJUSTMENT';
          description = 'Stamp adjusted';
      }

      return {
        id: stamp.id,
        type,
        stamps: stamp.amount ?? 1,
        description,
        timestamp: stamp.earnedAt,
        bookingId: stamp.bookingId,
      };
    });

    return {
      entries,
      totalStamps: entries.reduce((sum, e) => sum + e.stamps, 0),
    };
  };

  const stampHistory = historyData?.data ? transformStampHistory(historyData.data) : undefined;
  const tiers = tiersData?.data?.tiers || [];

  const handleCopyVoucher = () => {
    if (!voucherCode) return;
    navigator.clipboard.writeText(voucherCode);
    setHasCopiedVoucher(true);
    toast.success('Studio reward voucher code copied to clipboard.');
    setTimeout(() => setHasCopiedVoucher(false), 2000);
  };

  const handleAddStamp = async (qrCode: string) => {
    setIsAddingStamp(true);
    try {
      const response = await loyaltyApi.addStamp(qrCode);
      const result = response.data as StampResponse;

      if (result.success) {
        toast.success(result.message || 'Loyalty stamp recorded for your studio card.');
        refetch();
      } else {
        toast.error(result.message || 'Unable to record loyalty stamp. Please present your code to studio staff.');
      }
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || 'Unable to record loyalty stamp. Please present your code to studio staff.');
    } finally {
      setIsAddingStamp(false);
    }
  };

  const handleSaveToWallet = () => {
    if (!loyaltyCard) return;

    // Create a pass data object for the wallet
    const passData = {
      formatVersion: 1,
      passTypeIdentifier: 'pass.com.prettynails.loyalty',
      serialNumber: loyaltyCard.id,
      teamIdentifier: 'prettynails',
      organizationName: 'Pretty Nails Studio',
      description: 'Pretty Nails Studio Loyalty Card',
      logoText: 'Pretty Nails',
      foregroundColor: 'rgb(136, 19, 55)',
      backgroundColor: 'rgb(253, 251, 247)',
      labelColor: 'rgb(115, 115, 115)',
      generic: {
        primaryFields: [
          { key: 'stamps', label: 'STAMPS', value: `${loyaltyCard.stampCount} / 10` },
        ],
        secondaryFields: [
          { key: 'tier', label: 'TIER', value: loyaltyCard.tier || 'BRONZE' },
          { key: 'memberId', label: 'MEMBER ID', value: formatMemberCardId(loyaltyCard.id) },
        ],
        auxiliaryFields: [
          { key: 'expires', label: 'EXPIRES', value: formatDate(loyaltyCard.expiresAt, { month: 'short', day: 'numeric', year: 'numeric' }) },
        ],
        backFields: [
          { key: 'instructions', label: 'HOW TO USE', value: 'Present this pass at checkout to earn stamps. 10 stamps = complimentary gel manicure or BIAB overlay.' },
          { key: 'contact', label: 'CONTACT', value: 'Pretty Nails Studio · Book at prettynails.example.com' },
        ],
        barcode: {
          format: 'PKBarcodeFormatQR',
          message: loyaltyCard.id,
          messageEncoding: 'iso-8859-1',
        },
      },
    };

    // Create a .pkpass file (simplified - in production you'd sign this with a certificate)
    // For now, we'll create a JSON representation and trigger a download
    const jsonString = JSON.stringify(passData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prettynails-loyalty-${loyaltyCard.id.slice(0, 8)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success('Loyalty card data saved. Add to Apple Wallet or Google Pay via the downloaded file.');
  };

  if (!isAuthenticated) {
    return (
      <div className="flex-1 min-h-[calc(100vh-14rem)] flex items-center justify-center py-10 px-4 bg-[#FFF0F3] dark:bg-[#160D12] text-foreground transition-colors selection:bg-rose-200 selection:text-rose-950">
        <div className="max-w-md w-full rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-black/80 p-8 sm:p-10 text-center space-y-6 shadow-card backdrop-blur-sm">
          <div className="space-y-2">
            <h2 className="text-2xl font-serif text-stone-900 dark:text-rose-50 font-normal">
              Client Loyalty Card
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 font-sans leading-relaxed">
              Sign in to view your digital stamp card and collect stamps toward your complimentary gel manicure.
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-3 font-sans">
            <Link href="/login?redirect=/loyalty">
              <button
                type="button"
                className="w-full inline-flex items-center justify-center h-14 px-8 rounded-full bg-rose-900 hover:bg-rose-950 text-white font-medium text-base shadow-[0_6px_24px_rgba(76,5,25,0.28)] transition-colors"
              >
                Sign In to Studio
              </button>
            </Link>
            <Link href="/register?redirect=/loyalty">
              <button
                type="button"
                className="w-full inline-flex items-center justify-center h-14 px-8 rounded-full border border-rose-300/80 dark:border-rose-800 bg-white/90 dark:bg-stone-800 text-stone-900 dark:text-rose-100 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-medium text-base transition-colors"
              >
                Create Account
              </button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="w-full flex-1 bg-[#FFF0F3] dark:bg-[#160D12] text-foreground py-10 sm:py-14 px-4 sm:px-6 lg:px-8 transition-colors selection:bg-rose-200 selection:text-rose-950">
        <div className="max-w-2xl mx-auto space-y-6">
          <LoyaltyCard
            data={{} as LoyaltyCardDto}
            maxStamps={MAX_STAMPS}
            isLoading={true}
          />
          <div className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/95 dark:bg-stone-900/95 p-6 animate-pulse space-y-3">
            <div className="h-4 w-40 bg-rose-200/60 dark:bg-rose-950/60 rounded-full" />
            <div className="h-3 w-64 bg-stone-200/70 dark:bg-stone-800 rounded-md" />
            <div className="h-16 bg-stone-100 dark:bg-stone-800/50 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !loyaltyCard) {
    return (
      <div className="flex-1 min-h-[calc(100vh-14rem)] flex items-center justify-center py-10 px-4 bg-[#FFF0F3] dark:bg-[#160D12] text-foreground transition-colors selection:bg-rose-200 selection:text-rose-950">
        <div className="max-w-md w-full rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-black/80 p-8 sm:p-10 text-center space-y-4 shadow-card backdrop-blur-sm">
          <div className="space-y-1">
            <h2 className="text-xl font-serif text-stone-900 dark:text-rose-50 font-normal">
              Unable to Load Loyalty Card
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 font-sans">
              Please check your connection and try again or contact studio staff.
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center justify-center h-10 px-6 rounded-full border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium transition-colors"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex-1 bg-[#FFF0F3] dark:bg-[#160D12] text-foreground py-10 sm:py-14 px-4 sm:px-6 lg:px-8 transition-colors selection:bg-rose-200 selection:text-rose-950">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Editorial Page Header */}
        <div className="max-w-2xl mx-auto text-center mb-10">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif text-stone-900 dark:text-rose-50 font-normal tracking-tight">
            Studio Loyalty Card
          </h1>
          <p className="mt-2 text-sm sm:text-base text-stone-600 dark:text-stone-300 font-sans leading-relaxed">
            Every completed salon appointment stamps your digital card. 10 stamps unlock a complimentary gel manicure or structured BIAB overlay.
          </p>
        </div>

        {/* Physical Aesthetic Loyalty Stamp Card Hero */}
        <LoyaltyCard
          data={loyaltyCard}
          maxStamps={MAX_STAMPS}
          onScanQR={() => setIsScannerOpen(true)}
          onShowQR={() => setIsCustomerQROpen(true)}
          onSaveToWallet={handleSaveToWallet}
          isLoading={isLoading}
        />

        {/* Voucher Redemption Card */}
        <div className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/95 dark:bg-stone-900/95 p-6 sm:p-7 shadow-card backdrop-blur-sm space-y-4 font-sans">
          <div className="flex items-center justify-between pb-3 border-b border-rose-200/70 dark:border-rose-950/60">
            <div className="flex items-center gap-2">
              <Gift className="h-4 w-4 stroke-[1.5] text-rose-800 dark:text-rose-300" />
              <h2 className="text-lg sm:text-xl font-serif text-stone-900 dark:text-rose-50 font-normal">
                Voucher Redemption
              </h2>
            </div>
            {isComplete ? (
              <Badge variant="success" className="text-xs rounded-full px-3 py-1">
                Voucher Ready
              </Badge>
            ) : (
              <span className="text-xs font-sans font-medium px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border border-rose-200/80 dark:border-rose-900/60 tabular-nums">
                {stampCount} / {MAX_STAMPS} stamps
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300">
            {isComplete
              ? 'Your complimentary service voucher is unlocked and ready to use for your next session.'
              : `Earn ${MAX_STAMPS - stampCount} more stamps to unlock your complimentary structured BIAB or gel manicure treatment.`}
          </p>

          {isComplete ? (
            <div className="space-y-3 p-4 rounded-xl bg-rose-50/70 dark:bg-stone-900/60 border border-rose-200/80 dark:border-rose-950/60">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">Voucher code</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-mono text-base font-semibold tracking-wider text-rose-950 dark:text-rose-100 tabular-nums">
                      {voucherCode}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyVoucher}
                      className="p-1 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors"
                      title="Copy voucher code"
                    >
                      {hasCopiedVoucher ? (
                        <Check className="h-4 w-4 stroke-[1.5] text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4 stroke-[1.5]" />
                      )}
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCustomerQROpen(true)}
                  className="inline-flex items-center justify-center h-10 px-5 rounded-full border border-rose-200/80 dark:border-rose-950/60 bg-white dark:bg-stone-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-stone-800 dark:text-stone-200 text-xs font-medium gap-1.5 transition-colors shadow-xs"
                >
                  <QrCode className="h-3.5 w-3.5 stroke-[1.5]" />
                  Present Voucher QR
                </button>
              </div>
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed border-t border-rose-200/60 dark:border-rose-950/50 pt-2.5">
                Redeemable for one complimentary gel manicure or structured BIAB treatment. Present this card or voucher QR to your nail artist during checkout.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 p-4 rounded-xl bg-stone-50/80 dark:bg-stone-900/40 border border-rose-200/60 dark:border-rose-950/50 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-stone-500 dark:text-stone-400">Reward tier</span>
                <span className="font-medium text-stone-900 dark:text-stone-100">
                  Complimentary gel set or BIAB overlay
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-stone-500 dark:text-stone-400">Stamps required</span>
                <span className="font-medium text-stone-900 dark:text-stone-100 tabular-nums">
                  {MAX_STAMPS} stamps
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-stone-500 dark:text-stone-400">Current balance</span>
                <span className="font-medium text-rose-800 dark:text-rose-300 tabular-nums">
                  {stampCount} / {MAX_STAMPS} stamps earned
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Card Details & Visit Activity */}
        <div className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/95 dark:bg-stone-900/95 p-6 sm:p-7 shadow-card backdrop-blur-sm space-y-4 font-sans">
          <div className="pb-3 border-b border-rose-200/70 dark:border-rose-950/60">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 stroke-[1.5] text-rose-800 dark:text-rose-300" />
              <h2 className="text-lg sm:text-xl font-serif text-stone-900 dark:text-rose-50 font-normal">
                Card Details & Activity
              </h2>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Membership card identifiers and appointment visit history.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between p-3 rounded-xl bg-stone-50/80 dark:bg-stone-900/40 border border-rose-200/60 dark:border-rose-950/50 text-xs">
              <span className="text-stone-500 dark:text-stone-400">Member card ID</span>
              <span className="font-mono text-stone-800 dark:text-stone-200 tabular-nums">
                {formatMemberCardId(loyaltyCard.id)}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-stone-50/80 dark:bg-stone-900/40 border border-rose-200/60 dark:border-rose-950/50 text-xs">
              <span className="text-stone-500 dark:text-stone-400">Last visit stamp</span>
              <span className="font-medium text-stone-800 dark:text-stone-200 tabular-nums">
                {loyaltyCard.lastStampAt
                  ? formatDate(loyaltyCard.lastStampAt, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : 'No visits recorded yet'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-stone-50/80 dark:bg-stone-900/40 border border-rose-200/60 dark:border-rose-950/50 text-xs">
              <span className="text-stone-500 dark:text-stone-400">Card expiration</span>
              <span className="font-medium text-stone-800 dark:text-stone-200 tabular-nums">
                {formatDate(loyaltyCard.expiresAt, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>
        </div>

        {/* How It Works */}
        <div className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/95 dark:bg-stone-900/95 p-6 sm:p-7 shadow-card backdrop-blur-sm space-y-4 font-sans">
          <div className="pb-3 border-b border-rose-200/70 dark:border-rose-950/60">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 stroke-[1.5] text-rose-800 dark:text-rose-300" />
              <h2 className="text-lg sm:text-xl font-serif text-stone-900 dark:text-rose-50 font-normal">
                How It Works
              </h2>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Three simple steps to earn studio loyalty rewards.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-xl bg-stone-50/80 dark:bg-stone-900/40 border border-rose-200/60 dark:border-rose-950/50 space-y-2">
              <div className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-950/70 flex items-center justify-center text-rose-900 dark:text-rose-200 border border-rose-200/80 dark:border-rose-900/60">
                <span className="text-xs font-serif font-semibold tabular-nums">1</span>
              </div>
              <p className="text-xs font-medium text-stone-900 dark:text-rose-50">
                Visit for session
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-normal">
                Receive 1 stamp for each completed private salon appointment visit.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-stone-50/80 dark:bg-stone-900/40 border border-rose-200/60 dark:border-rose-950/50 space-y-2">
              <div className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-950/70 flex items-center justify-center text-rose-900 dark:text-rose-200 border border-rose-200/80 dark:border-rose-900/60">
                <span className="text-xs font-serif font-semibold tabular-nums">2</span>
              </div>
              <p className="text-xs font-medium text-stone-900 dark:text-rose-50">
                Collect 10 stamps
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-normal">
                Fill the 10 tactile debossed stamp card wells on your digital member card.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-stone-50/80 dark:bg-stone-900/40 border border-rose-200/60 dark:border-rose-950/50 space-y-2">
              <div className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-950/70 flex items-center justify-center text-rose-900 dark:text-rose-200 border border-rose-200/80 dark:border-rose-900/60">
                <span className="text-xs font-serif font-semibold tabular-nums">3</span>
              </div>
              <p className="text-xs font-medium text-stone-900 dark:text-rose-50">
                Redeem reward
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-normal">
                Enjoy a complimentary gel manicure set or BIAB overlay on your next visit.
              </p>
            </div>
          </div>
        </div>

        {/* Stamp History Tab */}
        {activeTab === 'history' && (
          <div className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/95 dark:bg-stone-900/95 p-6 sm:p-7 shadow-card backdrop-blur-sm space-y-4 font-sans">
            <div className="pb-3 border-b border-rose-200/70 dark:border-rose-950/60">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 stroke-[1.5] text-rose-800 dark:text-rose-300" />
                <h2 className="text-lg sm:text-xl font-serif text-stone-900 dark:text-rose-50 font-normal">
                  Stamp History
                </h2>
              </div>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Complete record of stamps earned, redeemed, and adjusted.
              </p>
            </div>

            {/* Filter by type */}
            <div className="flex items-center gap-2">
              <label htmlFor="history-filter" className="text-xs text-stone-500 dark:text-stone-400 font-sans">
                Filter by type:
              </label>
              <select
                id="history-filter"
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value as HistoryFilter)}
                className="h-9 px-3 text-xs rounded-xl border border-rose-200/80 dark:border-rose-950/60 bg-white/90 dark:bg-stone-900/90 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-rose-800/30"
              >
                <option value="all">All types</option>
                <option value="EARNED">Earned</option>
                <option value="REDEEMED">Redeemed</option>
                <option value="EXPIRED">Expired</option>
                <option value="ADJUSTMENT">Adjustment</option>
              </select>
            </div>

            {stampHistory?.entries && stampHistory.entries.length > 0 ? (
              <div className="space-y-3">
                {stampHistory.entries
                .filter((entry) => historyFilter === 'all' || entry.type === historyFilter)
                .map((entry, index) => (
                  <div
                    key={entry.id || index}
                    className="flex items-start gap-4 p-4 rounded-xl border border-rose-200/60 dark:border-rose-950/50 bg-stone-50/50 dark:bg-stone-900/30"
                  >
                    <div
                      className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${getEntryIcon(entry.type)}`}
                    >
                      {getEntryIconComponent(entry.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                          {entry.description}
                        </p>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums px-2 py-0.5 rounded-full ${
                            entry.type === 'EARNED' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' :
                            entry.type === 'REDEEMED' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300' :
                            entry.type === 'EXPIRED' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' :
                            'bg-stone-100 text-stone-800 dark:bg-stone-800/40 dark:text-stone-200'
                          }`}
                        >
                          {entry.type === 'REDEEMED' ? '-' : '+'}{entry.stamps} stamp{entry.stamps !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        {formatDate(entry.timestamp, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {entry.bookingId && ` · Booking ${entry.bookingId.slice(0, 8)}`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10">
                <History className="h-12 w-12 text-stone-300 dark:text-stone-600 mx-auto mb-3 stroke-[1.5]" />
                <p className="text-stone-600 dark:text-stone-400 text-sm">No stamp history yet</p>
                <p className="text-xs text-stone-500 dark:text-stone-500 mt-1">
                  Your stamp activity will appear here after completed appointments.
                </p>
              </div>
            )}

            {stampHistory && (
              <div className="pt-4 border-t border-rose-200/70 dark:border-rose-950/60">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-500 dark:text-stone-400">Total stamps earned</span>
                  <span className="font-mono font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                    {stampHistory.totalStamps}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tiers Tab */}
        {activeTab === 'tiers' && (
          <div className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/95 dark:bg-stone-900/95 p-6 sm:p-7 shadow-card backdrop-blur-sm space-y-6 font-sans">
            <div className="pb-3 border-b border-rose-200/70 dark:border-rose-950/60">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 stroke-[1.5] text-rose-800 dark:text-rose-300" />
                <h2 className="text-lg sm:text-xl font-serif text-stone-900 dark:text-rose-50 font-normal">
                  Loyalty Tiers
                </h2>
              </div>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Progress through tiers to unlock enhanced studio benefits.
              </p>
            </div>

            {tiers.length > 0 ? (
              <div className="space-y-4">
                {tiers.map((tier, index) => (
                  <TierCard
                    key={tier.name}
                    tier={tier}
                    isCurrent={loyaltyCard?.tier?.toUpperCase() === tier.name.toUpperCase()}
                    currentStamps={stampCount}
                    maxStamps={MAX_STAMPS}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-10">
                <Award className="h-12 w-12 text-stone-300 dark:text-stone-600 mx-auto mb-3 stroke-[1.5]" />
                <p className="text-stone-600 dark:text-stone-400 text-sm">Tier information loading...</p>
              </div>
            )}

            {/* Tier progression indicator */}
            <div className="pt-4 border-t border-rose-200/70 dark:border-rose-950/60">
              <p className="text-xs text-stone-500 dark:text-stone-400 text-center mb-3">
                Your current progress toward next tier
              </p>
              <div className="flex items-center justify-center gap-4 text-xs">
                {tiers
                  .filter((t) => t.name !== 'BRONZE')
                  .map((tier, index) => {
                    const tierStamps = tier.minStamps;
                    const isReached = stampCount >= tierStamps;
                    const isNext = !isReached && tiers.filter((t) => t.name !== 'BRONZE').every((t, i) =>
                      i <= index || stampCount < t.minStamps
                    );
                    return (
                      <div
                        key={tier.name}
                        className="flex flex-col items-center gap-1.5"
                      >
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all ${
                            isReached
                              ? 'bg-rose-900 border-rose-900 text-white'
                              : isNext
                              ? 'bg-white border-rose-400 text-rose-600 dark:bg-stone-800 dark:border-rose-500 dark:text-rose-400'
                              : 'bg-white border-stone-200 text-stone-400 dark:bg-stone-800 dark:border-stone-700 dark:text-stone-500'
                          }`}
                        >
                          {tier.name === 'SILVER' ? (
                            <span className="text-lg font-bold">{isReached ? '✓' : ''}</span>
                          ) : tier.name === 'GOLD' ? (
                            <span className="text-lg font-bold">{isReached ? '✓' : '★'}</span>
                          ) : null}
                        </div>
                        <span className={`font-medium ${isReached ? 'text-rose-800 dark:text-rose-300' : isNext ? 'text-rose-600 dark:text-rose-400' : 'text-stone-500 dark:text-stone-400'}`}>
                          {tier.name}
                        </span>
                        <span className="text-[10px] text-stone-400 dark:text-stone-500">
                          {tierStamps} stamps
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('card')}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-colors ${
              activeTab === 'card'
                ? 'bg-rose-900 text-white shadow-xs'
                : 'bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200/80 dark:border-rose-950/60'
            }`}
          >
            My Card
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-colors ${
              activeTab === 'history'
                ? 'bg-rose-900 text-white shadow-xs'
                : 'bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200/80 dark:border-rose-950/60'
            }`}
          >
            <History className="h-3.5 w-3.5 stroke-[1.5] inline-block mr-1" />
            History
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tiers')}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-colors ${
              activeTab === 'tiers'
                ? 'bg-rose-900 text-white shadow-xs'
                : 'bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200/80 dark:border-rose-950/60'
            }`}
          >
            <Award className="h-3.5 w-3.5 stroke-[1.5] inline-block mr-1" />
            Tiers
          </button>
        </div>

        {/* Member QR Presentation Modal */}
        <Modal
          isOpen={isCustomerQROpen}
          onClose={() => setIsCustomerQROpen(false)}
          title="Member Stamp QR"
          description="Present to nail artist during checkout to record your visit."
          size="sm"
        >
          <div className="space-y-4 pt-1 font-sans">
            <div className="flex justify-center py-2">
              <div className="p-4 rounded-2xl bg-white border border-rose-200/80 shadow-card">
                <QRCodeSVG
                  value={loyaltyCard.id}
                  size={180}
                  level="M"
                />
              </div>
            </div>

            <div className="text-center space-y-1">
              <p className="text-[11px] font-mono text-stone-500 dark:text-stone-400 tabular-nums">
                Card ID: {loyaltyCard.id}
              </p>
              <p className="text-xs text-stone-600 dark:text-stone-300">
                Staff scans this QR code to issue stamps or verify reward redemption.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsCustomerQROpen(false)}
              className="w-full inline-flex items-center justify-center h-10 px-5 rounded-full bg-rose-900 hover:bg-rose-950 text-white text-xs font-medium transition-colors shadow-xs"
            >
              Done
            </button>
          </div>
        </Modal>

        {/* QR Scanner Modal */}
        <QRScanner
          isOpen={isScannerOpen}
          onClose={() => setIsScannerOpen(false)}
          onScanSuccess={handleAddStamp}
        />
      </div>
    </div>
  );
}

function getEntryIcon(type: string): string {
  switch (type) {
    case 'EARNED':
      return 'bg-emerald-100 dark:bg-emerald-900/40';
    case 'REDEEMED':
      return 'bg-rose-100 dark:bg-rose-950/40';
    case 'EXPIRED':
      return 'bg-amber-100 dark:bg-amber-900/40';
    default:
      return 'bg-stone-100 dark:bg-stone-800/40';
  }
}

function getEntryIconComponent(type: string) {
  switch (type) {
    case 'EARNED':
      return <Check className="h-5 w-5 stroke-[1.5] text-emerald-700 dark:text-emerald-400" />;
    case 'REDEEMED':
      return <Gift className="h-5 w-5 stroke-[1.5] text-rose-700 dark:text-rose-400" />;
    case 'EXPIRED':
      return <Clock className="h-5 w-5 stroke-[1.5] text-amber-700 dark:text-amber-400" />;
    default:
      return <AlertCircle className="h-5 w-5 stroke-[1.5] text-stone-600 dark:text-stone-400" />;
  }
}

interface TierCardProps {
  tier: LoyaltyTierDto;
  isCurrent: boolean;
  currentStamps: number;
  maxStamps: number;
}

function TierCard({ tier, isCurrent, currentStamps, maxStamps }: TierCardProps) {
  const tierConfig: Record<string, { color: string; bg: string; border: string; text: string; iconColor: string }> = {
    BRONZE: {
      color: '#CD7F32',
      bg: 'bg-amber-50 dark:bg-amber-950/40',
      border: 'border-amber-200 dark:border-amber-800',
      text: 'text-amber-900 dark:text-amber-200',
      iconColor: 'text-amber-700 dark:text-amber-400',
    },
    SILVER: {
      color: '#C0C0C0',
      bg: 'bg-slate-50 dark:bg-slate-900/40',
      border: 'border-slate-200 dark:border-slate-700',
      text: 'text-slate-900 dark:text-slate-200',
      iconColor: 'text-slate-700 dark:text-slate-400',
    },
    GOLD: {
      color: '#FFD700',
      bg: 'bg-yellow-50 dark:bg-yellow-950/40',
      border: 'border-yellow-200 dark:border-yellow-800',
      text: 'text-yellow-900 dark:text-yellow-200',
      iconColor: 'text-yellow-700 dark:text-yellow-400',
    },
  };

  const config = tierConfig[tier.name.toUpperCase()] || tierConfig.BRONZE;
  const isReached = currentStamps >= tier.minStamps;

  return (
    <div
      className={`rounded-2xl p-5 border-2 transition-all relative overflow-hidden ${
        isCurrent
          ? `${config.border} ${config.bg} ring-2 ring-rose-800/30 shadow-[0_0_0_2px_rgba(136,19,55,0.15)]`
          : isReached
          ? `${config.border} ${config.bg}`
          : 'border-rose-200/60 dark:border-rose-950/50 bg-white/80 dark:bg-stone-900/80'
      }`}
    >
      {isCurrent && (
        <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 text-[10px] font-semibold">
          CURRENT
        </div>
      )}
      <div className="flex items-start gap-4">
        <div
          className={`flex-shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center ${config.bg} ${config.border}`}
        >
          {tier.name === 'BRONZE' ? (
            <span className="text-2xl font-bold" style={{ color: config.color }}>★</span>
          ) : tier.name === 'SILVER' ? (
            <span className="text-2xl font-bold" style={{ color: config.color }}>★★</span>
          ) : (
            <span className="text-2xl font-bold" style={{ color: config.color }}>★★★</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className={`font-serif text-lg ${config.text}`}>{tier.name} Tier</h3>
            {isReached && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-[10px] font-medium">
                <Check className="h-3 w-3 stroke-[1.5]" />
                Unlocked
              </span>
            )}
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Requires {tier.minStamps} stamps {tier.maxStamps ? `· Up to ${tier.maxStamps} stamps` : ''}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tier.rewards.map((reward, index) => (
              <Badge
                key={index}
                variant="outline"
                className={`text-[10px] py-1 px-2.5 ${config.border} ${config.text}`}
              >
                {reward}
              </Badge>
            ))}
          </div>
          {!isReached && !isCurrent && currentStamps < tier.minStamps && (
            <p className="mt-2 text-xs text-rose-700 dark:text-rose-400 font-medium">
              {tier.minStamps - currentStamps} more stamp{tier.minStamps - currentStamps !== 1 ? 's' : ''} to unlock
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
