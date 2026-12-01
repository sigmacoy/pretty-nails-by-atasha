'use client';

import { Suspense } from 'react';
import { RegisterForm } from '@/components/auth/RegisterForm';

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div
          className="w-full max-w-[460px] mx-auto min-h-[520px] rounded-3xl border border-rose-200/80/60 bg-white/95/95 p-8 animate-pulse"
          aria-hidden="true"
        />
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
