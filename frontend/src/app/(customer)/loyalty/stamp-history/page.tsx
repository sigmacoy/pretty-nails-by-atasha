'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@/hooks/useApi';
import { loyaltyApi } from '@/lib/api';
import { StampHistoryDto, StampHistoryEntryDto, LoyaltyCardDto, LoyaltyStampDto } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui';
import { toast } from 'sonner';
import {
  Stamp,
  Calendar,
  Clock,
  Award,
  CheckCircle,
  XCircle,
  ArrowLeft,
  Filter,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { format } from 'date-fns';
import Link from 'next/link';

type FilterType = 'all' | 'earned' | 'redeemed' | 'expired' | 'adjustment';

/**
 * PURPOSE: Displays the customer's loyalty stamp transaction history.
 * PARAMS: None.
 * RETURNS: JSX.Element - Stamp history page.
 * SIDE EFFECTS: Fetches stamp history via loyaltyApi.
 * CALLED BY / CALLS: Calls loyaltyApi; Next.js route `/loyalty/stamp-history`.
 * GOTCHAS: None.
 */
export default function CustomerStampHistoryPage() {
  const [filter, setFilter] = useState<FilterType>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const { data: cardData } = useQuery(() => loyaltyApi.getCard(), { enabled: true });
  const { data: historyData, isLoading, refetch } = useQuery(
    () => loyaltyApi.getStampHistory(),
    { enabled: true }
  );

  // Transform backend LoyaltyStampDto[] to frontend StampHistoryDto format
  const transformStampHistory = (stamps: LoyaltyStampDto[]): StampHistoryDto => {
    const entries: StampHistoryEntryDto[] = stamps.map((stamp) => {
      const source = stamp.source || 'SERVICE';
      let type: StampHistoryEntryDto['type'] = 'EARNED';
      let description = 'Stamp earned';

      switch (source) {
        case 'SERVICE':
        case 'AMOUNT':
        case 'QR_SCAN':
        case 'QR_SCAN_STAFF':
        case 'MANUAL_STAFF':
          type = 'EARNED';
          description = source === 'AMOUNT' ? 'Spending threshold reached' : 'Service completed';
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
  const entries = stampHistory?.entries || [];
  const filteredEntries = entries
    .filter((entry: StampHistoryEntryDto) => {
      if (filter === 'all') return true;
      return entry.type === filter.toUpperCase();
    })
    .sort((a: StampHistoryEntryDto, b: StampHistoryEntryDto) => {
      const dateA = new Date(a.timestamp).getTime();
      const dateB = new Date(b.timestamp).getTime();
      return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

  const stats = {
    totalEarned: entries.filter((e: StampHistoryEntryDto) => e.type === 'EARNED').reduce((sum: number, e: StampHistoryEntryDto) => sum + e.stamps, 0) || 0,
    totalRedeemed: entries.filter((e: StampHistoryEntryDto) => e.type === 'REDEEMED').reduce((sum: number, e: StampHistoryEntryDto) => sum + Math.abs(e.stamps), 0) || 0,
    totalExpired: entries.filter((e: StampHistoryEntryDto) => e.type === 'EXPIRED').reduce((sum: number, e: StampHistoryEntryDto) => sum + Math.abs(e.stamps), 0) || 0,
    netStamps: cardData?.data?.stampCount || 0,
  };

  const filterOptions: { value: FilterType; label: string; icon: typeof Stamp }[] = [
    { value: 'all', label: 'All', icon: Stamp },
    { value: 'earned', label: 'Earned', icon: Stamp },
    { value: 'redeemed', label: 'Redeemed', icon: Award },
    { value: 'expired', label: 'Expired', icon: XCircle },
    { value: 'adjustment', label: 'Adjustments', icon: CheckCircle },
  ];

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'EARNED':
        return { bg: 'bg-emerald-100/30', text: 'text-emerald-800', border: 'border-emerald-200', icon: Stamp };
      case 'REDEEMED':
        return { bg: 'bg-rose-100/30', text: 'text-rose-800', border: 'border-rose-200', icon: Award };
      case 'EXPIRED':
        return { bg: 'bg-amber-100/30', text: 'text-amber-800', border: 'border-amber-200', icon: XCircle };
      case 'ADJUSTMENT':
        return { bg: 'bg-slate-100/30', text: 'text-slate-700', border: 'border-slate-200', icon: CheckCircle };
      default:
        return { bg: 'bg-stone-100/30', text: 'text-stone-700', border: 'border-stone-200', icon: Stamp };
    }
  };

  const getStampsDisplay = (entry: StampHistoryEntryDto) => {
    if (entry.type === 'EARNED' || entry.type === 'ADJUSTMENT') {
      return { sign: '+', color: 'text-emerald-700', value: entry.stamps };
    }
    return { sign: '', color: 'text-rose-700', value: entry.stamps };
  };

  return (
    <div className="space-y-8 -m-4 sm:-m-6 lg:-m-8 p-6 sm:p-8 lg:p-10 min-h-screen bg-[#FFF0F3] text-stone-900 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-rose-200/80">
        <div>
          <div className="flex items-center gap-3">
            <Link
              href="/loyalty"
              className="p-2 rounded-xl border border-rose-200/80 bg-white/80 text-rose-800 hover:bg-rose-100/60 transition-colors"
              aria-label="Back to loyalty card"
            >
              <ArrowLeft className="h-5 w-5 stroke-[1.5]" />
            </Link>
            <div>
              <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-stone-900">
                Stamp History
              </h1>
              <p className="mt-2 text-sm text-stone-600 max-w-2xl font-normal leading-relaxed">
                Complete record of stamps earned, redeemed, expired, and adjusted on your loyalty card.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {cardData?.data && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-full border border-rose-200/80 bg-white/80 text-sm font-medium text-rose-900">
              <Stamp className="h-4 w-4" />
              <span>{cardData.data.stampCount} stamps • {cardData.data.tier}</span>
            </div>
          )}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="rounded-2xl border border-rose-200/80 bg-white/80 backdrop-blur-sm p-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-emerald-50/30 border border-emerald-200 flex items-center justify-center">
              <Stamp className="h-5 w-5 text-emerald-700 stroke-[1.5]" />
            </div>
            <div>
              <p className="text-2xl font-serif font-medium text-stone-900 tabular-nums">{stats.totalEarned}</p>
              <p className="text-xs text-stone-500 font-sans">Total Earned</p>
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl border border-rose-200/80 bg-white/80 backdrop-blur-sm p-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-rose-50/30 border border-rose-200 flex items-center justify-center">
              <Award className="h-5 w-5 text-rose-700 stroke-[1.5]" />
            </div>
            <div>
              <p className="text-2xl font-serif font-medium text-stone-900 tabular-nums">{stats.totalRedeemed}</p>
              <p className="text-xs text-stone-500 font-sans">Total Redeemed</p>
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl border border-rose-200/80 bg-white/80 backdrop-blur-sm p-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-amber-50/30 border border-amber-200 flex items-center justify-center">
              <XCircle className="h-5 w-5 text-amber-700 stroke-[1.5]" />
            </div>
            <div>
              <p className="text-2xl font-serif font-medium text-stone-900 tabular-nums">{stats.totalExpired}</p>
              <p className="text-xs text-stone-500 font-sans">Total Expired</p>
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl border border-rose-200/80 bg-white/80 backdrop-blur-sm p-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-rose-50/30 border border-rose-200 flex items-center justify-center">
              <Stamp className="h-5 w-5 text-rose-700 stroke-[1.5]" />
            </div>
            <div>
              <p className="text-2xl font-serif font-medium text-stone-900 tabular-nums">{stats.netStamps}</p>
              <p className="text-xs text-stone-500 font-sans">Current Balance</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Filter & Sort Controls */}
      <Card className="rounded-2xl border border-rose-200/80 bg-white/80 backdrop-blur-sm p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-stone-500" />
            <span className="text-xs text-stone-500 font-medium">Filter:</span>
            <div className="flex gap-1 bg-stone-100/50 rounded-xl p-1">
              {filterOptions.map(opt => {
                const isActive = filter === opt.value;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFilter(opt.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-white shadow-sm text-rose-800'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 stroke-[1.5]" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-500">Sort:</span>
            <Button
              type="button"
              variant={sortOrder === 'desc' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setSortOrder('desc')}
              className="h-10 px-3 rounded-full text-xs"
            >
              <ChevronDown className="h-3.5 w-3.5" />
              Newest
            </Button>
            <Button
              type="button"
              variant={sortOrder === 'asc' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setSortOrder('asc')}
              className="h-10 px-3 rounded-full text-xs"
            >
              <ChevronUp className="h-3.5 w-3.5" />
              Oldest
            </Button>
          </div>
        </div>
      </Card>

      {/* History List */}
      <Card className="rounded-2xl border border-rose-200/80 bg-white/80 backdrop-blur-sm overflow-hidden">
        {isLoading ? (
          <CardContent className="p-6 space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} variant="rectangular" className="h-20 w-full rounded-xl border border-rose-200/60 bg-rose-50/40" />
            ))}
          </CardContent>
        ) : filteredEntries.length === 0 ? (
          <CardContent className="p-12 text-center">
            <div className="h-16 w-16 rounded-full bg-rose-50/60 border border-rose-200/60 flex items-center justify-center mx-auto mb-4">
              <Stamp className="h-8 w-8 text-rose-400 stroke-[1.5]" />
            </div>
            <h3 className="text-lg font-serif font-medium text-stone-900 mb-2">
              No stamp history found
            </h3>
            <p className="text-sm text-stone-500 max-w-xs mx-auto">
              {filter !== 'all' ? 'No entries match this filter.' : 'Your stamp history will appear here after your first visit.'}
            </p>
            {filter !== 'all' && (
              <Button type="button" variant="outline" size="sm" onClick={() => setFilter('all')} className="mt-4">
                Show all entries
              </Button>
            )}
          </CardContent>
        ) : (
          <div className="divide-y divide-rose-200/60">
            {filteredEntries.map((entry, index) => {
              const typeBadge = getTypeBadge(entry.type);
              const stampsDisplay = getStampsDisplay(entry);
              const Icon = typeBadge.icon;

              return (
                <div key={entry.id} className="p-5 hover:bg-rose-50/30 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <div className={`h-12 w-12 rounded-full ${typeBadge.bg} border ${typeBadge.border} flex items-center justify-center flex-shrink-0`}>
                        <Icon className="h-5 w-5 stroke-[1.5]" style={{ color: `var(--${entry.type.toLowerCase()}-color)` }} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-900 truncate">{entry.description}</p>
                        <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-stone-500 font-sans">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {format(new Date(entry.timestamp), 'MMM d, yyyy')}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {format(new Date(entry.timestamp), 'h:mm a')}
                          </span>
                          {entry.bookingId && (
                            <span className="flex items-center gap-1 text-rose-700 font-mono">
                              #{entry.bookingId}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 sm:flex-shrink-0">
                      <div className={`text-right ${stampsDisplay.color} font-mono font-semibold text-lg`}>
                        {stampsDisplay.sign}{stampsDisplay.value}
                      </div>
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold ${typeBadge.bg} ${typeBadge.text} ${typeBadge.border}`}>
                        {entry.type}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Footer Note */}
      <div className="text-center text-xs text-stone-500 font-sans">
        <p>Stamp history is updated in real-time. Contact the studio if you notice any discrepancies.</p>
        <Link href="/loyalty" className="text-rose-700 hover:underline ml-2 font-medium">
          ← Back to loyalty card
        </Link>
      </div>
    </div>
  );
}