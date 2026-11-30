'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@/hooks/useApi';
import { adminApi, loyaltyApi } from '@/lib/api';
import { LoyaltyTiersDto, LoyaltyTiersRequest, LoyaltyTierDto } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { toast } from 'sonner';
import {
  BadgeCheck,
  Crown,
  Medal,
  Plus,
  Save,
  RotateCcw,
  AlertTriangle,
  Info,
  Trash2,
  GripVertical,
} from 'lucide-react';
import { useAdminErrors } from '@/components/admin/AdminErrorBanner';

// Frontend internal tier representation (maps to backend LoyaltyTierDto)
interface TierFormData {
  name: string; // BRONZE, SILVER, GOLD (backend 'name' field)
  displayName: string; // Bronze, Silver, Gold (for UI display)
  minStamps: number;
  maxStamps: number;
  rewards: string[]; // array of reward descriptions
  color: string; // hex color for UI badge
}

const TIER_DEFAULTS: TierFormData[] = [
  { name: 'BRONZE', displayName: 'Bronze', minStamps: 0, maxStamps: 10, rewards: ['8 stamps: Free add-on (design/nail art)'], color: '#CD7F32' },
  { name: 'SILVER', displayName: 'Silver', minStamps: 4, maxStamps: 15, rewards: ['7 stamps: 15% off any service'], color: '#C0C0C0' },
  { name: 'GOLD', displayName: 'Gold', minStamps: 8, maxStamps: 20, rewards: ['6 stamps: Free service (up to ₱800)'], color: '#FFD700' },
];

const TIER_ICONS: Record<string, typeof Crown> = {
  BRONZE: Medal,
  SILVER: Medal,
  GOLD: Crown,
};

const TIER_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  BRONZE: { bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-800 dark:text-amber-300', border: 'border-amber-300 dark:border-amber-700' },
  SILVER: { bg: 'bg-slate-100 dark:bg-slate-800/30', text: 'text-slate-700 dark:text-slate-300', border: 'border-slate-300 dark:border-slate-600' },
  GOLD: { bg: 'bg-yellow-100 dark:bg-yellow-900/30', text: 'text-yellow-700 dark:text-yellow-300', border: 'border-yellow-300 dark:border-yellow-700' },
};

const INITIAL_REQUEST: LoyaltyTiersRequest = {
  tiers: TIER_DEFAULTS.map(t => ({
    name: t.name,
    minStamps: t.minStamps,
    maxStamps: t.maxStamps,
    rewards: t.rewards,
    color: t.color,
  })),
};

export default function AdminLoyaltyTiersPage() {
  const { addError, clearErrors } = useAdminErrors();

  const [formData, setFormData] = useState<TierFormData[]>(TIER_DEFAULTS);
  const [isEditing, setIsEditing] = useState<Record<string, boolean>>({});

  const { data: tiersData, isLoading, refetch } = useQuery(
    () => loyaltyApi.getTiers(),
    {
      enabled: true,
      onError: (err) => {
        addError(err.message || 'Failed to load loyalty tiers. Please try again.');
      },
      onSuccess: () => {
        clearErrors();
      },
    }
  );

  const updateMutation = useMutation(
    (data: LoyaltyTiersRequest) => loyaltyApi.updateTiers(data),
    {
      onSuccess: () => {
        toast.success('Loyalty tiers updated.');
        refetch();
      },
      onError: (error: Error) => {
        toast.error(error.message || 'Could not save loyalty tiers. Check connection and retry.');
      },
    }
  );

  useEffect(() => {
    if (tiersData?.data?.tiers) {
      const tiers = tiersData.data.tiers;
      setFormData(tiers.map(t => ({
        name: t.name,
        displayName: t.name.charAt(0) + t.name.slice(1).toLowerCase(),
        minStamps: t.minStamps,
        maxStamps: t.maxStamps || t.minStamps + 5,
        rewards: t.rewards || [],
        color: t.color || TIER_DEFAULTS.find(d => d.name === t.name)?.color || '#CD7F32',
      })));
    }
  }, [tiersData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const requestData: LoyaltyTiersRequest = {
      tiers: formData.map(t => ({
        name: t.name,
        minStamps: t.minStamps,
        maxStamps: t.maxStamps,
        rewards: t.rewards,
        color: t.color,
      })),
    };
    updateMutation.mutate(requestData);
  };

  const handleChange = (index: number, field: keyof TierFormData, value: string | number | string[]) => {
    setFormData(prev => prev.map((t, i) => i === index ? { ...t, [field]: value } : t));
  };

  const handleReset = () => {
    if (tiersData?.data?.tiers) {
      const tiers = tiersData.data.tiers;
      setFormData(tiers.map(t => ({
        name: t.name,
        displayName: t.name.charAt(0) + t.name.slice(1).toLowerCase(),
        minStamps: t.minStamps,
        maxStamps: t.maxStamps || t.minStamps + 5,
        rewards: t.rewards || [],
        color: t.color || TIER_DEFAULTS.find(d => d.name === t.name)?.color || '#CD7F32',
      })));
      toast.info('Changes reset to saved values.');
    } else {
      setFormData(TIER_DEFAULTS);
    }
  };

  const activeSaved = tiersData?.data?.tiers || INITIAL_REQUEST.tiers;
  const currentSaved: TierFormData[] = tiersData?.data?.tiers?.map(t => ({
    name: t.name,
    displayName: t.name.charAt(0) + t.name.slice(1).toLowerCase(),
    minStamps: t.minStamps,
    maxStamps: t.maxStamps || t.minStamps + 5,
    rewards: t.rewards || [],
    color: t.color || TIER_DEFAULTS.find(d => d.name === t.name)?.color || '#CD7F32',
  })) || TIER_DEFAULTS;
  const isDirty = JSON.stringify(formData) !== JSON.stringify(currentSaved);

  const validateTiers = () => {
    const tiers = formData;
    const errors: string[] = [];

    if (tiers.length < 3) {
      errors.push('At least 3 tiers are required.');
    }

    const bronze = tiers.find(t => t.name === 'BRONZE');
    const silver = tiers.find(t => t.name === 'SILVER');
    const gold = tiers.find(t => t.name === 'GOLD');

    if (!bronze || !silver || !gold) {
      errors.push('All three tiers (Bronze, Silver, Gold) must be present.');
    }

    if (bronze && silver && bronze.minStamps >= silver.minStamps) {
      errors.push('Silver tier must have higher minimum stamps than Bronze.');
    }

    if (silver && gold && silver.minStamps >= gold.minStamps) {
      errors.push('Gold tier must have higher minimum stamps than Silver.');
    }

    tiers.forEach((t, i) => {
      if (t.maxStamps <= 0) {
        errors.push(`${t.displayName} tier max stamps must be at least 1.`);
      }
      if (t.minStamps < 0) {
        errors.push(`${t.displayName} tier minimum stamps cannot be negative.`);
      }
      if (!t.displayName.trim()) {
        errors.push(`Tier ${i + 1} display name is required.`);
      }
      if (t.rewards.length === 0 || !t.rewards[0].trim()) {
        errors.push(`${t.displayName} tier must have at least one reward description.`);
      }
    });

    return errors;
  };

  const validationErrors = validateTiers();
  const canSave = isDirty && validationErrors.length === 0 && !updateMutation.isPending;

  return (
    <div className="space-y-8 -m-4 sm:-m-6 lg:-m-8 p-6 sm:p-8 lg:p-10 min-h-screen bg-[#FFF0F3] dark:bg-[#160D12] text-foreground selection:bg-rose-200 selection:text-rose-950 transition-colors pb-16">
      {/* Standard Header Block */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-rose-200/80 dark:border-rose-950/60">
        <div>
          <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-stone-900 dark:text-rose-50">
            Loyalty Tiers
          </h1>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 max-w-2xl font-normal leading-relaxed">
            Configure Bronze, Silver, and Gold tier thresholds, rewards, and stamp requirements.
            Changes apply to all customer loyalty cards immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full border border-rose-200/80 dark:border-rose-900/60 bg-white/80 dark:bg-stone-900/80 text-xs font-medium text-rose-900 dark:text-rose-200 shadow-xs">
            Studio Administration
          </span>
          {isDirty && (
            <span className="inline-flex items-center px-4 py-1.5 rounded-full text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60">
              Unsaved changes
            </span>
          )}
          {isDirty && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              disabled={updateMutation.isPending}
              className="h-12 px-6 rounded-full border-rose-300/80 dark:border-rose-800/80 text-xs font-medium gap-2"
            >
              <RotateCcw className="h-4 w-4 stroke-[1.5]" />
              Reset changes
            </Button>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8 max-w-5xl">
        {/* Validation Error Banner */}
        {validationErrors.length > 0 && (
          <Card className="rounded-2xl border border-rose-300/80 dark:border-rose-800/80 bg-rose-50/60 dark:bg-rose-950/40 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5 stroke-[1.5]" />
              <div>
                <p className="text-sm font-medium text-rose-800 dark:text-rose-200">Configuration Errors</p>
                <ul className="mt-2 text-xs text-rose-700 dark:text-rose-300 space-y-1 font-sans">
                  {validationErrors.map((err, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 flex-shrink-0" />
                      {err}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        )}

        {/* Tier Cards */}
        <div className="space-y-6">
          {formData.map((tier, index) => {
            const Icon = TIER_ICONS[tier.name];
            const colors = TIER_COLORS[tier.name];
            const isActive = isEditing[tier.name] || false;
            const isBronze = tier.name === 'BRONZE';

            return (
              <Card
                key={tier.name}
                className={`rounded-2xl border-2 ${colors.border}/80 dark:${colors.border}/60 bg-white/80 dark:bg-[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)] ${isActive ? 'ring-2 ring-rose-200/80 dark:ring-rose-900/60' : ''}`}
              >
                <CardHeader className="border-b border-rose-200/60 dark:border-rose-950/50 pb-5">
                  <div className="flex items-center gap-4">
                    <div className={`h-12 w-12 rounded-full ${colors.bg} border ${colors.border}/70 dark:${colors.border}/60 flex items-center justify-center shrink-0`}>
                      <Icon className="h-6 w-6 stroke-[1.5]" style={{ color: `var(--${tier.name.toLowerCase()}-color)` }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 flex-wrap">
                        <CardTitle className="text-lg font-serif font-medium text-stone-900 dark:text-rose-50">
                          {tier.displayName} Tier
                        </CardTitle>
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${colors.bg} ${colors.text} ${colors.border}`}>
                          {tier.name}
                        </span>
                        {isBronze && (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700">
                            Default entry tier
                          </span>
                        )}
                      </div>
                      <CardDescription className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Minimum {tier.minStamps} stamps to reach this tier • up to {tier.maxStamps} stamps for rewards
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant={isActive ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => setIsEditing(prev => ({ ...prev, [tier.name]: !isActive }))}
                        disabled={updateMutation.isPending}
                        className="h-10 px-4 rounded-full text-xs font-medium gap-1.5"
                      >
                        {isActive ? (
                          <>
                            <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
                            Done
                          </>
                        ) : (
                          <>
                            <GripVertical className="h-3.5 w-3.5" strokeWidth={1.5} />
                            Edit
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Input
                      label="Display Name"
                      type="text"
                      value={tier.displayName}
                      onChange={(e) => handleChange(index, 'displayName', e.target.value)}
                      disabled={!isActive}
                      placeholder="e.g., Bronze"
                    />
                    <Input
                      label="Tier Code"
                      type="text"
                      value={tier.name}
                      disabled={true}
                      helperText="Fixed tier identifier"
                      className="bg-stone-50 dark:bg-stone-900/50"
                    />
                    <Input
                      label="Min Stamps Required"
                      type="number"
                      value={tier.minStamps}
                      onChange={(e) => handleChange(index, 'minStamps', parseInt(e.target.value) || 0)}
                      disabled={!isActive}
                      min={0}
                      max={50}
                    />
                    <Input
                      label="Max Stamps"
                      type="number"
                      value={tier.maxStamps}
                      onChange={(e) => handleChange(index, 'maxStamps', parseInt(e.target.value) || 1)}
                      disabled={!isActive}
                      min={1}
                      max={50}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium text-stone-700 dark:text-stone-300 block">
                      Reward Descriptions (one per line)
                    </label>
                    <textarea
                      value={tier.rewards.join('\n')}
                      onChange={(e) => handleChange(index, 'rewards', e.target.value.split('\n').filter(r => r.trim()))}
                      disabled={!isActive}
                      rows={2}
                      className={`w-full px-3 py-2.5 rounded-xl border ${
                        isActive
                          ? 'border-rose-200/80 dark:border-rose-900/60 bg-white dark:bg-stone-900 focus:border-rose-400 dark:focus:border-rose-600'
                          : 'border-stone-200/80 dark:border-stone-800/60 bg-stone-50/50 dark:bg-stone-900/50'
                      } text-sm text-stone-900 dark:text-rose-50 placeholder:text-stone-400 dark:placeholder:text-stone-500 transition-colors resize-none`}
                      placeholder="e.g., 8 stamps: Free add-on (design/nail art)"
                    />
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 font-sans">
                      Shown to customers on their loyalty card and in the rewards section. One reward per line.
                    </p>
                  </div>

                  {isActive && (
                    <div className="p-4 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 text-xs text-stone-600 dark:text-stone-300 flex items-start gap-3">
                      <Info className="h-4 w-4 text-rose-800 dark:text-rose-300 shrink-0 mt-0.5 stroke-[1.5]" />
                      <p className="leading-relaxed font-sans">
                        Changes to tier thresholds affect new customers immediately.
                        Existing customers are re-evaluated on their next visit or stamp addition.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Tier Logic Summary */}
        <Card className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <CardHeader className="border-b border-rose-200/60 dark:border-rose-950/50 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/60 flex items-center justify-center text-rose-800 dark:text-rose-300 shrink-0">
                <BadgeCheck className="h-5 w-5 stroke-[1.5]" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif font-medium text-stone-900 dark:text-rose-50">
                  Tier Progression Logic
                </CardTitle>
                <CardDescription className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  How customers advance through loyalty tiers
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="p-4 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 space-y-2">
              <p className="text-sm font-medium text-stone-900 dark:text-rose-50">Automatic Tier Assignment</p>
              <ul className="text-xs text-stone-600 dark:text-stone-300 space-y-1 font-sans list-disc list-inside">
                <li>New customers start at <strong>Bronze</strong> (0 stamps minimum).</li>
                <li>Customers auto-promote when their total stamps reach the next tier's <strong>minStamps</strong>.</li>
                <li>Tier is re-evaluated after every stamp addition or booking completion.</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 space-y-2">
              <p className="text-sm font-medium text-stone-900 dark:text-rose-50">Reward Redemption</p>
              <ul className="text-xs text-stone-600 dark:text-stone-300 space-y-1 font-sans list-disc list-inside">
                <li>Each tier has its own <strong>maxStamps</strong> (stamps needed for a reward).</li>
                <li>When a customer reaches the threshold, a voucher is auto-generated.</li>
                <li>Vouchers can be applied at checkout for the described benefit.</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 space-y-2">
              <p className="text-sm font-medium text-stone-900 dark:text-rose-50">Constraints</p>
              <ul className="text-xs text-stone-600 dark:text-stone-300 space-y-1 font-sans list-disc list-inside">
                <li>Bronze <strong>minStamps</strong> must be 0 (entry tier).</li>
                <li>Silver <strong>minStamps</strong> {" > "} Bronze <strong>minStamps</strong>.</li>
                <li>Gold <strong>minStamps</strong> {" > "} Silver <strong>minStamps</strong>.</li>
                <li>All <strong>maxStamps</strong> values must be ≥ 1.</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Save Action Bar */}
        <div className="p-5 rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/90 dark:bg-[#1A0E15]/90 backdrop-blur-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <p className="text-xs text-stone-500 dark:text-stone-400 font-sans">
            Saved changes apply immediately to all customer loyalty cards and staff QR scanner.
          </p>
          <div className="flex items-center gap-3 self-end sm:self-auto">
            {isDirty && (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleReset}
                disabled={updateMutation.isPending}
                className="h-14 px-8 rounded-full border-rose-300/80 dark:border-rose-800/80 text-rose-950 dark:text-rose-100 font-medium text-xs sm:text-sm"
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={updateMutation.isPending}
              disabled={!canSave}
              className="h-14 sm:h-16 px-8 sm:px-10 rounded-full bg-rose-900 hover:bg-rose-950 text-white font-medium text-sm sm:text-base border border-rose-800/80 shadow-[0_4px_20px_rgba(76,5,25,0.25)] transition-all gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="h-4 w-4" strokeWidth={1.5} />
              Save loyalty tiers
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}