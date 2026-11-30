'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@/hooks/useApi';
import { adminApi } from '@/lib/api';
import { GeneralSettingsDto } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { toast } from 'sonner';
import {
  Sliders,
  Sun,
  Moon,
  Monitor,
  Clock,
  Timer,
  Save,
  RotateCcw,
  Building2,
  Globe,
} from 'lucide-react';
import { useAdminErrors } from '@/components/admin/AdminErrorBanner';

const THEME_OPTIONS = [
  { value: 'system' as const, label: 'System', icon: Monitor, description: 'Follow OS preference' },
  { value: 'light' as const, label: 'Light', icon: Sun, description: 'Always light mode' },
  { value: 'dark' as const, label: 'Dark', icon: Moon, description: 'Always dark mode' },
];

const SLOT_DURATIONS = [
  { value: 30, label: '30 minutes' },
  { value: 45, label: '45 minutes' },
  { value: 60, label: '60 minutes' },
];

const INITIAL_DEFAULTS: GeneralSettingsDto = {
  theme: 'system',
  openTime: '09:00',
  closeTime: '18:00',
  slotDuration: 30,
  timezone: 'Asia/Manila',
};

export default function AdminGeneralSettingsPage() {
  const { addError, clearErrors } = useAdminErrors();

  const [formData, setFormData] = useState<GeneralSettingsDto>(INITIAL_DEFAULTS);

  const { data: settingsData, isLoading, refetch } = useQuery(
    () => adminApi.getGeneralSettings(),
    {
      enabled: true,
      onError: (err) => {
        addError(err.message || 'Failed to load general settings. Please try again.');
      },
      onSuccess: () => {
        clearErrors();
      },
    }
  );

  const updateMutation = useMutation(
    (data: GeneralSettingsDto) => adminApi.updateGeneralSettings(data),
    {
      onSuccess: () => {
        toast.success('General settings updated.');
        refetch();
      },
      onError: (error: Error) => {
        toast.error(error.message || 'Could not save general settings. Check connection and retry.');
      },
    }
  );

  useEffect(() => {
    if (settingsData?.data) {
      setFormData(settingsData.data);
    }
  }, [settingsData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  const handleChange = (field: keyof GeneralSettingsDto, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleReset = () => {
    if (settingsData?.data) {
      setFormData(settingsData.data);
      toast.info('Changes reset to saved values.');
    } else {
      setFormData(INITIAL_DEFAULTS);
    }
  };

  const activeSaved = settingsData?.data || INITIAL_DEFAULTS;
  const isDirty = JSON.stringify(formData) !== JSON.stringify(activeSaved);

  return (
    <div className="space-y-8 -m-4 sm:-m-6 lg:-m-8 p-6 sm:p-8 lg:p-10 min-h-screen bg-[#FFF0F3] dark:bg-[#160D12] text-foreground selection:bg-rose-200 selection:text-rose-950 transition-colors pb-16">
      {/* Standard Header Block */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-rose-200/80 dark:border-rose-950/60">
        <div>
          <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-stone-900 dark:text-rose-50">
            General Settings
          </h1>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 max-w-2xl font-normal leading-relaxed">
            Configure studio theme, operating hours, booking slot duration, and timezone.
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
        {/* Theme Settings */}
        <Card className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <CardHeader className="border-b border-rose-200/60 dark:border-rose-950/50 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/60 flex items-center justify-center text-rose-800 dark:text-rose-300 shrink-0">
                <Sliders className="h-5 w-5 stroke-[1.5]" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif font-medium text-stone-900 dark:text-rose-50">
                  1. Theme & Appearance
                </CardTitle>
                <CardDescription className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Control the default color scheme for the client-facing studio website
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="p-4 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400 block font-sans">Current Theme</span>
              <div className="flex flex-wrap gap-2">
                {THEME_OPTIONS.map((option) => {
                  const isSelected = formData.theme === option.value;
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleChange('theme', option.value)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-medium transition-all duration-150 border ${
                        isSelected
                          ? 'bg-rose-900 text-white border-rose-800 shadow-sm'
                          : 'bg-white/80 dark:bg-stone-900/80 text-stone-700 dark:text-rose-200 border-rose-200/80 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-2">
                {THEME_OPTIONS.find(o => o.value === formData.theme)?.description}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Operating Hours */}
        <Card className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <CardHeader className="border-b border-rose-200/60 dark:border-rose-950/50 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/60 flex items-center justify-center text-rose-800 dark:text-rose-300 shrink-0">
                <Clock className="h-5 w-5 stroke-[1.5]" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif font-medium text-stone-900 dark:text-rose-50">
                  2. Studio Operating Hours
                </CardTitle>
                <CardDescription className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Set the daily opening and closing times for appointment availability
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Opening Time"
                type="time"
                value={formData.openTime}
                onChange={(e) => handleChange('openTime', e.target.value)}
                helperText="Studio opens for first appointment slot"
              />
              <Input
                label="Closing Time"
                type="time"
                value={formData.closeTime}
                onChange={(e) => handleChange('closeTime', e.target.value)}
                helperText="Last appointment must end by this time"
              />
            </div>

            <div className="p-4 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-white/70 dark:bg-stone-900/50 text-xs text-stone-600 dark:text-stone-300 flex items-start gap-3">
              <Building2 className="h-4 w-4 text-rose-800 dark:text-rose-300 shrink-0 mt-0.5 stroke-[1.5]" />
              <p className="leading-relaxed font-sans">
                Appointment slots are generated within these hours. Changes take effect immediately for new bookings.
                Existing confirmed appointments outside new hours remain valid.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Booking Slot Duration */}
        <Card className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <CardHeader className="border-b border-rose-200/60 dark:border-rose-950/50 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/60 flex items-center justify-center text-rose-800 dark:text-rose-300 shrink-0">
                <Timer className="h-5 w-5 stroke-[1.5]" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif font-medium text-stone-900 dark:text-rose-50">
                  3. Booking Slot Duration
                </CardTitle>
                <CardDescription className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Set the default duration increment for appointment time slots
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="p-4 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400 block font-sans">Slot Duration</span>
              <div className="flex flex-wrap gap-2">
                {SLOT_DURATIONS.map((option) => {
                  const isSelected = formData.slotDuration === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleChange('slotDuration', option.value)}
                      className={`inline-flex items-center px-4 py-2.5 rounded-full text-xs font-medium transition-all duration-150 border ${
                        isSelected
                          ? 'bg-rose-900 text-white border-rose-800 shadow-sm'
                          : 'bg-white/80 dark:bg-stone-900/80 text-stone-700 dark:text-rose-200 border-rose-200/80 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-white/70 dark:bg-stone-900/50 text-xs text-stone-600 dark:text-stone-300 flex items-start gap-3">
              <Timer className="h-4 w-4 text-rose-800 dark:text-rose-300 shrink-0 mt-0.5 stroke-[1.5]" />
              <p className="leading-relaxed font-sans">
                Each appointment slot will be this duration. A 15-minute buffer is automatically added between slots for room sanitation.
                Changing this setting regenerates availability slots for future dates.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Timezone */}
        <Card className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <CardHeader className="border-b border-rose-200/60 dark:border-rose-950/50 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/60 flex items-center justify-center text-rose-800 dark:text-rose-300 shrink-0">
                <Globe className="h-5 w-5 stroke-[1.5]" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif font-medium text-stone-900 dark:text-rose-50">
                  4. Timezone
                </CardTitle>
                <CardDescription className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Timezone used for all appointment scheduling and display
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="p-4 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400 block font-sans">Current Timezone</span>
              <div className="flex items-center gap-3">
                <Input
                  label="Timezone"
                  type="text"
                  value={formData.timezone}
                  onChange={(e) => handleChange('timezone', e.target.value)}
                  placeholder="Asia/Manila"
                  className="flex-1 max-w-md"
                />
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  IANA timezone format (e.g., Asia/Manila, America/New_York)
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Save Action Bar */}
        <div className="p-5 rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/90 dark:bg-[#1A0E15]/90 backdrop-blur-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_4px_24px_rgba(26,14,21,0.04)]">
          <p className="text-xs text-stone-500 dark:text-stone-400 font-sans">
            Saved changes apply immediately across the studio website and booking system.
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
              className="h-14 sm:h-16 px-8 sm:px-10 rounded-full bg-rose-900 hover:bg-rose-950 text-white font-medium text-sm sm:text-base border border-rose-800/80 shadow-[0_4px_20px_rgba(76,5,25,0.25)] transition-all gap-2"
            >
              <Save className="h-4 w-4" strokeWidth={1.5} />
              Save settings
            </Button>
          </div>
        </div>

        {/* Current Configuration Overview */}
        <Card className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-[#1A0E15]/90 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)] max-w-5xl">
          <CardHeader className="border-b border-rose-200/60 dark:border-rose-950/50 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/60 flex items-center justify-center text-rose-800 dark:text-rose-300 shrink-0">
                <Sliders className="h-5 w-5 stroke-[1.5]" />
              </div>
              <div>
                <CardTitle className="text-lg font-serif font-medium text-stone-900 dark:text-rose-50">
                  Active Configuration Overview
                </CardTitle>
                <CardDescription className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Live summary of active general settings
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            {isLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="p-4 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 space-y-2">
                    <Skeleton variant="text" width="60%" className="h-3" />
                    <Skeleton variant="text" width="40%" className="h-6" />
                    <Skeleton variant="text" width="75%" className="h-3" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-5 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20">
                  <p className="text-xs text-stone-500 dark:text-stone-400 mb-1 font-sans">Theme</p>
                  <p className="text-2xl font-serif font-medium tracking-tight text-stone-900 dark:text-rose-50 tabular-nums capitalize">
                    {formData.theme}
                  </p>
                  <p className="text-xs text-rose-800/80 dark:text-rose-300/80 mt-1 font-sans">color scheme</p>
                </div>

                <div className="p-5 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20">
                  <p className="text-xs text-stone-500 dark:text-stone-400 mb-1 font-sans">Hours</p>
                  <p className="text-xl font-serif font-medium tracking-tight text-stone-900 dark:text-rose-50 tabular-nums">
                    {formData.openTime}–{formData.closeTime}
                  </p>
                  <p className="text-xs text-rose-800/80 dark:text-rose-300/80 mt-1 font-sans">operating window</p>
                </div>

                <div className="p-5 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20">
                  <p className="text-xs text-stone-500 dark:text-stone-400 mb-1 font-sans">Slot duration</p>
                  <p className="text-2xl font-serif font-medium tracking-tight text-stone-900 dark:text-rose-50 tabular-nums">
                    {formData.slotDuration} min
                  </p>
                  <p className="text-xs text-rose-800/80 dark:text-rose-300/80 mt-1 font-sans">per appointment</p>
                </div>

                <div className="p-5 rounded-xl border border-rose-200/60 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20">
                  <p className="text-xs text-stone-500 dark:text-stone-400 mb-1 font-sans">Timezone</p>
                  <p className="text-base font-serif font-medium text-stone-900 dark:text-rose-50 truncate" title={formData.timezone}>
                    {formData.timezone}
                  </p>
                  <p className="text-xs text-rose-800/80 dark:text-rose-300/80 mt-1 font-sans">IANA format</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </form>
    </div>
  );
}