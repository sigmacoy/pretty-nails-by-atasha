'use client';

import { useState, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { User } from 'lucide-react';
import { Button } from '@/components/ui';
import { Input } from '@/components/ui/Input';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { authApi } from '@/lib/api';
import { profileSchema, type ProfileInput } from '@/lib/validations';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';

/**
 * PURPOSE: Renders the authenticated user's profile edit form (name, phone, nickname).
 * PARAMS: None.
 * RETURNS: JSX.Element - Profile edit form.
 * SIDE EFFECTS: Calls authApi.updateProfile(), refreshes AuthContext via refreshUser(), and shows toast notifications.
 * CALLED BY / CALLS: Calls authApi.updateProfile, useAuth, and profileSchema; used by profile page.
 * GOTCHAS: None.
 */
export function ProfileForm() {
  const { user, refreshUser } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    control,
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      phone: user?.phone || '',
      nickname: user?.nickname || '',
    },
  });

  useEffect(() => {
    if (user) {
      reset({
        name: user.name || '',
        phone: user.phone || '',
        nickname: user.nickname || '',
      });
    }
  }, [user, reset]);

  const onSubmit = async (data: ProfileInput) => {
    setIsSubmitting(true);
    try {
      await authApi.updateProfile({
        name: data.name,
        phone: data.phone,
        nickname: data.nickname,
      });
      toast.success('Client profile preferences updated in studio records.');
      await refreshUser();
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      const message = axiosError.response?.data?.message || 'Unable to update profile details. Please try again.';
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-4 w-4 text-stone-500 shrink-0" strokeWidth={1.5} />
          <span>Profile details</span>
        </CardTitle>
        <CardDescription>Update your personal information and contact details</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Full name"
            placeholder="Maria Santos"
            {...register('name')}
            error={errors.name?.message}
            disabled={isSubmitting}
          />
          <Controller
            name="phone"
            control={control}
            render={({ field }) => (
              <PhoneInput
                label="Phone number (optional)"
                placeholder="0917 123 4567"
                value={field.value || ''}
                onChange={(value) => field.onChange(value)}
                error={errors.phone?.message}
                disabled={isSubmitting}
                helperText="Philippine mobile number (09XXXXXXXXX)"
              />
            )}
          />
          <Input
            label="Nickname (optional)"
            {...register('nickname')}
            error={errors.nickname?.message}
            disabled={isSubmitting}
          />

          <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>
            Save changes
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
