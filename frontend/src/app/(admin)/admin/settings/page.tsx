'use client';

import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation } from '@/hooks/useApi';
import { adminApi } from '@/lib/api';
import Link from 'next/link';
import { LoyaltySettingsDto, GeneralSettingsDto, AuditLogDto, AuditLogPage } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { toast } from 'sonner';
import {
  Sliders,
  Award,
  Clock,
  DollarSign,
  ShieldCheck,
  Save,
  RotateCcw,
  Building2,
  CreditCard,
  HeartPulse,
  FileText,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAdminErrors } from '@/components/admin/AdminErrorBanner';
import { formatDate, formatTime, cn } from '@/lib/utils';

const INITIAL_GENERAL_DEFAULTS: GeneralSettingsDto = {
  openTime: '09:00',
  closeTime: '18:00',
  slotDuration: 30,
  timezone: 'Asia/Manila',
};

const INITIAL_DEFAULTS: LoyaltySettingsDto = {
  stampsPerService: 1,
  stampsPerAmount: 1,
  amountThreshold: 100000, // stored in centavos (1000 pesos = 100000 centavos)
  freeServiceReward: 'Free Nail Set',
  cardExpiryMonths: 12,
  rewardThreshold: 9,
};

const AMOUNT_PRESETS = [
  { label: '₱500', value: 50000 },
  { label: '₱1,000', value: 100000 },
  { label: '₱1,500', value: 150000 },
  { label: '₱2,000', value: 200000 },
];

const EXPIRY_PRESETS = [
  { label: '6 months', value: 6 },
  { label: '12 months', value: 12 },
  { label: '24 months', value: 24 },
];

type SettingsTab = 'settings' | 'audit';

function getActionLabel(action: string): string {
  return action
    .split('_')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function AuditLogTab() {
  const { addError, clearErrors } = useAdminErrors();
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [filters, setFilters] = useState({
    userId: '',
    action: '',
    entityType: '',
    startDate: '',
    endDate: '',
    search: '',
  });

  const fetchAuditLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {
        ...filters,
        page: currentPage,
        size: 20,
      };
      // Remove empty params
      Object.keys(params).forEach(key => {
        if (params[key as keyof typeof params] === '' || params[key as keyof typeof params] === undefined) {
          delete params[key as keyof typeof params];
        }
      });

      const response = await adminApi.getAuditLogs(params);
      setAuditLogs(response.data.content || []);
      setTotalPages(response.data.totalPages || 1);
      setTotalElements(response.data.totalElements || 0);
      clearErrors();
    } catch (err: unknown) {
      const error = err as { message?: string };
      addError(error.message || 'Failed to load audit logs.');
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, filters, addError, clearErrors]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setCurrentPage(0);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(0);
  };

  const handleClearFilters = () => {
    setFilters({
      userId: '',
      action: '',
      entityType: '',
      startDate: '',
      endDate: '',
      search: '',
    });
    setCurrentPage(0);
  };

  const hasActiveFilters = Object.values(filters).some(v => v !== '');

  return (
    <div className="space-y-6 max-w-5xl">
      <Card className="rounded-2xl border border-rose-200/80 bg-white/80[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
        <CardHeader className="border-b border-rose-200/60 pb-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-rose-50/40 border border-rose-200/70 flex items-center justify-center text-rose-800 shrink-0">
              <FileText className="h-5 w-5 stroke-[1.5]" />
            </div>
            <div>
              <CardTitle className="text-lg font-serif font-medium text-stone-900">
                Audit Log
              </CardTitle>
              <CardDescription className="text-xs text-stone-500 mt-0.5">
                Track administrative actions and system events
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {/* Filters */}
          <div className="space-y-4 mb-6 p-4 rounded-xl border border-rose-200/60 bg-rose-50/40">
            <form onSubmit={handleSearch} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Input
                  label="Search"
                  placeholder="Search description..."
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                />
                <Input
                  label="Action"
                  placeholder="e.g. UPDATE_BOOKING"
                  value={filters.action}
                  onChange={(e) => handleFilterChange('action', e.target.value.toUpperCase())}
                />
                <Input
                  label="Entity Type"
                  placeholder="e.g. Booking"
                  value={filters.entityType}
                  onChange={(e) => handleFilterChange('entityType', e.target.value)}
                />
                <Input
                  label="User ID"
                  placeholder="Filter by user"
                  value={filters.userId}
                  onChange={(e) => handleFilterChange('userId', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Start Date"
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => handleFilterChange('startDate', e.target.value)}
                />
                <Input
                  label="End Date"
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => handleFilterChange('endDate', e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-rose-200/60">
                <div className="flex items-center gap-2 text-xs text-stone-500">
                  <span>{totalElements} total records</span>
                  {hasActiveFilters && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100/40 text-amber-800 border border-amber-200/80">
                      Filters active
                    </span>
                  )}
                </div>
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleClearFilters}
                    className="h-9 px-3 text-xs gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Clear
                  </Button>
                )}
              </div>
            </form>
          </div>

          {/* Audit Log Table */}
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full rounded-xl" />
                ))}
              </div>
            ) : auditLogs.length === 0 ? (
              <div className="p-12 text-center">
                <FileText className="h-12 w-12 text-stone-300 mx-auto mb-3 stroke-[1]" />
                <h3 className="font-serif text-lg text-stone-900 mb-1">
                  No audit logs found
                </h3>
                <p className="text-xs text-stone-500 max-w-sm mx-auto">
                  {hasActiveFilters ? 'Try adjusting your filters to find matching records.' : 'No administrative actions have been recorded yet.'}
                </p>
              </div>
            ) : (
              <>
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-y border-rose-200/80 bg-rose-50/70[#20111A]/90 text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-800">
                      <th className="py-3 px-4">Timestamp</th>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Entity</th>
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4">IP Address</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rose-200/60">
                    {auditLogs.map((log) => (
                      <tr
                        key={log.id}
                        className="hover:bg-rose-50/40:bg-rose-950/20 transition-colors duration-150"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-stone-700 whitespace-nowrap">
                          {log.createdAt ? formatDate(log.createdAt) + ' ' + formatTime(log.createdAt) : '—'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-rose-100/60 text-rose-900 border border-rose-200/80">
                            {getActionLabel(log.action)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-stone-700">
                          {log.entityType ? (
                            <>
                              <span className="font-medium">{log.entityType}</span>
                              {log.entityId && (
                                <span className="text-[10px] text-stone-400 ml-1 font-mono">
                                  #{log.entityId.slice(-8)}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-stone-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-stone-700">
                          {log.userEmail ? (
                            <div className="space-y-0.5">
                              <span className="font-medium text-stone-900">{log.userEmail}</span>
                              {log.userRole && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-50/40 text-rose-800 border border-rose-200/80">
                                  {log.userRole}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-stone-400">System</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-stone-600 max-w-xs truncate">
                          {log.description || '—'}
                        </td>
                        <td className="py-3 px-4 font-mono text-[10px] text-stone-500">
                          {log.ipAddress || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-4 border-t border-rose-200/60">
                    <div className="text-xs text-stone-500">
                      Page {currentPage + 1} of {totalPages} • {totalElements} records
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.max(0, p - 1))}
                        disabled={currentPage === 0}
                        className="h-8 px-3 text-xs"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        Prev
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))}
                        disabled={currentPage >= totalPages - 1}
                        className="h-8 px-3 text-xs"
                      >
                        Next
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * PURPOSE: Admin settings page for configuring studio policies, payment details, and booking rules.
 * PARAMS: None.
 * RETURNS: JSX.Element - Admin settings page.
 * SIDE EFFECTS: Fetches and updates studio settings via adminApi.
 * CALLED BY / CALLS: Calls adminApi; Next.js route `/admin/settings`.
 * GOTCHAS: None.
 */
export default function AdminSettingsPage() {
  const { addError, clearErrors } = useAdminErrors();
  const [activeTab, setActiveTab] = useState<SettingsTab>('settings');
  const [formData, setFormData] = useState<LoyaltySettingsDto>(INITIAL_DEFAULTS);
  const [generalData, setGeneralData] = useState<GeneralSettingsDto>(INITIAL_GENERAL_DEFAULTS);

  const { data: settingsData, isLoading, refetch } = useQuery(
    () => adminApi.getSettings(),
    {
      enabled: true,
      onError: (err) => {
        addError(err.message || 'Failed to load studio settings. Please try again.');
      },
      onSuccess: () => {
        clearErrors();
      },
    }
  );

  const { data: generalSettingsData, refetch: refetchGeneral } = useQuery(
    () => adminApi.getGeneralSettings(),
    { enabled: true }
  );

  const updateMutation = useMutation(
    async ({ loyalty, general }: { loyalty: LoyaltySettingsDto; general: GeneralSettingsDto }) => {
      await Promise.all([
        adminApi.updateSettings(loyalty),
        adminApi.updateGeneralSettings(general),
      ]);
    },
    {
      onSuccess: () => {
        toast.success('Studio configuration updated.');
        refetch();
        refetchGeneral();
      },
      onError: (error: Error) => {
        toast.error(error.message || 'Could not save studio settings. Check connection and retry.');
      },
    }
  );

  // Synchronize form data when settings load without render loops
  useEffect(() => {
    if (settingsData?.data) {
      setFormData(settingsData.data);
    }
  }, [settingsData]);

  useEffect(() => {
    if (generalSettingsData?.data) {
      setGeneralData({
        openTime: generalSettingsData.data.openTime || '09:00',
        closeTime: generalSettingsData.data.closeTime || '18:00',
        slotDuration: generalSettingsData.data.slotDuration || 30,
        timezone: generalSettingsData.data.timezone || 'Asia/Manila',
      });
    }
  }, [generalSettingsData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate({ loyalty: formData, general: generalData });
  };

  const handleChange = (field: keyof LoyaltySettingsDto, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleGeneralChange = (field: keyof GeneralSettingsDto, value: string | number) => {
    setGeneralData(prev => ({ ...prev, [field]: value }));
  };

  const handleReset = () => {
    if (settingsData?.data) {
      setFormData(settingsData.data);
    } else {
      setFormData(INITIAL_DEFAULTS);
    }
    if (generalSettingsData?.data) {
      setGeneralData(generalSettingsData.data);
    } else {
      setGeneralData(INITIAL_GENERAL_DEFAULTS);
    }
    toast.info('Studio configuration changes reset to saved values.');
  };

  const activeSaved = settingsData?.data || INITIAL_DEFAULTS;
  const activeGeneralSaved = generalSettingsData?.data || INITIAL_GENERAL_DEFAULTS;
  const isDirty =
    JSON.stringify(formData) !== JSON.stringify(activeSaved) ||
    JSON.stringify(generalData) !== JSON.stringify(activeGeneralSaved);

  return (
    <div className="space-y-8 -m-4 sm:-m-6 lg:-m-8 p-6 sm:p-8 lg:p-10 min-h-screen bg-[#FFF0F3][#160D12] text-foreground selection:bg-rose-200 selection:text-rose-950 transition-colors pb-16">
      {/* Standard Header Block */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-rose-200/80">
        <div>

          <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-stone-900">
            Studio Configuration & Policies
          </h1>
          <p className="mt-2 text-sm text-stone-600 max-w-2xl font-normal leading-relaxed">
            Manage studio identity parameters, reservation deposit guidelines, dry autoclave sterilization protocols, and loyalty stamp rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full border border-rose-200/80 bg-white/80 text-xs font-medium text-rose-900 shadow-xs">
            Studio Administration
          </span>
          {isDirty && activeTab === 'settings' && (
            <span className="inline-flex items-center px-4 py-1.5 rounded-full text-xs font-medium bg-amber-50/40 text-amber-800 border border-amber-200/80">
              Unsaved changes
            </span>
          )}
          {isDirty && activeTab === 'settings' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              disabled={updateMutation.isPending}
              className="h-12 px-6 rounded-full border-rose-300/80 text-xs font-medium gap-2"
            >
              <RotateCcw className="h-4 w-4 stroke-[1.5]" />
              Reset changes
            </Button>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 bg-white/80 rounded-2xl border border-rose-200/80 p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={cn(
            'flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium transition-colors',
            activeTab === 'settings'
              ? 'bg-rose-900 text-white shadow-sm'
              : 'text-stone-600 hover:text-stone-900:text-stone-100'
          )}
        >
          <Sliders className="h-4 w-4 stroke-[1.5]" />
          Settings
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={cn(
            'flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium transition-colors',
            activeTab === 'audit'
              ? 'bg-rose-900 text-white shadow-sm'
              : 'text-stone-600 hover:text-stone-900:text-stone-100'
          )}
        >
          <FileText className="h-4 w-4 stroke-[1.5]" />
          Audit Log
        </button>
      </div>

      {activeTab === 'settings' && (
        <>
          <form onSubmit={handleSubmit} className="space-y-8 max-w-5xl">
        {/* Domain 1: Studio Identity & Location */}
        <Card className="rounded-2xl border border-rose-200/80 bg-white/80[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <CardHeader className="border-b border-rose-200/60 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50/40 border border-rose-200/70 flex items-center justify-center text-rose-800 shrink-0">
                <Building2 className="h-5 w-5 stroke-[1.5]" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif font-medium text-stone-900">
                  1. Studio Identity & Location
                </CardTitle>
                <CardDescription className="text-xs text-stone-500 mt-0.5">
                  Private sanctuary profile, physical studio address, and 1-on-1 booking model
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-rose-200/60 bg-rose-50/40 space-y-1">
                <span className="text-[11px] text-stone-500 block font-sans">Official Studio Name</span>
                <p className="font-serif font-medium text-base text-stone-900">
                  Pretty Nails by Atasha · Cebu City
                </p>
                <p className="text-xs text-stone-500">
                  Private 1-on-1 nail studio sanctuary
                </p>
              </div>

              <div className="p-4 rounded-xl border border-rose-200/60 bg-rose-50/40 space-y-1">
                <span className="text-[11px] text-stone-500 block font-sans">Location & Sanctuary Notice</span>
                <p className="font-sans font-medium text-xs text-stone-900">
                  Cebu City, Central Visayas, Philippines
                </p>
                <p className="text-xs text-stone-500">
                  Private residence studio, exact address provided upon deposit verification
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-rose-200/60 bg-white/70 text-xs text-stone-600 leading-relaxed space-y-1">
              <p className="font-semibold text-stone-900">Private 1-on-1 Studio Model:</p>
              <p className="text-stone-600 font-sans">
                Each appointment is booked exclusively for one client at a time. No double-booking or walk-in queue overlaps are allowed. A mandatory 15-minute buffer is scheduled between clients for room sanitation and tool sterilization.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Domain 2: Reservation & Deposit Policy */}
        <Card className="rounded-2xl border border-rose-200/80 bg-white/80[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <CardHeader className="border-b border-rose-200/60 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50/40 border border-rose-200/70 flex items-center justify-center text-rose-800 shrink-0">
                <CreditCard className="h-5 w-5 stroke-[1.5]" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif font-medium text-stone-900">
                  2. Reservation & Deposit Policy
                </CardTitle>
                <CardDescription className="text-xs text-stone-500 mt-0.5">
                  Manual GCash & Maya transfer verification workflow and deposit terms
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-rose-200/60 bg-rose-50/40 space-y-1">
                <span className="text-[11px] text-stone-500 block font-sans">Standard Reservation Deposit</span>
                <p className="font-mono font-semibold text-lg text-stone-900 tabular-nums">
                  ₱100.00
                </p>
                <p className="text-xs text-stone-500 font-sans">
                  Credited toward final counter balance
                </p>
              </div>

              <div className="p-4 rounded-xl border border-rose-200/60 bg-rose-50/40 space-y-1">
                <span className="text-[11px] text-stone-500 block font-sans">Confirmation Mode</span>
                <p className="font-sans font-semibold text-xs text-rose-900 uppercase tracking-wide">
                  Manual Verification Only
                </p>
                <p className="text-xs text-stone-500 font-sans">
                  Instant automatic slot confirmation is permanently disabled
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-rose-200/70 bg-rose-50/50 text-xs text-stone-700 leading-relaxed space-y-2">
              <p className="font-semibold text-rose-950">Manual Verification Protocol:</p>
              <ul className="list-disc list-inside space-y-1 text-stone-600 font-sans">
                <li>Clients submit a GCash or Maya payment transaction reference upon checkout.</li>
                <li>Studio staff reviews payment references manually against transaction statements before changing status from Pending to Confirmed.</li>
                <li>Clients may reschedule up to 24 hours prior to appointment without forfeiting their reservation deposit.</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Domain 3: Hygiene & Sanitation Protocol */}
        <Card className="rounded-2xl border border-rose-200/80 bg-white/80[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <CardHeader className="border-b border-rose-200/60 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50/40 border border-rose-200/70 flex items-center justify-center text-rose-800 shrink-0">
                <HeartPulse className="h-5 w-5 stroke-[1.5]" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif font-medium text-stone-900">
                  3. Hygiene & Sanitation Protocol
                </CardTitle>
                <CardDescription className="text-xs text-stone-500 mt-0.5">
                  Hospital-grade dry autoclave sterilization standards and single-use tool policies
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-rose-200/60 bg-rose-50/40 space-y-1">
                <span className="text-[11px] text-stone-500 block font-sans">Metal Implements</span>
                <p className="font-sans font-semibold text-xs text-stone-900">
                  Dry Autoclave Cycle
                </p>
                <p className="text-[11px] text-stone-500">
                  160°C medical sterilization with chemical indicator verification
                </p>
              </div>

              <div className="p-4 rounded-xl border border-rose-200/60 bg-rose-50/40 space-y-1">
                <span className="text-[11px] text-stone-500 block font-sans">Client Pouch Unsealing</span>
                <p className="font-sans font-semibold text-xs text-stone-900">
                  Unsealed In Client Presence
                </p>
                <p className="text-[11px] text-stone-500">
                  Sterilized pouch opened only at beginning of appointment
                </p>
              </div>

              <div className="p-4 rounded-xl border border-rose-200/60 bg-rose-50/40 space-y-1">
                <span className="text-[11px] text-stone-500 block font-sans">Abrasives & Buffers</span>
                <p className="font-sans font-semibold text-xs text-stone-900">
                  Single-Use Disposable
                </p>
                <p className="text-[11px] text-stone-500">
                  Never reused between clients; client may take home or discard
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-rose-200/60 bg-white/70 text-xs text-stone-600 flex items-start gap-3">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5 stroke-[1.5]" />
              <p className="leading-relaxed font-sans">
                Sanitation records and autoclave test strips are logged weekly. Non-metal implements (nail files, orange wood sticks, lint-free wipes) are never shared between clients.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Domain 4: Loyalty Stamp Program Parameters */}
        <Card className="rounded-2xl border border-rose-200/80 bg-white/80[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <CardHeader className="border-b border-rose-200/60 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50/40 border border-rose-200/70 flex items-center justify-center text-rose-800 shrink-0">
                <Sliders className="h-5 w-5 stroke-[1.5]" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif font-medium text-stone-900">
                  4. Loyalty Stamp Program Parameters
                </CardTitle>
                <CardDescription className="text-xs text-stone-500 mt-0.5">
                  Configure digital stamp earning rates, threshold spend triggers, and complimentary rewards
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Stamps per completed service"
                type="number"
                value={formData.stampsPerService}
                onChange={(e) => handleChange('stampsPerService', parseInt(e.target.value, 10) || 0)}
                min={0}
                max={10}
                helperText="Base stamps awarded for each completed appointment service"
              />
              <Input
                label="Stamps per amount threshold"
                type="number"
                value={formData.stampsPerAmount}
                onChange={(e) => handleChange('stampsPerAmount', parseInt(e.target.value, 10) || 0)}
                min={0}
                max={10}
                helperText="Additional bonus stamps awarded when visit spend reaches the threshold"
              />
            </div>

            <div className="space-y-3 pt-1">
              <Input
                label="Amount threshold (pesos)"
                type="number"
                value={formData.amountThreshold / 100}
                onChange={(e) => handleChange('amountThreshold', (parseFloat(e.target.value) || 0) * 100)}
                min={0}
                max={10000}
                step={100}
                helperText="Spending amount in pesos required to trigger additional bonus stamps"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-stone-500 flex items-center gap-1.5 font-sans">
                  <span>Current threshold:</span>
                  <span className="font-mono font-medium text-stone-900 tabular-nums">
                    ₱{(formData.amountThreshold / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-stone-400 mr-1 font-sans">Presets:</span>
                  {AMOUNT_PRESETS.map((preset) => {
                    const isSelected = formData.amountThreshold === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => handleChange('amountThreshold', preset.value)}
                        className={`text-xs h-10 px-4 rounded-full transition-colors tabular-nums border font-medium ${
                          isSelected
                            ? 'bg-rose-900 text-white border-rose-800 shadow-sm'
                            : 'bg-white/80 text-stone-700 border-rose-200/80 hover:bg-rose-50:bg-rose-950/40'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-rose-200/60">
              <Input
                label="Complimentary service reward"
                type="text"
                value={formData.freeServiceReward}
                onChange={(e) => handleChange('freeServiceReward', e.target.value)}
                placeholder="e.g. Free Nail Set"
                helperText="Name of the salon service awarded when the customer fills their 9-stamp loyalty card"
              />

              <div className="rounded-2xl border border-rose-200/60 bg-rose-50/40 p-4 flex items-start gap-3">
                <Award className="h-5 w-5 text-rose-800 shrink-0 mt-0.5 stroke-[1.5]" />
                <div className="text-xs text-stone-600 leading-relaxed font-sans">
                  <p className="font-semibold text-stone-900 mb-0.5">Physical Stamp Card Aesthetic Policy:</p>
                  The standard studio loyalty card targets <span className="font-mono font-semibold text-rose-900 tabular-nums">9 stamps</span>. Upon reaching 9 stamps, the customer can redeem this complimentary nail set during their appointment check-out.
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-rose-200/60">
              <Input
                label="Card expiration period (months)"
                type="number"
                value={formData.cardExpiryMonths}
                onChange={(e) => handleChange('cardExpiryMonths', parseInt(e.target.value, 10) || 12)}
                min={1}
                max={36}
                helperText="Number of months of inactivity after last visit before loyalty stamps expire"
              />

              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs text-stone-400 mr-1 font-sans">Presets:</span>
                {EXPIRY_PRESETS.map((preset) => {
                  const isSelected = formData.cardExpiryMonths === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => handleChange('cardExpiryMonths', preset.value)}
                      className={`text-xs h-10 px-4 rounded-full transition-colors tabular-nums border font-medium ${
                        isSelected
                          ? 'bg-rose-900 text-white border-rose-800 shadow-sm'
                          : 'bg-white/80 text-stone-700 border-rose-200/80 hover:bg-rose-50:bg-rose-950/40'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Domain 5: Operational Booking Settings */}
        <Card className="rounded-2xl border border-rose-200/80 bg-white/80 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)] overflow-hidden">
          <CardHeader className="border-b border-rose-200/60 pb-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-rose-50/40 border border-rose-200/70 flex items-center justify-center text-rose-800 shrink-0">
                  <Clock className="h-5 w-5 stroke-[1.5]" />
                </div>
                <div>
                  <CardTitle className="text-lg font-serif font-medium text-stone-900">
                    5. Operational Booking Settings
                  </CardTitle>
                  <CardDescription className="text-xs text-stone-500 mt-0.5">
                    Configure default studio operating hours, booking slot intervals, and studio timezone
                  </CardDescription>
                </div>
              </div>
              <Link
                href="/admin/settings/general"
                className="text-xs font-medium text-rose-800 hover:text-rose-950 underline underline-offset-4 shrink-0"
              >
                Open General Settings
              </Link>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Default opening time"
                type="time"
                value={generalData.openTime}
                onChange={(e) => handleGeneralChange('openTime', e.target.value)}
                helperText="Default studio opening hour for booking grids"
              />
              <Input
                label="Default closing time"
                type="time"
                value={generalData.closeTime}
                onChange={(e) => handleGeneralChange('closeTime', e.target.value)}
                helperText="Default studio closing hour for booking grids"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="booking-slot-duration"
                  className="block text-xs font-semibold uppercase tracking-wider text-rose-800 mb-2"
                >
                  Booking slot duration
                </label>
                <select
                  id="booking-slot-duration"
                  value={String(generalData.slotDuration)}
                  onChange={(e) => handleGeneralChange('slotDuration', Number(e.target.value))}
                  className="w-full h-12 rounded-xl border border-rose-200 bg-white px-4 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-300"
                >
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                  <option value="60">60 minutes (1 hour)</option>
                  <option value="90">90 minutes (1.5 hours)</option>
                  <option value="120">120 minutes (2 hours)</option>
                </select>
                <p className="mt-1.5 text-xs text-stone-500">Default time grid interval for customer booking slots</p>
              </div>

              <div>
                <label
                  htmlFor="booking-timezone"
                  className="block text-xs font-semibold uppercase tracking-wider text-rose-800 mb-2"
                >
                  Studio timezone
                </label>
                <select
                  id="booking-timezone"
                  value={generalData.timezone}
                  onChange={(e) => handleGeneralChange('timezone', e.target.value)}
                  className="w-full h-12 rounded-xl border border-rose-200 bg-white px-4 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-300"
                >
                  <option value="Asia/Manila">Asia/Manila (PHT)</option>
                  <option value="UTC">UTC</option>
                </select>
                <p className="mt-1.5 text-xs text-stone-500">Timezone used for appointment scheduling and reminders</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Save Action Bar */}
        <div className="p-5 rounded-2xl border border-rose-200/80 bg-white/90[#1A0E15]/90 backdrop-blur-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <p className="text-xs text-stone-500 font-sans">
            Saved changes apply immediately across all client accounts and studio booking policies.
          </p>
          <div className="flex items-center gap-3 self-end sm:self-auto">
            {isDirty && (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleReset}
                disabled={updateMutation.isPending}
                className="h-14 px-8 rounded-full border-rose-300/80 text-rose-950 font-medium text-xs sm:text-sm"
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={updateMutation.isPending}
              className="h-14 sm:h-16 px-8 sm:px-10 rounded-full bg-rose-900 hover:bg-rose-950 text-white font-medium text-sm sm:text-base border border-rose-800/80 shadow-[0_4px_20px_rgba(76,5,25,0.25)] transition-all gap-2"
            >
              <Save className="h-4 w-4" strokeWidth={1.5} />
              Save settings
            </Button>
          </div>
        </div>
      </form>

        {/* Current Configuration Overview */}
        <Card className="rounded-2xl border border-rose-200/80 bg-white/80[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)] max-w-5xl">
        <CardHeader className="border-b border-rose-200/60 pb-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-rose-50/40 border border-rose-200/70 flex items-center justify-center text-rose-800 shrink-0">
              <DollarSign className="h-5 w-5 stroke-[1.5]" />
            </div>
            <div>
              <CardTitle className="text-lg font-serif font-medium text-stone-900">
                Active Policy Overview
              </CardTitle>
              <CardDescription className="text-xs text-stone-500 mt-0.5">
                Live summary of active parameters currently applied to client loyalty cards
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="p-4 rounded-xl border border-rose-200/60 bg-rose-50/40 space-y-2">
                  <Skeleton variant="text" width="60%" className="h-3" />
                  <Skeleton variant="text" width="40%" className="h-6" />
                  <Skeleton variant="text" width="75%" className="h-3" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-5 rounded-xl border border-rose-200/60 bg-rose-50/40">
                <p className="text-xs text-stone-500 mb-1 font-sans">Stamps per service</p>
                <p className="text-2xl font-serif font-medium tracking-tight text-stone-900 tabular-nums">
                  {formData.stampsPerService}
                </p>
                <p className="text-xs text-rose-800/80 mt-1 font-sans">base earning</p>
              </div>

              <div className="p-5 rounded-xl border border-rose-200/60 bg-rose-50/40">
                <p className="text-xs text-stone-500 mb-1 font-sans">Spend bonus</p>
                <p className="text-2xl font-serif font-medium tracking-tight text-stone-900 tabular-nums">
                  {formData.stampsPerAmount > 0 ? `+${formData.stampsPerAmount}` : '0'}
                </p>
                <p className="text-xs text-rose-800/80 mt-1 font-sans">
                  at ₱{(formData.amountThreshold / 100).toLocaleString('en-PH', { minimumFractionDigits: 0 })} spend
                </p>
              </div>

              <div className="p-5 rounded-xl border border-rose-200/60 bg-rose-50/40">
                <p className="text-xs text-stone-500 mb-1 font-sans">Card expiration</p>
                <p className="text-2xl font-serif font-medium tracking-tight text-stone-900 tabular-nums">
                  {formData.cardExpiryMonths} <span className="text-sm font-sans font-normal text-stone-500">mo</span>
                </p>
                <p className="text-xs text-rose-800/80 mt-1 font-sans">validity window</p>
              </div>

              <div className="p-5 rounded-xl border border-rose-200/60 bg-rose-50/40">
                <p className="text-xs text-stone-500 mb-1 font-sans">Reward service</p>
                <p className="text-base font-serif font-medium text-stone-900 truncate" title={formData.freeServiceReward}>
                  {formData.freeServiceReward || 'None'}
                </p>
                <p className="text-xs text-rose-800/80 mt-1 font-sans">at {formData.rewardThreshold} stamps target</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
        </>
    )}
    {activeTab === 'audit' && <AuditLogTab />}
    </div>
  );
}
