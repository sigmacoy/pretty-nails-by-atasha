import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { ApiError, AuthResponse } from '@/types';

// Token storage key
const TOKEN_KEY = 'prettynails_token';

// Create axios instance
const api: AxiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE || '/api/backend',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// Request interceptor - add Authorization header from localStorage
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Response interceptor - handle errors and token storage
api.interceptors.response.use(
  (response) => {
    // Store token from login/register response
    if (response.data?.token && typeof window !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, response.data.token);
      // Also set cookie for middleware access (HttpOnly not possible from JS, but readable by middleware)
      document.cookie = `prettynails_token=${response.data.token}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
    }
    return response;
  },
  (error: AxiosError<ApiError>) => {
    // Handle 401 - token expired or invalid
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(TOKEN_KEY);
        // Redirect to login with return URL
        const currentPath = window.location.pathname;
        if (currentPath !== '/login' && currentPath !== '/register') {
          window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
        }
      }
    }
    return Promise.reject(error);
  }
);

// Helper to clear token
export const clearAuthToken = () => {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(TOKEN_KEY);
    document.cookie = 'prettynails_token=; path=/; max-age=0; SameSite=Lax';
  }
};

// Auth API
export const authApi = {
  register: (data: { name: string; email: string; phone?: string; password: string }) =>
    api.post<AuthResponse>('/auth/register', data),

  login: (data: { email: string; password: string; rememberMe?: boolean }) =>
    api.post<AuthResponse>('/auth/login', data),

  logout: () => {
    clearAuthToken();
    return api.post<{ message: string }>('/auth/logout');
  },

  me: () => api.get<AuthResponse['user']>('/auth/me'),

  updateProfile: (data: { name: string; phone?: string; nickname?: string }) =>
    api.put<AuthResponse['user']>('/auth/profile', data),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.post<{ message: string }>('/auth/change-password', data),

  forgotPassword: (email: string) =>
    api.post<{ message: string }>('/auth/forgot-password', { email }),

  resetPassword: (data: { token: string; password: string; confirmPassword: string }) =>
    api.post<{ message: string }>('/auth/reset-password', data),

  verifyEmail: (token: string) =>
    api.post<{ message: string }>('/auth/verify-email', { token }),

  resendVerification: (email: string) =>
    api.post<{ message: string }>('/auth/resend-verification', { email }),
};

// Services API
export const servicesApi = {
  getActive: () => api.get<import('@/types').ServiceDto[]>('/services'),

  // Admin
  getAll: () => api.get<import('@/types').ServiceDto[]>('/admin/services'),
  create: (data: import('@/types').ServiceRequest) =>
    api.post<import('@/types').ServiceDto>('/admin/services', data),
  update: (id: string, data: import('@/types').ServiceRequest) =>
    api.put<import('@/types').ServiceDto>(`/admin/services/${id}`, data),
  delete: (id: string) => api.delete(`/admin/services/${id}`),
};

// Bookings API
export const bookingsApi = {
  create: (data: import('@/types').BookingRequest) =>
    api.post<import('@/types').BookingDto>('/bookings', data),

  getUserBookings: () => api.get<import('@/types').BookingDto[]>('/bookings'),

  cancelBooking: (id: string) => api.put<import('@/types').BookingDto>(`/bookings/${id}/cancel`),

  rescheduleBooking: (id: string, data: { appointmentDate: string; startTime: string; endTime?: string }) =>
    api.put<import('@/types').BookingDto>(`/bookings/${id}/reschedule`, data),

  // Admin
  getAdminBookings: (params?: {
    date?: string;
    start?: string;
    end?: string;
    status?: string;
    search?: string;
    sort?: string;
    page?: number;
    limit?: number;
  }) => api.get<import('@/types').AdminBookingPage>('/admin/bookings', { params }),

  updateStatus: (id: string, status: import('@/types').BookingStatus) =>
    api.put<import('@/types').BookingDto>(`/admin/bookings/${id}/status`, { status }),
};

// Gallery API
export const galleryApi = {
  getPublic: (params?: { search?: string; category?: string; style?: string; color?: string; shape?: string }) =>
    api.get<import('@/types').GalleryDto[]>('/gallery', { params }),

  // Favorites
  toggleFavorite: (id: string) =>
    api.post<import('@/types').FavoriteResponse>(`/gallery/${id}/favorite`),
  getFavorites: () =>
    api.get<string[]>('/gallery/favorites'),

  // Admin
  getAdmin: (params?: { search?: string; category?: string; style?: string; color?: string; shape?: string; page?: number; size?: number }) =>
    api.get<import('@/types').GalleryDto[] | import('@/types').AdminGalleryPage>('/admin/gallery', { params }),
  create: (data: import('@/types').GalleryRequest) =>
    api.post<import('@/types').GalleryDto>('/admin/gallery', data),
  update: (id: string, data: import('@/types').GalleryRequest) =>
    api.put<import('@/types').GalleryDto>(`/admin/gallery/${id}`, data),
  delete: (id: string) => api.delete(`/admin/gallery/${id}`),
};

// Loyalty API
export const loyaltyApi = {
  getCard: () => api.get<import('@/types').LoyaltyCardDto>('/loyalty/card'),
  getMyCard: () => api.get<import('@/types').LoyaltyCardDto>('/loyalty/card'),

  addStamp: (qrCode: string) =>
    api.post<import('@/types').StampResponse>('/loyalty/stamp', { qrCode }),

  // Staff (for QR scanner)
  addStampAsStaff: (qrCode: string) =>
    api.post<import('@/types').StampResponse>('/staff/loyalty/stamp', { qrCode }),

  // Public settings endpoint (for customer loyalty page)
  getSettings: () => api.get<import('@/types').LoyaltySettingsDto>('/loyalty/settings'),

  // Admin
  getAllCards: (params?: { search?: string; page?: number; size?: number }) =>
    api.get<import('@/types').AdminLoyaltyCardDto[] | import('@/types').AdminLoyaltyPage>('/admin/loyalty', { params }),
  loyaltyAction: (data: import('@/types').LoyaltyActionRequest) =>
    api.post<import('@/types').AdminLoyaltyCardDto>('/admin/loyalty', data),
};

// Availability API
export const availabilityApi = {
  getAvailable: () => api.get<import('@/types').AvailabilityDto[]>('/availability'),
  getSlots: (date: string) => api.get<import('@/types').AvailabilitySlotDto[]>('/availability/slots', { params: { date } }),

  // Admin
  getAdmin: (params?: { start?: string; end?: string }) =>
    api.get<import('@/types').AvailabilityDto[]>('/admin/availability', { params }),
  upsert: (data: import('@/types').AvailabilityRequest) =>
    api.post<import('@/types').AvailabilityDto>('/admin/availability', data),
  delete: (id: string) => api.delete(`/admin/availability/${id}`),
};

// Admin API
export const adminApi = {
  getStats: () => api.get<import('@/types').AdminStatsDto>('/admin/stats'),
  getReports: (period?: string) =>
    api.get<import('@/types').AdminReportsDto>('/admin/reports', { params: { period } }),
  getRevenue: (period?: string) =>
    api.get<import('@/types').RevenueDataPoint[]>('/admin/reports/revenue', { params: { period } }),
  getSettings: () => api.get<import('@/types').LoyaltySettingsDto>('/admin/settings'),
  updateSettings: (data: import('@/types').LoyaltySettingsDto) =>
    api.post<import('@/types').LoyaltySettingsDto>('/admin/settings', data),
  getCustomers: (search?: string) =>
    api.get<import('@/types').CustomerListDto[]>('/admin/customers', { params: { search } }),
  blockCustomer: (userId: string) =>
    api.patch<{ message: string }>(`/admin/customers/${userId}/block`),
  unblockCustomer: (userId: string) =>
    api.patch<{ message: string }>(`/admin/customers/${userId}/unblock`),
  addCustomerNote: (userId: string, data: import('@/types').CustomerNoteRequest) =>
    api.post<import('@/types').CustomerNoteDto>(`/admin/customers/${userId}/notes`, data),
};

// Payments API
export const paymentsApi = {
  getByBookingId: (bookingId: string) =>
    api.get<import('@/types').PaymentDto>(`/payments/${bookingId}`),

  create: (data: import('@/types').PaymentRequest) =>
    api.post<import('@/types').PaymentResponse>('/payments', data),

  verifyPayment: (id: string) =>
    api.put<import('@/types').PaymentDto>(`/admin/payments/${id}/verify`),

  getAll: () => api.get<import('@/types').PaymentDto[]>('/admin/payments'),
};

export default api;