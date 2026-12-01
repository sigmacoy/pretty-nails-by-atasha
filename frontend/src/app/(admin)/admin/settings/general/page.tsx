'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@/hooks/useApi';
import { adminApi } from '@/lib/api';
import { GeneralSettingsDto } from '@/types';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, SelectOption } from '@/components/ui/Select';
import { toast } from 'sonner';
import { Save, Loader2 } from 'lucide-react';
import { useAdminErrors } from '@/components/admin/AdminErrorBanner';

const THEME_OPTIONS: SelectOption[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

const TIMEZONE_OPTIONS: SelectOption[] = [
  { value: 'Asia/Manila', label: 'Asia/Manila (PHT)' },
  { value: 'UTC', label: 'UTC' },
];

export default function AdminGeneralSettingsPage() {
  const { addError, clearErrors } = useAdminErrors();
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const { data, isLoading, refetch } = useQuery(
    () => adminApi.getGeneralSettings(),
    {
      enabled: true,
      deps: [],
      onError: (err) => {
        addError(err.message || 'Failed to load settings. Please try again.');
      },
      onSuccess: () => {
        clearErrors();
      },
    }
  );

  const [formData, setFormData] = useState<GeneralSettingsDto>({
    theme: 'system',
    openTime: '09:00',
    closeTime: '18:00',
    slotDuration: 30,
    timezone: 'Asia/Manila',
  });

  // Load settings from API response
  useEffect(() => {
    if (data?.data) {
      const settings = data.data;
      setFormData({
        theme: settings.theme || 'system',
        openTime: settings.openTime || '09:00',
        closeTime: settings.closeTime || '18:00',
        slotDuration: settings.slotDuration || 30,
        timezone: settings.timezone || 'Asia/Manila',
      });
    }
  }, [data?.data]);

  const updateMutation = useMutation(
    (settings: GeneralSettingsDto) => adminApi.updateGeneralSettings(settings),
    {
      onSuccess: () => {
        toast.success('Salon settings saved successfully.');
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      },
      onError: (error: Error) => {
        toast.error(error.message || 'Could not save salon settings.');
      },
      onSettled: () => setIsSaving(false),
    }
  );

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    await updateMutation.mutateAsync(formData);
  };

  if (isLoading && !data) {
    return (
      <div className="space-y-8 bg-[#FFF0F3] dark:bg-[#160D12] text-foreground min-h-screen p-6 sm:p-8 lg:p-10 transition-colors selection:bg-rose-200 selection:text-rose-950">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-rose-200/80 dark:border-rose-950/60">
          <div>
            <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-stone-900 dark:text-rose-50">
              General Settings
            </h1>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 max-w-2xl font-normal leading-relaxed">
              Configure salon hours, booking intervals, theme, and timezone.
            </p>
          </div>
        </div>
        <div className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-black/80 backdrop-blur-sm p-6 sm:p-8 shadow-sm space-y-6 animate-pulse">
          <div className="h-12 w-1/3 bg-stone-200/50 dark:bg-stone-800/50 rounded-xl" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="h-12 w-full bg-stone-200/50 dark:bg-stone-800/50 rounded-xl" />
            <div className="h-12 w-full bg-stone-200/50 dark:bg-stone-800/50 rounded-xl" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="h-12 w-full bg-stone-200/50 dark:bg-stone-800/50 rounded-xl" />
            <div className="h-12 w-full bg-stone-200/50 dark:bg-stone-800/50 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 bg-[#FFF0F3] dark:bg-[#160D12] text-foreground min-h-screen p-6 sm:p-8 lg:p-10 transition-colors selection:bg-rose-200 selection:text-rose-950">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-rose-200/80 dark:border-rose-950/60">
        <div>
          <h1 className="text-3xl sm:text-4xl font-serif tracking-tight text-stone-900 dark:text-rose-50">
            General Settings
          </h1>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 max-w-2xl font-normal leading-relaxed">
            Configure salon hours, booking intervals, theme, and timezone.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="submit"
            form="settings-form"
            isLoading={isSaving}
            className="h-14 sm:h-16 px-8 sm:px-10 rounded-full bg-rose-900 hover:bg-rose-950 text-white font-medium text-sm sm:text-base border border-rose-800/80 shadow-[0_4px_20px_rgba(76,5,25,0.25)] flex items-center gap-2.5 shrink-0"
            disabled={isSaving}
          >
            <Save className="h-4 w-4" strokeWidth={1.5} />
            <span>Save changes</span>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          </Button>
        </div>
      </div>

      {/* Settings Form */}
      <form id="settings-form" onSubmit={handleSubmit} className="space-y-6">
        {/* Appearance Section */}
        <Card className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-black/80 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)] overflow-hidden">
          <CardContent className="p-6 sm:p-8 space-y-6">
            <h2 className="text-lg sm:text-xl font-serif font-medium text-stone-900 dark:text-rose-50">
              Appearance
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 font-sans">
              Choose how the site appears to customers.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label htmlFor="theme" className="block text-xs font-semibold uppercase tracking-wider text-rose-800 dark:text-rose-300 mb-2">
                  Theme
                </label>
                <Select
                  id="theme"
                  name="theme"
                  value={formData.theme}
                  onChange={handleChange}
                  options={THEME_OPTIONS}
                  placeholder="Select theme"
                  className="rounded-xl border-rose-200/80 dark:border-rose-900/60 bg-white/90 dark:bg-stone-900/90"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Salon Hours Section */}
        <Card className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-black/80 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)] overflow-hidden">
          <CardContent className="p-6 sm:p-8 space-y-6">
            <h2 className="text-lg sm:text-xl font-serif font-medium text-stone-900 dark:text-rose-50">
              Salon Hours
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 font-sans">
              Set the daily opening and closing times. Customers can only book within these hours.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <Input
                  label="Opening time"
                  name="openTime"
                  type="time"
                  value={formData.openTime}
                  onChange={handleChange}
                  required
                  className="rounded-xl border-rose-200/80 dark:border-rose-900/60 bg-white/90 dark:bg-stone-900/90"
                />
              </div>
              <div>
                <Input
                  label="Closing time"
                  name="closeTime"
                  type="time"
                  value={formData.closeTime}
                  onChange={handleChange}
                  required
                  className="rounded-xl border-rose-200/80 dark:border-rose-900/60 bg-white/90 dark:bg-stone-900/90"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Booking Configuration Section */}
        <Card className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-black/80 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)] overflow-hidden">
          <CardContent className="p-6 sm:p-8 space-y-6">
            <h2 className="text-lg sm:text-xl font-serif font-medium text-stone-900 dark:text-rose-50">
              Booking Configuration
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 font-sans">
              Configure the default slot duration for the booking grid.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label htmlFor="slotDuration" className="block text-xs font-semibold uppercase tracking-wider text-rose-800 dark:text-rose-300 mb-2">
                  Slot duration (minutes)
                </label>
                <Select
                  id="slotDuration"
                  name="slotDuration"
                  value={String(formData.slotDuration)}
                  onChange={handleChange}
                  options={[
                    { value: '15', label: '15 minutes' },
                    { value: '30', label: '30 minutes' },
                    { value: '45', label: '45 minutes' },
                    { value: '60', label: '60 minutes' },
                  ]}
                  placeholder="Select slot duration"
                  className="rounded-xl border-rose-200/80 dark:border-rose-900/60 bg-white/90 dark:bg-stone-900/90"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Timezone Section */}
        <Card className="rounded-2xl border border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-black/80 backdrop-blur-sm shadow-[0_4px_24px_rgba(26,14,21,0.04)] overflow-hidden">
          <CardContent className="p-6 sm:p-8 space-y-6">
            <h2 className="text-lg sm:text-xl font-serif font-medium text-stone-900 dark:text-rose-50">
              Timezone
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 font-sans">
              All appointment times are displayed and stored in this timezone.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <Select
                  id="timezone"
                  name="timezone"
                  value={formData.timezone}
                  onChange={handleChange}
                  options={TIMEZONE_OPTIONS}
                  placeholder="Select timezone"
                  className="rounded-xl border-rose-200/80 dark:border-rose-900/60 bg-white/90 dark:bg-stone-900/90"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Save Status */}
        {saveSuccess && (
          <div className="fixed bottom-6 right-6 z-50 animate-slide-up">
            <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-xl p-4 flex items-center gap-3 shadow-lg">
              <span className="text-green-700 dark:text-green-300 font-medium">Settings saved successfully</span>
            </div>
          </div>
        )}
      </form>

          </div>
  );
}