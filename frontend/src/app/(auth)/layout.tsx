import { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FFF0F3] text-stone-900 px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        {children}
      </div>
    </div>
  );
}
