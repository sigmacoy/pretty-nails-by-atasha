'use client';

import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef, ReactNode } from 'react';
import type { UserDto } from '@/types';
import { authApi, clearAuthToken } from '@/lib/api';

interface AuthContextType {
  user: UserDto | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (user: UserDto) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * PURPOSE: Provides authentication state, user profile, and login/logout actions to the React tree.
 * PARAMS: { children } ({ children: ReactNode }) - Child components wrapped by the provider.
 * RETURNS: JSX.Element - AuthContext.Provider wrapping children.
 * SIDE EFFECTS: Reads `prettynails_token` from localStorage, syncs it to document.cookie, calls authApi.me(), and redirects to '/' on logout.
 * CALLED BY / CALLS: Calls authApi.me, authApi.logout, clearAuthToken; used in root/app layouts.
 * GOTCHAS: Sets isLoading to false only after initial token check or authApi.me() completes.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<UserDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const mountedRef = useRef(true);

  const refreshUser = useCallback(async () => {
    try {
      const response = await authApi.me();
      if (mountedRef.current) {
        setUserState(response.data);
      }
    } catch (error: unknown) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (mountedRef.current) {
        setUserState(null);
        if (status === 401 || status === 403) {
          const hadToken = typeof window !== 'undefined' && !!localStorage.getItem('prettynails_token');
          clearAuthToken();
          if (hadToken) {
            authApi.logout().catch(() => {});
          }
        }
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('prettynails_token');
      if (token) {
        // Sync token to cookie for middleware access
        document.cookie = `prettynails_token=${token}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
      }
      // Always probe /auth/me so HttpOnly cookie sessions (e.g. OAuth2) also hydrate
      refreshUser();
    }
    return () => {
      mountedRef.current = false;
    };
  }, [refreshUser]);

  const login = useCallback((userData: UserDto) => {
    setUserState(userData);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore errors, still clear local state
    }
    setUserState(null);
    clearAuthToken();
    // Redirect to landing page after logout
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  }, []);

  const value = useMemo<AuthContextType>(() => ({
    user,
    isLoading,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'ADMIN',
    login,
    logout,
    refreshUser,
  }), [user, isLoading, login, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * PURPOSE: Hook to access the current authentication context (user, isAuthenticated, isAdmin, login, logout, refreshUser).
 * PARAMS: None.
 * RETURNS: AuthContextType - Authentication state and action methods.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by pages and components requiring auth state.
 * GOTCHAS: Throws an Error if called outside of an AuthProvider.
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// AdminError Context (shared across admin pages)
export interface AdminError {
  id: string;
  message: string;
  timestamp: number;
}

interface AdminErrorContextType {
  errors: AdminError[];
  addError: (message: string) => void;
  dismissError: (id: string) => void;
  dismissAllErrors: () => void;
  clearErrors: () => void;
}

const AdminErrorContext = createContext<AdminErrorContextType | undefined>(undefined);

const AUTO_DISMISS_DELAY = 10000; // 10 seconds

/**
 * PURPOSE: Provides shared error banner state and actions across admin pages.
 * PARAMS: { children } ({ children: ReactNode }) - Admin child components.
 * RETURNS: JSX.Element - AdminErrorContext.Provider wrapping children.
 * SIDE EFFECTS: Manages local error list state.
 * CALLED BY / CALLS: Used in admin layout.
 * GOTCHAS: AUTO_DISMISS_DELAY is defined but not wired to a timer inside this provider.
 */
export function AdminErrorProvider({ children }: { children: ReactNode }) {
  const [errors, setErrors] = useState<AdminError[]>([]);

  const addError = useCallback((message: string) => {
    const newError: AdminError = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      message,
      timestamp: Date.now(),
    };
    setErrors((prev) => [...prev, newError]);
  }, []);

  const dismissError = useCallback((id: string) => {
    setErrors((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const dismissAllErrors = useCallback(() => {
    setErrors([]);
  }, []);

  const clearErrors = useCallback(() => {
    setErrors([]);
  }, []);

  const value: AdminErrorContextType = {
    errors,
    addError,
    dismissError,
    dismissAllErrors,
    clearErrors,
  };

  return <AdminErrorContext.Provider value={value}>{children}</AdminErrorContext.Provider>;
}

/**
 * PURPOSE: Hook to access and manage admin-level error messages from AdminErrorContext.
 * PARAMS: None.
 * RETURNS: AdminErrorContextType - Error list and addError/dismissError/dismissAllErrors/clearErrors helpers.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by admin pages and AdminErrorBanner.
 * GOTCHAS: Throws an Error if called outside of an AdminErrorProvider.
 */
export function useAdminErrors() {
  const context = useContext(AdminErrorContext);
  if (context === undefined) {
    throw new Error('useAdminErrors must be used within an AdminErrorProvider');
  }
  return context;
}

// Re-export AdminErrorBanner for admin layout
export { AdminErrorBanner } from '@/components/admin/AdminErrorBanner';