'use client';

import { useState, useEffect, useCallback, useMemo, useRef, DragEvent, ChangeEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShoppingBag,
  Calendar,
  Clock,
  User,
  CreditCard,
  Banknote,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Upload,
  FileText,
  CheckCircle2,
  X,
  Tag,
  AlertCircle,
  ShieldCheck,
  Gift,
} from 'lucide-react';
import { useForm, UseFormReturn, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@/hooks/useApi';
import { servicesApi, bookingsApi, availabilityApi, paymentsApi, loyaltyApi } from '@/lib/api';
import { ServiceDto, BookingRequest } from '@/types';
import { Button } from '@/components/ui';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { Modal } from '@/components/ui/Modal';
import { PaymentQRCode } from '@/components/booking/PaymentQRCode';
import { formatPrice, formatDate, formatTime, getVariantLabel, calculateEndTime } from '@/lib/utils';
import { uploadFile } from '@/lib/upload';
import { VariantPriceResponse } from '@/types';
import {
  bookingStep1Schema,
  bookingStep2Schema,
  bookingStep3Schema,
  bookingStep4Schema,
  type BookingStep1Input,
  type BookingStep2Input,
  type BookingStep3Input,
  type BookingStep4Input,
} from '@/lib/validations';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';

const STEPS = [
  { id: 1, title: 'Select treatments', icon: ShoppingBag },
  { id: 2, title: 'Date & timing', icon: Calendar },
  { id: 3, title: 'Client record', icon: User },
  { id: 4, title: 'Reservation deposit', icon: CreditCard },
];

/**
 * PURPOSE: Multi-step appointment booking wizard (services, date/time, client details, payment/confirmation).
 * PARAMS: None.
 * RETURNS: JSX.Element - Interactive 4-step booking form.
 * SIDE EFFECTS: Fetches services, availability, and loyalty card via APIs; persists booking draft in localStorage; uploads inspiration images via uploadFile(); submits bookings via bookingsApi.create().
 * CALLED BY / CALLS: Calls servicesApi, availabilityApi, bookingsApi, loyaltyApi, uploadFile, BookingStepper, AppointmentSummaryCard, PaymentQRCode, PhoneInput, Modal; used by BookingPage.
 * GOTCHAS: None.
 */
export function BookingForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, user } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedServices, setSelectedServices] = useState<{ serviceId: string; variantId?: string; quantity: number }[]>([]);
  const [appointmentDate, setAppointmentDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [availableSlots, setAvailableSlots] = useState<{ startTime: string; endTime: string; available: boolean }[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'GCASH' | 'MAYA'>('GCASH');
  const [paymentReference, setPaymentReference] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [redeemLoyaltyReward, setRedeemLoyaltyReward] = useState(false);
  const [selectedShapes, setSelectedShapes] = useState<Record<string, string>>({});
  const [variantPrices, setVariantPrices] = useState<Record<string, VariantPriceResponse>>({});
  const [isCalculatingPrices, setIsCalculatingPrices] = useState(false);

  // Revoke object URLs on unmount or when receiptPreview changes to prevent memory leaks
  useEffect(() => {
    return () => {
      if (receiptPreview) {
        URL.revokeObjectURL(receiptPreview);
      }
    };
  }, [receiptPreview]);

  // Booking draft key for localStorage
  const BOOKING_DRAFT_KEY = 'prettynails-booking-draft';

  // Save booking draft to localStorage
  const saveBookingDraft = () => {
    const draft = {
      selectedServices,
      appointmentDate,
      startTime,
      endTime,
      timestamp: Date.now(),
    };
    localStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify(draft));
  };

  // Load booking draft from localStorage
  const loadBookingDraft = () => {
    try {
      const saved = localStorage.getItem(BOOKING_DRAFT_KEY);
      if (saved) {
        const draft = JSON.parse(saved);
        // Only restore if draft is less than 24 hours old
        if (Date.now() - draft.timestamp < 24 * 60 * 60 * 1000) {
          return draft;
        }
      }
    } catch (e) {
      console.warn('Failed to load booking draft:', e);
    }
    return null;
  };

  // Clear booking draft
  const clearBookingDraft = () => {
    localStorage.removeItem(BOOKING_DRAFT_KEY);
  };

  
  // Loyalty card query for reward eligibility
  const { data: loyaltyData } = useQuery(
    () => loyaltyApi.getCard(),
    { enabled: isAuthenticated }
  );
  const loyaltyCard = loyaltyData?.data;
  const stampCount = loyaltyCard?.stampCount ?? 0;
  const hasRewardAvailable = stampCount >= 9;

  // Calculate variant prices with shape surcharge
  const calculateVariantPrices = useCallback(async () => {
    if (selectedServices.length === 0) return;

    setIsCalculatingPrices(true);
    try {
      const newPrices: Record<string, VariantPriceResponse> = {};
      for (const selected of selectedServices) {
        if (selected.variantId) {
          const shape = selectedShapes[selected.serviceId];
          const response = await servicesApi.calculateVariantPrice(
            selected.serviceId,
            selected.variantId,
            shape || undefined
          );
          newPrices[`${selected.serviceId}-${selected.variantId}`] = response.data;
        }
      }
      setVariantPrices(newPrices);
    } catch (error) {
      console.warn('Failed to calculate variant prices:', error);
    } finally {
      setIsCalculatingPrices(false);
    }
  }, [selectedServices, selectedShapes]);

  // Recalculate prices when shapes change
  useEffect(() => {
    calculateVariantPrices();
  }, [calculateVariantPrices]);

  // Forms
  const step1Form = useForm<BookingStep1Input>({
    resolver: zodResolver(bookingStep1Schema),
    defaultValues: { services: [] },
  });
  const step2Form = useForm<BookingStep2Input>({
    resolver: zodResolver(bookingStep2Schema),
    defaultValues: { appointmentDate: '', startTime: '' },
  });
  const step3Form = useForm<BookingStep3Input>({
    resolver: zodResolver(bookingStep3Schema),
    defaultValues: { name: '', phone: '', notes: '', inspirationImg: '', inspirationImages: [] },
  });
  const step4Form = useForm<BookingStep4Input>({
    resolver: zodResolver(bookingStep4Schema),
    defaultValues: {},
  });

  // Pre-fill client details for logged-in users (paste existing name & phone into Step 3 inputs)
  useEffect(() => {
    if (!user) return;

    if (user.name && !step3Form.getValues('name')) {
      step3Form.setValue('name', user.name, { shouldDirty: false, shouldValidate: true });
    }

    if (user.phone && !step3Form.getValues('phone')) {
      const digits = user.phone.replace(/\D/g, '');
      const normalizedPhone = digits.startsWith('639') && digits.length === 12
        ? `0${digits.slice(2)}`
        : digits;
      step3Form.setValue('phone', normalizedPhone, { shouldDirty: false, shouldValidate: true });
    }
  }, [user, currentStep, step3Form]);

  // Load studio schedule & date overrides to prevent bookings on closed dates
  const { data: availabilityDatesData, isLoading: availDatesLoading } = useQuery(
    () => availabilityApi.getAvailable(true),
    { enabled: true }
  );
  const { data: weeklyScheduleData, isLoading: weeklyScheduleLoading } = useQuery(
    () => availabilityApi.getWeeklySchedule(),
    { enabled: true }
  );

  const isDateClosed = useCallback(
    (dateStr: string): boolean => {
      if (!dateStr) return false;
      const availabilities = availabilityDatesData?.data || [];
      const weeklySchedule = weeklyScheduleData?.data || [];
      const override = availabilities.find((a) => a.date.split('T')[0] === dateStr);
      if (override) return !override.isAvailable;
      const [y, m, d] = dateStr.split('-').map(Number);
      if (!y || !m || !d) return false;
      const dayOfWeek = new Date(y, m - 1, d).getDay();
      const weeklyDay = weeklySchedule.find((s) => s.dayOfWeek === dayOfWeek);
      if (weeklyDay) return !weeklyDay.isOpen;
      return !availDatesLoading && !weeklyScheduleLoading;
    },
    [availabilityDatesData, weeklyScheduleData, availDatesLoading, weeklyScheduleLoading]
  );

  // Load services
  const { data: servicesData, isLoading: servicesLoading, error: servicesError } = useQuery(
    () => servicesApi.getActive(),
    { enabled: true }
  );
  const rawServices = servicesData?.data || [];
  const services = rawServices;
  const servicesUnavailable = !servicesLoading && rawServices.length === 0;

  // Calculate total duration from selected services
  const totalDuration = useMemo(() => {
    if (!servicesData?.data) return 0;
    return selectedServices.reduce((sum, ss) => {
      const service = servicesData.data.find((s) => s.id === ss.serviceId);
      return sum + (service?.duration || 0) * (ss.quantity || 1);
    }, 0);
  }, [selectedServices, servicesData?.data]);

  // Fetch full 30-minute slot grid for date (contiguous duration filtering happens in filteredSlots)
  const fetchAvailableSlots = useCallback(async (date: string, preferredTime?: string) => {
    if (!date) {
      setAvailableSlots([]);
      setStartTime('');
      setEndTime('');
      step2Form.setValue('startTime', '');
      return;
    }
    setIsLoadingSlots(true);
    try {
      const response = await availabilityApi.getSlots(date);
      const slots = (response.data || []).map((slot) => ({
        startTime: slot.startTime,
        endTime: slot.endTime,
        available: slot.available,
      }));
      setAvailableSlots(slots);

      const preferred = preferredTime ? slots.find((s) => s.available && s.startTime === preferredTime) : undefined;
      const targetSlot = preferred || slots.find((s) => s.available);
      if (targetSlot) {
        setStartTime(targetSlot.startTime);
        setEndTime(targetSlot.endTime);
        step2Form.setValue('startTime', targetSlot.startTime, { shouldValidate: true });
      } else {
        setStartTime('');
        setEndTime('');
        step2Form.setValue('startTime', '');
      }
    } catch (error) {
      console.error('Failed to fetch availability:', error);
      setAvailableSlots([]);
      setStartTime('');
      setEndTime('');
      step2Form.setValue('startTime', '');
    } finally {
      setIsLoadingSlots(false);
    }
  }, [step2Form]);

  // Pre-select service from URL
  const preselectApplied = useRef(false);
  useEffect(() => {
    const serviceId = searchParams.get('service');
    const category = searchParams.get('category');
    const date = searchParams.get('date');
    const time = searchParams.get('time');

    // Pre-select once: a specific service, or the first service in the gallery design's category
    if (!preselectApplied.current && services.length > 0) {
      const service = serviceId
        ? services.find((s) => s.id === serviceId)
        : category
          ? services.find((s) => s.category?.toUpperCase() === category.toUpperCase())
          : undefined;
      if (service) {
        const defaultVariant = service.variants[0]?.id;
        const preselected = [{ serviceId: service.id, variantId: defaultVariant, quantity: 1 }];
        setSelectedServices(preselected);
        step1Form.setValue('services', preselected);
        preselectApplied.current = true;
      }
    }
    if (date) {
      setAppointmentDate(date);
      step2Form.setValue('appointmentDate', date);
      fetchAvailableSlots(date, time || undefined);
      saveBookingDraft();
    }
  }, [services, searchParams, step1Form, step2Form, fetchAvailableSlots]);

  // Restore booking draft on mount (after fetchAvailableSlots is defined)
  useEffect(() => {
    const draft = loadBookingDraft();
    if (draft) {
      setSelectedServices(draft.selectedServices || []);
      setAppointmentDate(draft.appointmentDate || '');
      setStartTime(draft.startTime || '');
      setEndTime(draft.endTime || '');

      // Restore form values
      if (draft.selectedServices?.length > 0) {
        step1Form.setValue('services', draft.selectedServices);
      }
      if (draft.appointmentDate) {
        step2Form.setValue('appointmentDate', draft.appointmentDate);
      }
      if (draft.startTime) {
        step2Form.setValue('startTime', draft.startTime);
      }

      // Fetch slots for the restored date
      if (draft.appointmentDate) {
        fetchAvailableSlots(draft.appointmentDate, draft.startTime || undefined);
      }
    }
  }, [step1Form, step2Form, fetchAvailableSlots]);

  // Calculate totals
  const selectedServiceDetails = services.filter((s) =>
    selectedServices.some((ss) => ss.serviceId === s.id)
  );
  const totalPrice = selectedServiceDetails.reduce((sum, s) => {
    const selected = selectedServices.find((ss) => ss.serviceId === s.id);
    const variant = selected?.variantId
      ? s.variants.find((v) => v.id === selected.variantId)
      : s.variants.length > 0
        ? s.variants[0]
        : null;

    // Use calculated price with surcharge if available
    const priceKey = selected?.variantId ? `${selected.serviceId}-${selected.variantId}` : '';
    const calculatedPrice = priceKey && variantPrices[priceKey] ? variantPrices[priceKey].total : (variant?.price ?? s.basePrice);

    return sum + (calculatedPrice * (selected?.quantity || 1));
  }, 0);
  const downpayment = 10000; // ₱100.00 in centavos

  // Filter slots that can accommodate the full duration
  // We need to find contiguous available slots that can fit the total duration
  const filteredSlots = useMemo(() => {
    if (appointmentDate && isDateClosed(appointmentDate)) {
      return [];
    }
    return availableSlots.filter((slot, index) => {
      // Only consider available slots as starting points
      if (!slot.available) return false;

      // Check if we have enough contiguous available slots
      let currentTime = slot.startTime;
      let hasContiguous = true;

      // Check each 30-minute interval needed
      const intervalsNeeded = totalDuration > 0 ? Math.ceil(totalDuration / 30) : 1;
      for (let i = 0; i < intervalsNeeded; i++) {
        const slotIndex = index + i;
        if (slotIndex >= availableSlots.length) {
          hasContiguous = false;
          break;
        }
        const checkSlot = availableSlots[slotIndex];
        if (!checkSlot.available) {
          hasContiguous = false;
          break;
        }
        // Verify the time matches our expected progression
        if (checkSlot.startTime !== currentTime) {
          hasContiguous = false;
          break;
        }
        // Move to next 30-minute slot
        const [h, m] = currentTime.split(':').map(Number);
        let nextM = m + 30;
        let nextH = h;
        if (nextM >= 60) {
          nextM -= 60;
          nextH += 1;
        }
        currentTime = `${nextH.toString().padStart(2, '0')}:${nextM.toString().padStart(2, '0')}`;
      }

      return hasContiguous;
    });
  }, [availableSlots, totalDuration, appointmentDate, isDateClosed]);

  // Keep selected startTime and endTime valid whenever filteredSlots or totalDuration changes
  useEffect(() => {
    if (!appointmentDate || isDateClosed(appointmentDate) || filteredSlots.length === 0) {
      if (startTime !== '') setStartTime('');
      if (endTime !== '') setEndTime('');
      step2Form.setValue('startTime', '');
      return;
    }
    const matching = filteredSlots.find((s) => s.startTime === startTime);
    const activeSlot = matching || filteredSlots[0];
    const computedEnd = totalDuration > 0
      ? calculateEndTime(activeSlot.startTime, totalDuration)
      : activeSlot.endTime;
    if (startTime !== activeSlot.startTime) {
      setStartTime(activeSlot.startTime);
      step2Form.setValue('startTime', activeSlot.startTime, { shouldValidate: true });
    }
    if (endTime !== computedEnd) {
      setEndTime(computedEnd);
    }
  }, [appointmentDate, isDateClosed, filteredSlots, totalDuration, startTime, endTime, step2Form]);

  const handleNext = async (step: number) => {
    if (step === 1) {
      const valid = await step1Form.trigger();
      if (valid && selectedServices.length > 0) {
        setCurrentStep(2);
        saveBookingDraft();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (step === 2) {
      if (isDateClosed(appointmentDate)) {
        toast.error('The studio is closed on the selected date. Please choose another date.');
        return;
      }
      if (!startTime && filteredSlots.length > 0) {
        setStartTime(filteredSlots[0].startTime);
        const computedEndTime = calculateEndTime(filteredSlots[0].startTime, totalDuration);
        setEndTime(computedEndTime);
        step2Form.setValue('startTime', filteredSlots[0].startTime, { shouldValidate: true });
      }
      if (startTime && filteredSlots.some((s) => s.startTime === startTime)) {
        setCurrentStep(3);
        saveBookingDraft();
      } else {
        toast.error('Please select an available time slot to continue.');
      }
    } else if (step === 3) {
      const valid = await step3Form.trigger();
      if (valid) {
        setCurrentStep(4);
        saveBookingDraft();
      }
    }
  };

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }

    const valid = await step4Form.trigger();
    if (!valid) return;

    const isZeroDownpayment = redeemLoyaltyReward && hasRewardAvailable;
    const trimmedRef = paymentReference.trim();
    if (paymentMethod !== 'CASH' && !isZeroDownpayment && !trimmedRef) {
      toast.error(`Please provide your ${paymentMethod === 'GCASH' ? 'GCash' : 'Maya'} reference number after sending your reservation deposit.`);
      return;
    }

    if (!receiptFile) {
      toast.error('Please attach your payment receipt screenshot before submitting.');
      return;
    }

    setIsSubmitting(true);
    try {
      const inspirationImages = step3Form.getValues('inspirationImages') || [];
      const primaryInspiration =
        inspirationImages[0] || step3Form.getValues('inspirationImg') || undefined;

      const bookingData: BookingRequest = {
        serviceIds: selectedServices.map((s) => s.serviceId),
        variantIds: selectedServices.map((s) => s.variantId).filter(Boolean) as string[],
        services: selectedServices.map((s) => ({
          serviceId: s.serviceId,
          variantId: s.variantId,
          quantity: s.quantity || 1,
          shape: selectedShapes[s.serviceId] || undefined,
        })),
        totalPrice,
        downpayment,
        appointmentDate,
        startTime,
        endTime: endTime || undefined,
        notes: step3Form.getValues('notes') || undefined,
        inspirationImg: primaryInspiration,
        inspirationImage: primaryInspiration,
        inspirationImages: inspirationImages.length > 0 ? inspirationImages : undefined,
        paymentReference: paymentMethod === 'CASH' ? undefined : (trimmedRef || undefined),
        paymentMethod,
        redeemLoyaltyReward: hasRewardAvailable && redeemLoyaltyReward ? true : undefined,
      };

      const response = await bookingsApi.create(bookingData);
      // Upload payment proof receipt screenshot if provided
      const createdBookingId = (response.data as unknown as { bookingId?: string; id?: string })?.bookingId || response.data?.id;
      if (receiptFile && createdBookingId) {
        try {
          await paymentsApi.uploadProof(createdBookingId, receiptFile);
        } catch (uploadError) {
          console.error('Payment proof upload failed after booking creation:', uploadError);
          toast.error('Booking created, but receipt screenshot upload failed. You can re-upload it on My Bookings.');
        }
      }

      // Clear draft on successful booking
      clearBookingDraft();

      toast.success('Reservation request submitted. Atasha will review your downpayment reference to confirm your slot.');
      router.push('/my-bookings');
      router.refresh();
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || 'Could not submit reservation request. Check your details and retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const customerName = step3Form.watch('name');
  const customerPhone = step3Form.watch('phone');

  return (
    <div className="min-h-screen bg-[#FFF0F3] text-stone-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 lg:py-24">
        {/* Studio Header */}
        <div className="mb-10 max-w-3xl">
          <span className="text-[11px] uppercase tracking-[0.26em] text-rose-800 font-semibold block mb-3">
            Studio · Pretty Nails by Atasha · Cebu City
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-normal tracking-tight text-stone-900 leading-[1.08]">
            Book a Private Studio Appointment
          </h1>
          <p className="mt-4 text-sm sm:text-base text-stone-600 font-normal leading-relaxed">
            Select your preferred treatments, reserve an available date and time, and secure your session with a reservation downpayment. Each appointment is an unhurried, private 1-on-1 experience.
          </p>
        </div>

        {/* Studio Notice Banner */}
        <div className="mb-8 rounded-2xl border border-rose-200/80 bg-white/90 p-5 sm:p-6 shadow-card flex items-start sm:items-center gap-4">
          <div className="h-10 w-10 rounded-full bg-rose-100/80 text-rose-800 flex items-center justify-center shrink-0 border border-rose-200">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <div className="text-xs sm:text-sm text-stone-600 leading-relaxed font-normal">
            <span className="font-semibold text-stone-900 block sm:inline mr-1">
              Deposit Review Policy:
            </span>
            A reservation downpayment of ₱100.00 via GCash or Maya guarantees your slot. Atasha manually verifies each payment reference before confirmation. Rescheduling is available up to 24 hours in advance via your client portal.
          </div>
        </div>

        {/* 4-Step Stepper */}
        <div className="mb-10 rounded-2xl border border-rose-200/80 bg-white/90 p-5 sm:p-6 shadow-card">
          <BookingStepper
            steps={STEPS}
            currentStep={currentStep}
            onStepClick={(targetStep) => {
              if (targetStep < currentStep) setCurrentStep(targetStep);
            }}
          />
        </div>

        {/* Desktop Split Layout (Wizard Form + Sticky Summary Card) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Active Step Panel */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            <div className="rounded-2xl border border-rose-200/80 bg-white/90 p-6 sm:p-8 shadow-card transition-opacity duration-200">
              {currentStep === 1 && (
                <BookingStep1
                  services={services}
                  selectedServices={selectedServices}
                  setSelectedServices={setSelectedServices}
                  form={step1Form}
                  onNext={() => handleNext(1)}
                  isLoading={servicesLoading}
                  servicesUnavailable={servicesUnavailable}
                  selectedShapes={selectedShapes}
                  setSelectedShapes={setSelectedShapes}
                  selectedVariantPrices={variantPrices}
                />
              )}

              {currentStep === 2 && (
                <BookingStep2
                  appointmentDate={appointmentDate}
                  setAppointmentDate={setAppointmentDate}
                  startTime={startTime}
                  setStartTime={setStartTime}
                  endTime={endTime}
                  setEndTime={setEndTime}
                  availableSlots={availableSlots}
                  filteredSlots={filteredSlots}
                  isLoadingSlots={isLoadingSlots}
                  isSelectedDateClosed={isDateClosed(appointmentDate)}
                  form={step2Form}
                  onBack={handleBack}
                  onNext={() => handleNext(2)}
                  fetchAvailableSlots={fetchAvailableSlots}
                  totalDuration={totalDuration}
                />
              )}

              {currentStep === 3 && (
                <BookingStep3
                  form={step3Form}
                  onBack={handleBack}
                  onNext={() => handleNext(3)}
                  isNamePrefilled={Boolean(isAuthenticated && user?.name)}
                  isPhonePrefilled={Boolean(isAuthenticated && user?.phone)}
                />
              )}

              {currentStep === 4 && (
                <BookingStep4
                  selectedServices={selectedServices}
                  serviceDetails={selectedServiceDetails}
                  appointmentDate={appointmentDate}
                  startTime={startTime}
                  endTime={endTime}
                  totalPrice={totalPrice}
                  totalDuration={totalDuration}
                  downpayment={downpayment}
                  paymentMethod={paymentMethod}
                  setPaymentMethod={setPaymentMethod}
                  paymentReference={paymentReference}
                  setPaymentReference={setPaymentReference}
                  receiptFile={receiptFile}
                  setReceiptFile={setReceiptFile}
                  receiptPreview={receiptPreview}
                  setReceiptPreview={setReceiptPreview}
                  redeemLoyaltyReward={redeemLoyaltyReward}
                  setRedeemLoyaltyReward={setRedeemLoyaltyReward}
                  hasRewardAvailable={hasRewardAvailable}
                  stampCount={stampCount}
                  form={step4Form}
                  onBack={handleBack}
                  onSubmit={handleSubmit}
                  isSubmitting={isSubmitting}
                />
              )}
            </div>
          </div>

          {/* Right Column: Sticky Summary Card on Desktop */}
          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
            <AppointmentSummaryCard
              serviceDetails={selectedServiceDetails}
              selectedServices={selectedServices}
              appointmentDate={appointmentDate}
              startTime={startTime}
              endTime={endTime}
              totalPrice={totalPrice}
              totalDuration={totalDuration}
              downpayment={downpayment}
              redeemLoyaltyReward={redeemLoyaltyReward}
              customerName={customerName}
              customerPhone={customerPhone}
            />
          </div>
        </div>

        {/* Auth Modal */}
        <Modal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          title="Sign in required"
          description="Please sign in or create an account to finalize and confirm your appointment reservation."
          size="md"
        >
          <div className="flex flex-col gap-3 pt-3">
            <Link href={`/login?redirect=${encodeURIComponent('/booking')}`}>
              <button
                type="button"
                className="w-full h-12 sm:h-14 px-8 rounded-full bg-rose-900 hover:bg-rose-950 text-white font-medium text-sm sm:text-base tracking-normal shadow-xs transition-colors border border-rose-800/80 inline-flex items-center justify-center"
              >
                Sign in to Proceed
              </button>
            </Link>
            <Link href={`/register?redirect=${encodeURIComponent('/booking')}`}>
              <button
                type="button"
                className="w-full h-12 sm:h-14 px-8 rounded-full border border-rose-300/80 hover:bg-rose-50 text-rose-950 font-medium text-sm sm:text-base transition-colors inline-flex items-center justify-center"
              >
                Create Studio Account
              </button>
            </Link>
          </div>
        </Modal>
      </div>
    </div>
  );
}

// 4-Step Stepper Component
function BookingStepper({
  steps,
  currentStep,
  onStepClick,
}: {
  steps: { id: number; title: string; icon: typeof ShoppingBag }[];
  currentStep: number;
  onStepClick?: (step: number) => void;
}) {
  return (
    <div className="w-full">
      {/* Mobile step status */}
      <div className="flex items-center justify-between sm:hidden mb-3 text-xs">
        <span className="font-mono text-rose-800 tabular-nums">
          Step {currentStep} of {steps.length}
        </span>
        <span className="font-medium text-stone-900">
          {steps[currentStep - 1]?.title}
        </span>
      </div>

      {/* Stepper track */}
      <div className="relative">
        <div
          className="hidden sm:block absolute top-[20px] left-12 right-12 h-[1.5px] bg-rose-200/80 -z-0"
          aria-hidden="true"
        />

        <div className="flex items-start justify-between relative z-10">
          {steps.map((step) => {
            const isCompleted = step.id < currentStep;
            const isCurrent = step.id === currentStep;

            return (
              <div
                key={step.id}
                className="flex flex-col items-center text-center flex-1"
              >
                <button
                  type="button"
                  disabled={!isCompleted}
                  onClick={() => isCompleted && onStepClick?.(step.id)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`h-10 w-10 sm:h-11 sm:w-11 rounded-full flex items-center justify-center text-xs sm:text-sm transition-all duration-200 select-none border ${
                    isCompleted
                      ? 'bg-stone-900 text-stone-50 border-stone-900 cursor-pointer hover:bg-stone-800'
                      : isCurrent
                      ? 'bg-rose-900 text-white border-rose-900 shadow-xs ring-4 ring-rose-900/15'
                      : 'bg-white text-stone-400 border-rose-200/80 cursor-default'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4 stroke-[2]" />
                  ) : (
                    <span className="font-mono tabular-nums font-semibold">{step.id}</span>
                  )}
                </button>

                <span
                  className={`mt-2 text-xs leading-snug max-w-[90px] sm:max-w-[120px] hidden sm:block ${
                    isCurrent
                      ? 'font-medium text-stone-900'
                      : isCompleted
                      ? 'font-normal text-stone-700'
                      : 'font-normal text-stone-400'
                  }`}
                >
                  {step.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Side-by-side / Sticky Appointment Summary Card
function AppointmentSummaryCard({
  serviceDetails,
  selectedServices,
  appointmentDate,
  startTime,
  endTime,
  totalPrice,
  totalDuration,
  downpayment,
  redeemLoyaltyReward,
  customerName,
  customerPhone,
}: {
  serviceDetails: ServiceDto[];
  selectedServices: { serviceId: string; variantId?: string; quantity: number }[];
  appointmentDate: string;
  startTime: string;
  endTime: string;
  totalPrice: number;
  totalDuration: number;
  downpayment: number;
  redeemLoyaltyReward: boolean;
  customerName?: string;
  customerPhone?: string;
}) {
  const remainingBalance = Math.max(0, totalPrice - downpayment);

  return (
    <div className="rounded-2xl border border-rose-200/80 bg-white/90 p-6 sm:p-7 shadow-card space-y-5">
      <div className="border-b border-rose-100/60 pb-3.5">
        <h3 className="font-serif text-lg font-medium text-stone-900 tracking-tight">
          Appointment Summary
        </h3>
      </div>

      {/* Selected Services List */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-rose-800/70 block">
          Selected Treatments
        </span>
        {serviceDetails.length === 0 ? (
          <p className="text-xs text-stone-500 italic py-1 font-normal">
            No service selected yet. Choose treatments to begin.
          </p>
        ) : (
          <div className="space-y-2.5">
            {serviceDetails.map((service) => {
              const selected = selectedServices.find((s) => s.serviceId === service.id);
              const variant = selected?.variantId
                ? service.variants.find((v) => v.id === selected.variantId)
                : undefined;
              const price = variant?.price || service.basePrice;

              return (
                <div
                  key={service.id}
                  className="flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-stone-900 truncate">
                      {service.name}
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      {variant ? getVariantLabel(variant.name) : 'Select tier'} · <span className="tabular-nums">{service.duration} mins</span>
                    </p>
                  </div>
                  <span className="font-serif font-semibold text-rose-950 tabular-nums flex-shrink-0">
                    {formatPrice(price)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Date & Time Slot */}
      <div className="border-t border-rose-100/60 pt-3.5 space-y-1.5 text-xs">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-rose-800/70 block">
          Reserved Schedule
        </span>
        {appointmentDate && startTime ? (
          <div className="flex items-center justify-between text-stone-800 pt-0.5">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-rose-600 stroke-[1.5]" />
              {formatDate(appointmentDate)}
            </span>
            <span className="font-mono tabular-nums text-stone-700 font-medium">
              {formatTime(startTime)} – {formatTime(calculateEndTime(startTime, totalDuration || 180))}
            </span>
          </div>
        ) : (
          <p className="text-stone-500 italic pt-0.5 font-normal">
            Date and time slot pending selection
          </p>
        )}
        {totalDuration > 0 && (
          <div className="flex items-center justify-between text-stone-500 pt-0.5">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-rose-500 stroke-[1.5]" />
              Estimated session length
            </span>
            <span className="font-mono tabular-nums">{totalDuration} mins</span>
          </div>
        )}
      </div>

      {/* Customer Info (if filled in Step 3) */}
      {(customerName || customerPhone) && (
        <div className="border-t border-rose-100/60 pt-3.5 space-y-1 text-xs">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-rose-800/70 block">
            Client Details
          </span>
          {customerName && (
            <p className="text-stone-800 font-medium truncate">
              {customerName}
            </p>
          )}
          {customerPhone && (
            <p className="text-stone-500 font-mono text-[11px] tabular-nums">
              {customerPhone}
            </p>
          )}
        </div>
      )}

      {/* Tabular Price Breakdown */}
      <div className="border-t border-rose-100/60 pt-3.5 space-y-2.5 text-xs">
        <div className="flex justify-between text-stone-600">
          <span>Treatment Subtotal</span>
          <span className="font-serif font-semibold text-stone-900 tabular-nums">
            {formatPrice(totalPrice)}
          </span>
        </div>

        {redeemLoyaltyReward && (
          <div className="flex justify-between text-rose-800 font-medium">
            <span className="flex items-center gap-1">
              <Tag className="h-3 w-3 stroke-[1.5]" />
              Loyalty reward (9 stamps)
            </span>
            <span className="font-mono tabular-nums">-Free nail set</span>
          </div>
        )}

        <div className="flex justify-between text-stone-600">
          <span>Reservation Downpayment</span>
          <span className="font-serif font-semibold text-rose-950 tabular-nums">
            {redeemLoyaltyReward ? '₱0.00' : formatPrice(downpayment)}
          </span>
        </div>

        <div className="border-t border-rose-100/60 pt-2.5 flex justify-between items-baseline">
          <div>
            <p className="font-serif font-medium text-stone-900 text-sm">
              Balance due at studio
            </p>
            <p className="text-[11px] text-stone-500 font-normal">
              Payable upon session completion
            </p>
          </div>
          <span className="text-base font-serif font-semibold text-rose-950 tabular-nums">
            {redeemLoyaltyReward ? '₱0.00' : formatPrice(remainingBalance)}
          </span>
        </div>
      </div>

      {/* Salon Guarantee Notice */}
      <div className="rounded-xl bg-rose-50/50 p-3.5 text-[11px] text-stone-600 leading-relaxed border border-rose-200/60">
        Slots are held for 15 minutes past appointment time. Fresh, hospital-grade autoclave sterilized implements are prepared for each private 1-on-1 session.
      </div>
    </div>
  );
}

// Step 1: Select Service
function BookingStep1({
  services,
  selectedServices,
  setSelectedServices,
  form,
  onNext,
  isLoading,
  servicesUnavailable = false,
  selectedShapes,
  setSelectedShapes,
  selectedVariantPrices,
}: {
  services: ServiceDto[];
  selectedServices: { serviceId: string; variantId?: string; quantity: number }[];
  setSelectedServices: React.Dispatch<React.SetStateAction<{ serviceId: string; variantId?: string; quantity: number }[]>>;
  form: UseFormReturn<BookingStep1Input>;
  onNext: () => void;
  isLoading: boolean;
  servicesUnavailable?: boolean;
  selectedShapes: Record<string, string>;
  setSelectedShapes: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  selectedVariantPrices?: Record<string, VariantPriceResponse>;
}) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-28 bg-rose-100/50 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (servicesUnavailable) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-rose-800/80 block">
            Step 01
          </span>
          <h2 className="text-2xl font-serif font-normal text-stone-900">
            Select treatments
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 font-normal">
            Choose one or more salon treatments for your upcoming private session
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white/70 p-8 text-center">
          <AlertCircle className="h-10 w-10 text-rose-500 mx-auto mb-3 stroke-[1.5]" />
          <h3 className="font-serif text-base sm:text-lg text-stone-900 font-medium">
            Services currently unavailable
          </h3>
          <p className="font-sans text-xs sm:text-sm text-stone-500 mt-1">
            Unable to load treatment options. Please refresh the page or try again later.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 h-10 px-6 rounded-full border border-rose-300/80 hover:bg-rose-50 text-stone-700 font-medium text-sm transition-colors inline-flex items-center justify-center gap-2"
          >
            <span>Refresh Page</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-rose-800/80 block">
          Step 01
        </span>
        <h2 className="text-2xl font-serif font-normal text-stone-900">
          Select treatments
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 font-normal">
          Choose one or more salon treatments for your upcoming private session
        </p>
      </div>

      <div className="space-y-4">
        {services.map((service) => {
            const selected = selectedServices.find((s) => s.serviceId === service.id);
            const selectedShape = selected?.variantId ? selectedShapes[service.id] || '' : '';
            return (
              <ServiceCard
                key={service.id}
                service={service}
                isSelected={!!selected}
                selectedVariant={selected?.variantId}
                onSelect={(variantId) => {
                  const existing = selectedServices.find((s) => s.serviceId === service.id);
                  if (existing) {
                    const updated = selectedServices.map((s) =>
                      s.serviceId === service.id ? { ...s, variantId } : s
                    );
                    setSelectedServices(updated);
                    form.setValue('services', updated);
                  } else {
                    const newSelection = { serviceId: service.id, variantId, quantity: 1 };
                    const updated = [...selectedServices, newSelection];
                    setSelectedServices(updated);
                    form.setValue('services', updated);
                  }
                }}
                onRemove={() => {
                  const updated = selectedServices.filter((s) => s.serviceId !== service.id);
                  setSelectedServices(updated);
                  form.setValue('services', updated);
                  // Clear shape selection when service is removed
                  setSelectedShapes((prev) => {
                    const next = { ...prev };
                    delete next[service.id];
                    return next;
                  });
                }}
                onToggle={(serviceId) => {
                  // Only toggle selection (add/remove service) - don't auto-select variant
                  const existing = selectedServices.find((s) => s.serviceId === serviceId);
                  if (existing) {
                    const updated = selectedServices.filter((s) => s.serviceId !== serviceId);
                    setSelectedServices(updated);
                    form.setValue('services', updated);
                  } else {
                    // Add service WITHOUT a variant - user must explicitly select one
                    const newSelection = { serviceId, variantId: undefined, quantity: 1 };
                    const updated = [...selectedServices, newSelection];
                    setSelectedServices(updated);
                    form.setValue('services', updated);
                  }
                }}
                selectedShape={selectedShape}
                onShapeChange={(shape) => {
                  setSelectedShapes((prev) => ({ ...prev, [service.id]: shape }));
                }}
                selectedVariantPrices={selectedVariantPrices}
              />
            );
          })}
      </div>

      {selectedServices.length === 0 && services.length > 0 && (
        <div className="rounded-2xl border border-rose-200/80 bg-white/70 p-6 text-center">
          <h3 className="font-serif text-base sm:text-lg text-stone-900 font-medium">
            No treatments selected
          </h3>
          <p className="font-sans text-xs sm:text-sm text-stone-500 mt-1">
            Select at least one treatment to proceed to scheduling
          </p>
        </div>
      )}

      <div className="pt-4 flex justify-end">
        <button
          type="button"
          onClick={onNext}
          disabled={selectedServices.length === 0}
          className="h-12 sm:h-14 px-8 sm:px-10 rounded-full bg-rose-900 hover:bg-rose-950 disabled:opacity-50 disabled:pointer-events-none text-white font-medium text-sm sm:text-base tracking-normal shadow-[0_4px_16px_rgba(76,5,25,0.2)] hover:shadow-[0_6px_24px_rgba(76,5,25,0.32)] border border-rose-800/80 transition-all duration-200 inline-flex items-center justify-center"
        >
          <span>Continue to Date & Timing</span>
        </button>
      </div>
    </div>
  );
}

// Shape options for booking
const SHAPE_OPTIONS = [
  { value: '', label: 'Natural / No surcharge' },
  { value: 'almond', label: 'Almond' },
  { value: 'coffin', label: 'Coffin / Ballerina' },
  { value: 'stiletto', label: 'Stiletto' },
  { value: 'square', label: 'Square' },
  { value: 'round', label: 'Round' },
  { value: 'ballerina', label: 'Ballerina' },
  { value: 'squoval', label: 'Squoval' },
  { value: 'lipstick', label: 'Lipstick' },
] as const;

function ServiceCard({
  service,
  isSelected,
  selectedVariant,
  onSelect,
  onRemove,
  onToggle,
  selectedShape,
  onShapeChange,
  selectedVariantPrices,
}: {
  service: ServiceDto;
  isSelected: boolean;
  selectedVariant?: string;
  onSelect: (variantId: string) => void;
  onRemove: () => void;
  onToggle: (serviceId: string) => void;
  selectedShape: string;
  onShapeChange: (shape: string) => void;
  selectedVariantPrices?: Record<string, VariantPriceResponse>;
}) {
  const defaultVariantId = service.variants.length > 0 ? service.variants[0].id : undefined;

  return (
    <div
      className={`rounded-2xl border p-5 transition-all duration-200 cursor-pointer ${
        isSelected
          ? 'border-rose-800/80 bg-rose-50/40 shadow-xs'
          : 'border-rose-200/80 bg-white/95 hover:border-rose-300'
      }`}
      onClick={() => !isSelected && onToggle(service.id)}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-serif font-medium text-base text-stone-900">
              {service.name}
            </h4>
            <span className="rounded-full px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-rose-800 bg-rose-100/60 border border-rose-200/80 uppercase">
              {service.category.toLowerCase().replace(/_/g, ' ')}
            </span>
          </div>
          {service.description && (
            <p className="text-xs text-stone-600 leading-relaxed font-normal">
              {service.description}
            </p>
          )}
        </div>

        <div className="text-right flex-shrink-0">
          <p className="text-base font-serif font-semibold text-rose-950 tabular-nums">
            {formatPrice(service.basePrice)}
          </p>
          <p className="text-[11px] text-stone-500 tabular-nums flex items-center justify-end gap-1 mt-0.5">
            <Clock className="h-3 w-3 text-rose-500 stroke-[1.5]" />
            {service.duration} mins
          </p>
        </div>
      </div>

      {/* Variants / Length tiers */}
      {service.variants.length > 0 && (
        <div className="mt-3.5 pt-3 border-t border-rose-100/60">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-medium text-stone-800">
              Treatment Tier & Options
            </span>
            {isSelected && (
              <button
                type="button"
                onClick={onRemove}
                className="text-[11px] text-rose-700 hover:underline transition-colors font-medium"
              >
                Deselect
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {service.variants.map((variant, index) => {
              const isFirstVariant = index === 0;
              // Only mark as active if explicitly selected - no auto-selection of first variant
              const active = isSelected && selectedVariant === variant.id;
              // Get calculated price with surcharge if available
              const priceKey = `${service.id}-${variant.id}`;
              const calculatedPrice = selectedVariantPrices?.[priceKey]?.total ?? variant.price;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation(); // Prevent bubbling to parent ServiceCard onClick
                    onSelect(variant.id);
                  }}
                  aria-pressed={active}
                  className={`group relative inline-flex items-center gap-2.5 px-4 py-2 rounded-xl text-xs font-sans transition-all duration-150 border cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-800/40 active:scale-[0.98] ${
                    active
                      ? 'bg-rose-900 text-rose-50 border-rose-900 shadow-xs/80 ring-1 ring-rose-900/40'
                      : 'bg-white/90 text-stone-800 border-rose-200/90 hover:border-rose-400 hover:bg-rose-50/50 hover:shadow-2xs'
                  }`}
                >
                  <span className={`font-medium tracking-normal ${active ? 'text-rose-50' : 'text-stone-800'}`}>
                    {getVariantLabel(variant.name)}
                  </span>
                  <span
                    className={`inline-block w-px h-3 ${
                      active ? 'bg-rose-300/40' : 'bg-rose-200/60'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`font-serif font-semibold tabular-nums text-xs sm:text-[13px] ${
                      active
                        ? 'text-rose-100'
                        : 'text-rose-950'
                    }`}
                  >
                    {formatPrice(calculatedPrice)}
                  </span>
                  {active && (
                    <Check
                      className="h-3.5 w-3.5 stroke-[2] text-rose-200 ml-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
          {!selectedVariant && isSelected && (
            <p className="mt-2 text-xs text-rose-800 font-medium">
              Please select a treatment tier above to continue
            </p>
          )}
        </div>
      )}

      {/* Shape Selection with Surcharge */}
      {isSelected && selectedVariant && (
        <div className="mt-3.5 pt-3 border-t border-rose-100/60">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-medium text-stone-800 flex items-center gap-1.5">
              <span className="relative">
                <span className="absolute -top-4 right-0 text-[8px] bg-rose-100 text-rose-700 px-1 rounded font-mono">
                  +%
                </span>
                Nail Shape
              </span>
            </span>
          </div>
          <select
            value={selectedShape}
            onChange={(e) => onShapeChange(e.target.value)}
            className="w-full sm:w-64 h-10 px-3 py-2 rounded-xl border border-rose-200/90 bg-white/90 text-stone-900 text-xs focus:outline-none focus:ring-1 focus:ring-rose-800/30 focus:border-rose-800/40 appearance-none cursor-pointer"
          >
            {SHAPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[11px] text-stone-500">
            Selecting a sculpted shape may add a surcharge based on studio pricing rules.
          </p>
        </div>
      )}
    </div>
  );
}

// Step 2: Date & Time
function BookingStep2({
  appointmentDate,
  setAppointmentDate,
  startTime,
  setStartTime,
  endTime,
  setEndTime,
  availableSlots,
  filteredSlots,
  isLoadingSlots,
  isSelectedDateClosed,
  form,
  onBack,
  onNext,
  fetchAvailableSlots,
  totalDuration = 0,
}: {
  appointmentDate: string;
  setAppointmentDate: React.Dispatch<React.SetStateAction<string>>;
  startTime: string;
  setStartTime: React.Dispatch<React.SetStateAction<string>>;
  endTime: string;
  setEndTime: React.Dispatch<React.SetStateAction<string>>;
  availableSlots: { startTime: string; endTime: string; available: boolean }[];
  filteredSlots: { startTime: string; endTime: string; available: boolean }[];
  isLoadingSlots: boolean;
  isSelectedDateClosed: boolean;
  form: UseFormReturn<BookingStep2Input>;
  onBack: () => void;
  onNext: () => void;
  fetchAvailableSlots: (date: string) => void;
  totalDuration?: number;
}) {
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = tomorrowDate.toISOString().split('T')[0];
  const oneMonthAheadDate = new Date();
  oneMonthAheadDate.setMonth(oneMonthAheadDate.getMonth() + 1);
  const maxDate = oneMonthAheadDate.toISOString().split('T')[0];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-rose-800/80 block">
          Step 02
        </span>
        <h2 className="text-2xl font-serif font-normal text-stone-900">
          Select date and timing
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 font-normal">
          Pick an appointment date and reserved {totalDuration > 0 ? `${totalDuration}-minute` : '30-minute'} window for your session
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* Date Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-stone-800">
            Appointment Date
          </label>
          <input
            type="date"
            min={tomorrow}
            max={maxDate}
            value={appointmentDate}
            onChange={(e) => {
              const date = e.target.value;
              setAppointmentDate(date);
              setStartTime('');
              setEndTime('');
              form.setValue('appointmentDate', date, { shouldValidate: true });
              form.setValue('startTime', '');
              fetchAvailableSlots(date);
            }}
            className="w-full h-12 px-4 rounded-xl border border-rose-200/80 bg-white text-stone-900 text-sm focus:outline-none focus:ring-1 focus:ring-rose-800/30 focus:border-rose-800/40 font-mono tabular-nums shadow-xs"
          />
          <p className="text-[11px] text-stone-500 font-normal">
            Reservations are accepted up to 90 days in advance
          </p>
        </div>

        {/* Time Slot Grid */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-stone-800">
            Available Appointment Windows
          </label>

          {isLoadingSlots ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-12 rounded-xl bg-rose-100/50 animate-pulse" />
              ))}
            </div>
          ) : !appointmentDate ? (
            <div className="rounded-2xl border border-rose-200/80 bg-white/70 p-6 text-center">
              <h4 className="font-serif text-sm sm:text-base text-stone-900 font-medium">
                No appointment date selected
              </h4>
              <p className="font-sans text-xs text-stone-500 mt-1">
                Select a date on the calendar to inspect open time slots
              </p>
            </div>
          ) : isSelectedDateClosed ? (
            <div className="rounded-2xl border border-stone-200/80 bg-stone-50/70 p-6 text-center">
              <h4 className="font-serif text-sm sm:text-base text-stone-900 font-medium">
                Closed
              </h4>
              <p className="font-sans text-xs text-stone-500 mt-1">
                The studio is closed on this date. Please choose another date.
              </p>
            </div>
          ) : filteredSlots.length === 0 ? (
            <div className="rounded-2xl border border-rose-200/80 bg-white/70 p-6 text-center">
              <h4 className="font-serif text-sm sm:text-base text-stone-900 font-medium">
                {availableSlots.length === 0
                  ? 'No appointments scheduled for this date'
                  : totalDuration > 0
                    ? 'No available windows for this service duration'
                    : 'No appointments scheduled for this date'}
              </h4>
              <p className="font-sans text-xs text-stone-500 mt-1">
                {availableSlots.length === 0
                  ? 'No appointment slots are open for this date. Please select another date.'
                  : totalDuration > 0
                    ? `Selected services require ${totalDuration} minutes. No open slots can accommodate this length. Please choose another date.`
                    : 'No appointment slots remain open for this date. Please select another date.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
              {filteredSlots.map((slot) => {
                const isSelected = startTime === slot.startTime;
                const computedEndTime = calculateEndTime(slot.startTime, totalDuration);
                return (
                  <button
                    key={`${slot.startTime}-${slot.endTime}`}
                    type="button"
                    onClick={() => {
                      setStartTime(slot.startTime);
                      setEndTime(computedEndTime);
                      form.setValue('startTime', slot.startTime, { shouldValidate: true });
                    }}
                    className={`p-3 rounded-xl border text-left transition-all duration-150 font-mono tabular-nums text-xs ${
                      isSelected
                        ? 'border-rose-900 bg-rose-900 text-white font-medium shadow-xs'
                        : 'border-rose-200/80 bg-white text-stone-800 hover:border-rose-300'
                    }`}
                  >
                    <div className="font-medium">{formatTime(slot.startTime)}</div>
                    <div className={`text-[10px] mt-0.5 ${isSelected ? 'text-rose-200' : 'text-stone-400'}`}>
                      {totalDuration > 0
                        ? `ends ${formatTime(computedEndTime)} (${totalDuration} min)`
                        : `ends ${formatTime(slot.endTime)}`}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="pt-4 flex justify-between items-center gap-4">
        <button
          type="button"
          onClick={onBack}
          className="h-12 sm:h-14 px-6 sm:px-8 rounded-full border border-rose-300/80 hover:bg-rose-50 text-stone-700 font-medium text-sm transition-colors inline-flex items-center justify-center gap-2"
        >
          <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
          <span>Back</span>
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!appointmentDate || !startTime || filteredSlots.length === 0 || isLoadingSlots || isSelectedDateClosed}
          className="h-12 sm:h-14 px-8 sm:px-10 rounded-full bg-rose-900 hover:bg-rose-950 disabled:opacity-50 disabled:pointer-events-none text-white font-medium text-sm sm:text-base tracking-normal shadow-[0_4px_16px_rgba(76,5,25,0.2)] hover:shadow-[0_6px_24px_rgba(76,5,25,0.32)] border border-rose-800/80 transition-all duration-200 inline-flex items-center justify-center"
        >
          <span>Continue to Client Record</span>
        </button>
      </div>
    </div>
  );
}

const MAX_INSPIRATION_IMAGES = 5;

// Step 3: Customer Details & Inspiration Photo Slot
function BookingStep3({
  form,
  onBack,
  onNext,
  isNamePrefilled = false,
  isPhonePrefilled = false,
}: {
  form: UseFormReturn<BookingStep3Input>;
  onBack: () => void;
  onNext: () => void;
  isNamePrefilled?: boolean;
  isPhonePrefilled?: boolean;
}) {
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isDraggingImages, setIsDraggingImages] = useState(false);
  const inspirationInputRef = useRef<HTMLInputElement>(null);
  const inspirationImages = form.watch('inspirationImages') || [];
  const nameValue = form.watch('name');
  const phoneValue = form.watch('phone');
  const isContactComplete = Boolean(nameValue?.trim() && phoneValue?.trim());

  const handleInspirationFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || isUploadingImages) return;

    const remainingSlots = MAX_INSPIRATION_IMAGES - inspirationImages.length;
    if (remainingSlots <= 0) {
      toast.error(`Maximum of ${MAX_INSPIRATION_IMAGES} inspiration images allowed.`);
      return;
    }

    const selectedFiles = Array.from(fileList);
    const filesToUpload = selectedFiles.slice(0, remainingSlots);
    if (selectedFiles.length > remainingSlots) {
      toast.info(`Only ${remainingSlots} more image${remainingSlots === 1 ? '' : 's'} can be added (max ${MAX_INSPIRATION_IMAGES}).`);
    }

    setIsUploadingImages(true);
    const uploadedUrls: string[] = [];

    try {
      for (const file of filesToUpload) {
        try {
          const result = await uploadFile(file);
          uploadedUrls.push(result.url);
        } catch (err) {
          const msg = err instanceof Error ? err.message : `Failed to upload ${file.name}`;
          toast.error(msg);
        }
      }

      if (uploadedUrls.length > 0) {
        const nextImages = [...inspirationImages, ...uploadedUrls].slice(0, MAX_INSPIRATION_IMAGES);
        form.setValue('inspirationImages', nextImages, { shouldValidate: true });
        form.setValue('inspirationImg', nextImages[0] || '');
        toast.success(
          `${uploadedUrls.length} inspiration image${uploadedUrls.length === 1 ? '' : 's'} uploaded.`
        );
      }
    } finally {
      setIsUploadingImages(false);
      if (inspirationInputRef.current) {
        inspirationInputRef.current.value = '';
      }
    }
  };

  const handleRemoveInspirationImage = (index: number) => {
    const nextImages = inspirationImages.filter((_, idx) => idx !== index);
    form.setValue('inspirationImages', nextImages, { shouldValidate: true });
    form.setValue('inspirationImg', nextImages[0] || '');
  };

  const handleInspirationDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingImages(false);
    handleInspirationFiles(e.dataTransfer.files);
  };

  const handleInspirationInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleInspirationFiles(e.target.files);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-rose-800/80 block">
          Step 03
        </span>
        <h2 className="text-2xl font-serif font-normal text-stone-900">
          Client record & consultation details
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 font-normal">
          Provide your contact details and any custom nail art preferences for Atasha
        </p>
      </div>

      <div className="space-y-4">
        {/* Name */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-stone-800 flex items-center gap-1.5">
            Full Name <span className="text-rose-700">*</span>
            {isNamePrefilled && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-normal">
                From your account
              </span>
            )}
          </label>
          <input
            type="text"
            {...form.register('name')}
            placeholder="e.g. Maria Santos"
            readOnly={isNamePrefilled}
            className={`w-full h-12 px-4 rounded-xl border border-rose-200/80 text-stone-900 text-sm focus:outline-none shadow-xs ${
              isNamePrefilled
                ? 'bg-stone-100 cursor-not-allowed'
                : 'bg-white focus:ring-1 focus:ring-rose-800/30 focus:border-rose-800/40'
            }`}
          />
          {form.formState.errors.name && (
            <p className="text-xs text-rose-700">
              {form.formState.errors.name.message}
            </p>
          )}
        </div>

        {/* Phone */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-stone-800 flex items-center gap-1.5">
            Mobile Number (GCash / Maya contact) <span className="text-rose-700">*</span>
            {isPhonePrefilled && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-normal">
                From your account
              </span>
            )}
          </label>
          <Controller
            name="phone"
            control={form.control}
            rules={{ required: 'Mobile number is required' }}
            render={({ field }) => (
              <PhoneInput
                placeholder="e.g. 0917 123 4567"
                value={field.value}
                onChange={(value) => field.onChange(value)}
                error={form.formState.errors.phone?.message}
                helperText="Philippine mobile number (09XXXXXXXXX)"
                disabled={isPhonePrefilled}
              />
            )}
          />
        </div>

        {/* Notes */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-stone-800">
            Consultation Notes & Preferences <span className="text-stone-400 font-normal">(optional)</span>
          </label>
          <textarea
            {...form.register('notes')}
            rows={3}
            placeholder="Share details about current nail condition, previous gel sets, sensitivities, or shape preferences..."
            className="w-full p-4 rounded-xl border border-rose-200/80 bg-white text-stone-900 text-sm focus:outline-none focus:ring-1 focus:ring-rose-800/30 focus:border-rose-800/40 shadow-xs resize-none"
          />
        </div>

        {/* Optional Inspiration Images (max 5) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-medium text-stone-800">
              Optional Inspiration Image{' '}
              <span className="text-stone-400 font-normal">(optional · max {MAX_INSPIRATION_IMAGES})</span>
            </label>
            <span className="text-[11px] text-stone-500 font-medium">
              {inspirationImages.length}/{MAX_INSPIRATION_IMAGES}
            </span>
          </div>

          {inspirationImages.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
              {inspirationImages.map((url, index) => (
                <div
                  key={`${url}-${index}`}
                  className="relative aspect-square rounded-xl overflow-hidden border border-rose-200/80 bg-stone-50 group"
                >
                  <img
                    src={url}
                    alt={`Inspiration ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveInspirationImage(index)}
                    aria-label={`Remove inspiration image ${index + 1}`}
                    className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-stone-950/75 hover:bg-stone-950 text-white flex items-center justify-center transition-colors"
                  >
                    <X className="h-3.5 w-3.5 stroke-[2]" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {inspirationImages.length < MAX_INSPIRATION_IMAGES && (
            <div
              onClick={() => !isUploadingImages && inspirationInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!isUploadingImages) setIsDraggingImages(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingImages(false);
              }}
              onDrop={handleInspirationDrop}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isUploadingImages) {
                  e.preventDefault();
                  inspirationInputRef.current?.click();
                }
              }}
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
                isDraggingImages
                  ? 'border-rose-800 bg-rose-50/70'
                  : 'border-rose-200/80 bg-white hover:border-rose-400 hover:bg-rose-50/30'
              } ${isUploadingImages ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <input
                ref={inspirationInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleInspirationInputChange}
                disabled={isUploadingImages}
                className="hidden"
              />
              <div className="flex flex-col items-center gap-1.5">
                {isUploadingImages ? (
                  <Loader2 className="h-5 w-5 text-rose-800 animate-spin" />
                ) : (
                  <Upload className="h-5 w-5 text-rose-800/80 stroke-[1.5]" />
                )}
                <p className="text-xs font-medium text-stone-700">
                  {isUploadingImages
                    ? 'Uploading inspiration image...'
                    : 'Click or drag & drop inspiration images'}
                </p>
                <p className="text-[11px] text-stone-400">
                  JPEG, PNG, or WebP up to 5MB each · Up to {MAX_INSPIRATION_IMAGES} images
                </p>
              </div>
            </div>
          )}

          {form.formState.errors.inspirationImages && (
            <p className="text-xs text-rose-700">
              {form.formState.errors.inspirationImages.message}
            </p>
          )}
        </div>
      </div>

      <div className="pt-4 flex justify-between items-center gap-4">
        <button
          type="button"
          onClick={onBack}
          className="h-12 sm:h-14 px-6 sm:px-8 rounded-full border border-rose-300/80 hover:bg-rose-50 text-stone-700 font-medium text-sm transition-colors inline-flex items-center justify-center gap-2"
        >
          <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
          <span>Back</span>
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!isContactComplete}
          className="h-12 sm:h-14 px-8 sm:px-10 rounded-full bg-rose-900 hover:bg-rose-950 disabled:opacity-50 disabled:pointer-events-none text-white font-medium text-sm sm:text-base tracking-normal shadow-[0_4px_16px_rgba(76,5,25,0.2)] hover:shadow-[0_6px_24px_rgba(76,5,25,0.32)] border border-rose-800/80 transition-all duration-200 inline-flex items-center justify-center"
        >
          <span>Continue to Deposit Review</span>
        </button>
      </div>
    </div>
  );
}

// Step 4: Reservation Downpayment & Confirmation
function BookingStep4({
  selectedServices,
  serviceDetails,
  appointmentDate,
  startTime,
  endTime,
  totalPrice,
  totalDuration,
  downpayment,
  paymentMethod,
  setPaymentMethod,
  paymentReference,
  setPaymentReference,
  receiptFile,
  setReceiptFile,
  receiptPreview,
  setReceiptPreview,
  redeemLoyaltyReward,
  setRedeemLoyaltyReward,
  hasRewardAvailable,
  stampCount,
  form,
  onBack,
  onSubmit,
  isSubmitting,
}: {
  selectedServices: { serviceId: string; variantId?: string; quantity: number }[];
  serviceDetails: ServiceDto[];
  appointmentDate: string;
  startTime: string;
  endTime: string;
  totalPrice: number;
  totalDuration: number;
  downpayment: number;
  paymentMethod: 'GCASH' | 'MAYA' | 'CASH';
  setPaymentMethod: React.Dispatch<React.SetStateAction<'GCASH' | 'MAYA' | 'CASH'>>;
  paymentReference: string;
  setPaymentReference: React.Dispatch<React.SetStateAction<string>>;
  receiptFile: File | null;
  setReceiptFile: React.Dispatch<React.SetStateAction<File | null>>;
  receiptPreview: string | null;
  setReceiptPreview: React.Dispatch<React.SetStateAction<string | null>>;
  redeemLoyaltyReward: boolean;
  setRedeemLoyaltyReward: React.Dispatch<React.SetStateAction<boolean>>;
  hasRewardAvailable: boolean;
  stampCount: number;
  form: UseFormReturn<BookingStep4Input>;
  onBack: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}) {
  const isConfirmed = form.watch('confirmed');
  const isZeroDownpayment = redeemLoyaltyReward && downpayment === 0;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-rose-800/80 block">
          Step 04
        </span>
        <h2 className="text-2xl font-serif font-normal text-stone-900">
          Reservation downpayment & verification
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 font-normal">
          Submit your downpayment details to lock in your private studio appointment slot
        </p>
      </div>

      {/* Loyalty Reward Voucher Card */}
      {hasRewardAvailable && (
        <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Tag className="h-5 w-5 text-rose-700 mt-0.5 flex-shrink-0 stroke-[1.5]" />
            <div className="space-y-0.5">
              <h4 className="font-serif font-medium text-sm text-stone-900">
                Studio Loyalty Reward Available ({stampCount} stamps)
              </h4>
              <p className="text-xs text-stone-600 font-normal">
                You have earned 9 stamps on your digital loyalty card. Redeem a complimentary nail set on this visit.
              </p>
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-stone-900 bg-white px-4 py-2 rounded-full border border-rose-200/80 shadow-xs self-start sm:self-auto">
            <input
              type="checkbox"
              checked={redeemLoyaltyReward}
              onChange={(e) => setRedeemLoyaltyReward(e.target.checked)}
              className="rounded-full border-rose-300 text-rose-900 focus:ring-rose-800/30 h-4 w-4"
            />
            <span>Redeem free nail set</span>
          </label>
        </div>
      )}

      {/* Downpayment Method Selection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-medium text-stone-800">
            Payment Method for Reservation Fee
          </label>
          <span className="font-serif font-semibold text-xs tabular-nums text-rose-950">
            Deposit: {formatPrice(downpayment)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* GCash */}
          <button
            type="button"
            onClick={() => setPaymentMethod('GCASH')}
            className={`rounded-2xl border p-4 text-left transition-all duration-150 ${
              paymentMethod === 'GCASH'
                ? 'border-rose-900 bg-rose-50/50 ring-1 ring-rose-900/30'
                : 'border-rose-200/80 bg-white hover:border-rose-300'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-serif font-medium text-sm text-stone-900">
                GCash
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200/80">
                Recommended
              </span>
            </div>
            <p className="text-[11px] text-stone-600 font-normal">
              Scan studio QR or transfer via mobile
            </p>
          </button>

          {/* Maya */}
          <button
            type="button"
            onClick={() => setPaymentMethod('MAYA')}
            className={`rounded-2xl border p-4 text-left transition-all duration-150 ${
              paymentMethod === 'MAYA'
                ? 'border-rose-900 bg-rose-50/50 ring-1 ring-rose-900/30'
                : 'border-rose-200/80 bg-white hover:border-rose-300'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-serif font-medium text-sm text-stone-900">
                Maya
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200/80">
                QR Ph
              </span>
            </div>
            <p className="text-[11px] text-stone-600 font-normal">
              Scan Maya QR or transfer via mobile
            </p>
          </button>
        </div>
      </div>

      {/* QR Code Presentation */}
      {(paymentMethod === 'GCASH' || paymentMethod === 'MAYA') && !isZeroDownpayment && (
        <div className="space-y-5">
          <PaymentQRCode method={paymentMethod} amount={downpayment} />

          {/* Reference Number Field */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-stone-800">
              {paymentMethod === 'GCASH' ? 'GCash' : 'Maya'} Reference Number <span className="text-rose-700">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                <FileText className="h-4 w-4 stroke-[1.5]" />
              </div>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. 1002 9384 1928"
                className="w-full pl-10 pr-4 h-12 rounded-xl border border-rose-200/80 bg-white text-stone-900 font-mono text-sm tabular-nums focus:outline-none focus:ring-1 focus:ring-rose-800/30 focus:border-rose-800/40 shadow-xs"
                required
              />
            </div>
            <p className="text-[11px] text-stone-500 font-normal">
              Enter the transaction reference number from your GCash or Maya confirmation SMS or receipt
            </p>
          </div>
        </div>
      )}

      {/* Loyalty Reward Redeemed - No Payment Required */}
      {(paymentMethod === 'GCASH' || paymentMethod === 'MAYA') && isZeroDownpayment && (
        <div className="space-y-4 p-5 rounded-2xl border border-emerald-200/80 bg-emerald-50/50">
          <div className="flex items-start gap-3">
            <Gift className="h-5 w-5 text-emerald-700 mt-0.5 flex-shrink-0 stroke-[1.5]" />
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-emerald-900">
                Loyalty reward redeemed — no reservation deposit required
              </p>
              <p className="text-xs text-emerald-700 font-normal">
                Your complimentary service covers the downpayment. No GCash or Maya reference needed.
              </p>
            </div>
          </div>
        </div>
      )}

          {/* Structured Atelier Receipt Card */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-stone-800 font-sans">
              Payment Receipt Screenshot <span className="text-rose-700">*</span>
            </label>
            {!receiptPreview ? (
              <label className="rounded-2xl border border-rose-200/80 hover:border-rose-400 p-6 flex flex-col items-center justify-center cursor-pointer transition-colors bg-[#FFF0F3] shadow-xs">
                <div className="rounded-xl border border-rose-200/80 bg-rose-50/80 p-3 text-rose-800 mb-2">
                  <Upload className="h-5 w-5 stroke-[1.5]" />
                </div>
                <span className="text-xs font-medium text-stone-800 font-sans">
                  Upload transaction receipt screenshot
                </span>
                <span className="text-[11px] text-stone-500 mt-0.5 font-sans">
                  JPG or PNG, maximum 5MB
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 5 * 1024 * 1024) {
                      toast.error('Receipt file size exceeds the 5MB limit');
                      return;
                    }
                    if (file.type !== 'image/jpeg' && file.type !== 'image/png') {
                      toast.error('Only JPG and PNG receipt images are allowed');
                      return;
                    }
                    setReceiptFile(file);
                    const objectUrl = URL.createObjectURL(file);
                    setReceiptPreview(objectUrl);
                  }}
                />
              </label>
            ) : (
              <div className="flex items-center gap-4 p-4 sm:p-5 rounded-2xl border border-rose-200/80 bg-[#FFF0F3] shadow-xs">
                <div className="relative h-20 w-20 sm:h-24 sm:w-24 flex-shrink-0 overflow-hidden rounded-xl border border-rose-200/80 bg-stone-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={receiptPreview}
                    alt="Payment receipt preview"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 font-sans">
                  <p className="text-xs sm:text-sm font-medium text-stone-900 truncate">
                    {receiptFile?.name || 'receipt-attachment.jpg'}
                  </p>
                  <p className="text-[11px] text-rose-800 flex items-center gap-1 mt-1 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 text-rose-600 stroke-[1.5]" />
                    Receipt attached for manual verification by Atasha
                  </p>
                  <div className="mt-2.5 flex items-center space-x-3 text-xs">
                    <label className="font-medium text-rose-900 hover:underline cursor-pointer">
                      Replace receipt
                      <input
                        type="file"
                        accept="image/jpeg,image/png"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 5 * 1024 * 1024) {
                            toast.error('Receipt file size exceeds the 5MB limit');
                            return;
                          }
                          if (file.type !== 'image/jpeg' && file.type !== 'image/png') {
                            toast.error('Only JPG and PNG receipt images are allowed');
                            return;
                          }
                          setReceiptFile(file);
                          const objectUrl = URL.createObjectURL(file);
                          setReceiptPreview(objectUrl);
                        }}
                      />
                    </label>
                    <span className="text-stone-300">•</span>
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptFile(null);
                        setReceiptPreview(null);
                      }}
                      className="font-medium text-stone-500 hover:text-rose-900:text-rose-300 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReceiptFile(null);
                    setReceiptPreview(null);
                  }}
                  className="p-1.5 rounded-full text-stone-400 hover:bg-rose-50:bg-stone-800 hover:text-stone-700:text-stone-200 transition-colors"
                  aria-label="Remove receipt attachment"
                >
                  <X className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>
            )}
          </div>

      {/* Confirmation Agreement */}
      <div className="space-y-5 pt-2">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            {...form.register('confirmed')}
            className="mt-1 h-4 w-4 rounded-md border-rose-300 text-rose-900 focus:ring-rose-800/30"
            required
          />
          <span className="text-xs text-stone-600 leading-relaxed font-normal">
            I confirm my appointment details and agree that a reservation downpayment of {formatPrice(downpayment)} secures this private session, subject to manual review and confirmation by Atasha.
          </span>
        </label>

        <div className="flex justify-between items-center gap-4 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="h-12 sm:h-14 px-6 sm:px-8 rounded-full border border-rose-300/80 hover:bg-rose-50 text-stone-700 font-medium text-sm transition-colors inline-flex items-center justify-center gap-2"
          >
            <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting || !isConfirmed || !receiptFile}
            className="h-12 sm:h-14 px-8 sm:px-10 rounded-full bg-rose-900 hover:bg-rose-950 disabled:opacity-50 disabled:pointer-events-none text-white font-medium text-sm sm:text-base tracking-normal shadow-[0_4px_16px_rgba(76,5,25,0.2)] hover:shadow-[0_6px_24px_rgba(76,5,25,0.32)] border border-rose-800/80 transition-all duration-200 inline-flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin stroke-[1.5]" />
                Submitting reservation...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Check className="h-4 w-4 stroke-[2]" />
                <span>Submit Reservation</span>
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default BookingForm;
