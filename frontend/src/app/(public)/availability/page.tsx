'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useQuery } from '@/hooks/useApi';
import { availabilityApi } from '@/lib/api';
import { AvailabilityDto, AvailabilitySlotDto } from '@/types';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui';
import { Badge } from '@/components/ui/Badge';
import { formatTime, isPast, getManilaTodayString, cn, calculateEndTime } from '@/lib/utils';

/**
 * PURPOSE: Public availability calendar page showing open time slots for selected dates.
 * PARAMS: None.
 * RETURNS: JSX.Element - Availability page.
 * SIDE EFFECTS: Fetches available slots via availabilityApi.getSlots().
 * CALLED BY / CALLS: Calls availabilityApi.getSlots and formatTime; Next.js route `/availability`.
 * GOTCHAS: None.
 */
export default function AvailabilityPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [timeSlots, setTimeSlots] = useState<AvailabilitySlotDto[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);

  const { data: availabilityData, isLoading } = useQuery(
    () => availabilityApi.getAvailable(true),
    { enabled: true }
  );

  const { data: weeklyScheduleData, isLoading: isLoadingWeekly } = useQuery(
    () => availabilityApi.getWeeklySchedule(),
    { enabled: true }
  );

  const availabilities = availabilityData?.data || [];
  const weeklySchedule = weeklyScheduleData?.data || [];
  const scheduleLoaded = !isLoading && !isLoadingWeekly;

  // Generate calendar days
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getAvailabilityForDate = (date: Date): AvailabilityDto | undefined => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return availabilities.find((a) => a.date.split('T')[0] === dateStr);
  };

  const isDateAvailable = (date: Date): boolean => {
    const avail = getAvailabilityForDate(date);
    if (avail) return avail.isAvailable;
    const weeklyDay = weeklySchedule.find((s) => s.dayOfWeek === date.getDay());
    return weeklyDay ? weeklyDay.isOpen : false;
  };

  const hasAvailabilityData = (date: Date): boolean => {
    const dateStr = format(date, 'yyyy-MM-dd');
    if (availabilities.some((a) => a.date.split('T')[0] === dateStr)) return true;
    return weeklySchedule.some((s) => s.dayOfWeek === date.getDay());
  };

  const isDateClosed = (date: Date): boolean => {
    const avail = getAvailabilityForDate(date);
    if (avail) return !avail.isAvailable;
    const weeklyDay = weeklySchedule.find((s) => s.dayOfWeek === date.getDay());
    if (weeklyDay) return !weeklyDay.isOpen;
    return scheduleLoaded;
  };

  // Fetch available slots from backend when selected date changes
  useEffect(() => {
    if (selectedDate && !isDateClosed(selectedDate)) {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      setIsLoadingSlots(true);
      availabilityApi.getSlots(dateStr)
        .then((response) => {
          setTimeSlots(response.data || []);
        })
        .catch(() => {
          setTimeSlots([]);
        })
        .finally(() => {
          setIsLoadingSlots(false);
        });
    } else {
      setTimeSlots([]);
      setIsLoadingSlots(false);
    }
  }, [selectedDate, availabilityData, weeklyScheduleData]);

  const handleDateClick = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    if (isPast(dateStr) || isDateClosed(date)) return;

    setSelectedDate(date);
  };

  const openTimeSlots = timeSlots.filter((slot) => slot.available);

  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));

  return (
    <div className="w-full flex-1 bg-[#FFF0F3] text-stone-900 py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {/* Header */}
        <div className="mb-12 max-w-3xl mx-auto text-center">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-normal tracking-tight text-stone-900 leading-[1.08]">
            Studio Appointment Availability
          </h1>
          <p className="mt-4 text-sm sm:text-base text-stone-600 max-w-2xl mx-auto font-normal leading-relaxed">
            Appointments at Pretty Nails by Atasha are exclusive, private 1-on-1 sessions. Select an available date to view 30-minute booking windows. Downpayment verification via GCash or Maya guarantees your reservation.
          </p>
        </div>

        {/* Side-by-Side View: Calendar on left, Available slots on right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Month Calendar */}
          <Card className="lg:col-span-7 rounded-2xl border border-rose-200/80 bg-white/90 shadow-card">
            <CardContent className="p-6 sm:p-8">
              {/* Month Stepper */}
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-rose-100/60">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={prevMonth}
                  aria-label="Previous month"
                  className="h-10 w-10 rounded-full border-rose-200/80 hover:bg-rose-50 text-stone-700"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                </Button>
                <h2 className="text-lg sm:text-xl font-serif font-medium text-stone-900 tabular-nums">
                  {format(currentMonth, 'MMMM yyyy')}
                </h2>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={nextMonth}
                  aria-label="Next month"
                  className="h-10 w-10 rounded-full border-rose-200/80 hover:bg-rose-50 text-stone-700"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-1.5 mb-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                  <div
                    key={day}
                    className="text-center text-[11px] font-medium uppercase tracking-wider text-rose-800/80 py-2"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Days */}
              <div className="grid grid-cols-7 gap-1.5 min-h-[300px]">
                {days.map((day) => {
                  const isCurrentMonthDay = isSameMonth(day, currentMonth);
                  const isSelected = !!(selectedDate && isSameDay(day, selectedDate));
                  const dateStr = format(day, 'yyyy-MM-dd');
                  const manilaTodayStr = getManilaTodayString();
                  const today = dateStr === manilaTodayStr;
                  const past = isPast(dateStr);
                  const available = isDateAvailable(day);
                  const hasData = hasAvailabilityData(day);
                  const closed = isCurrentMonthDay && !past && isDateClosed(day);

                  return (
                    <button
                      key={day.toISOString()}
                      type="button"
                      onClick={() => !past && !closed && handleDateClick(day)}
                      disabled={past || !isCurrentMonthDay || closed}
                      className={cn(
                        'h-12 sm:h-14 w-full rounded-xl flex flex-col items-center justify-center text-xs sm:text-sm relative transition-all duration-150 select-none border',
                        !isCurrentMonthDay && 'text-stone-300/30 border-transparent pointer-events-none',
                        isCurrentMonthDay && past && 'text-stone-300 opacity-40 border-transparent cursor-not-allowed pointer-events-none',
                        isCurrentMonthDay && !past && !isSelected && available && 'border-rose-200/70 text-stone-900 hover:bg-rose-50 cursor-pointer font-medium hover:border-rose-300',
                        closed && !isSelected && 'border-stone-200/70 text-stone-400 bg-stone-100/80 cursor-not-allowed',
                        isCurrentMonthDay && !past && !isSelected && !available && !closed && hasData && 'border-stone-100/40 text-stone-400 bg-stone-50/40 cursor-not-allowed',
                        isCurrentMonthDay && !past && !isSelected && !hasData && !closed && 'border-stone-100/60 text-stone-400 bg-stone-50/40 cursor-wait',
                        today && !isSelected && 'ring-1 ring-rose-500/60 font-semibold',
                        isSelected && 'bg-rose-900 border-rose-900 text-white font-semibold shadow-xs'
                      )}
                      aria-label={
                        closed
                          ? `${format(day, 'EEEE, MMMM d, yyyy')} — Closed`
                          : format(day, 'EEEE, MMMM d, yyyy')
                      }
                      aria-selected={isSelected}
                      aria-disabled={past || closed}
                    >
                      <span className="tabular-nums relative z-10">{format(day, 'd')}</span>
                      {closed ? (
                        <span
                          className={cn(
                            'text-[9px] font-medium uppercase tracking-tight leading-none mt-0.5',
                            isSelected ? 'text-rose-100' : 'text-stone-400'
                          )}
                        >
                          Closed
                        </span>
                      ) : (
                        isCurrentMonthDay && hasData && !past && (
                          <span
                            className={cn(
                              'absolute bottom-1.5 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full',
                              isSelected ? 'bg-white' : available ? 'bg-rose-700' : 'bg-stone-300'
                            )}
                          />
                        )
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="mt-8 pt-5 border-t border-rose-100/60 flex flex-wrap items-center justify-center gap-6 text-xs text-stone-600">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-rose-700" />
                  <span>Available Date</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-stone-300" />
                  <span>Fully Booked</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-stone-400" />
                  <span>Closed</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm ring-1 ring-rose-500" />
                  <span>Today</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Right Column: Available Time Slots */}
          <Card className="lg:col-span-5 rounded-2xl border border-rose-200/80 bg-white/90 shadow-card">
            <CardContent className="p-6 sm:p-8">
              {selectedDate ? (
                <div>
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-rose-100/60">
                    <div>
                      <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-rose-800/80 block">
                        Selected Date
                      </span>
                      <h3 className="text-base sm:text-lg font-serif font-medium text-stone-900 tabular-nums mt-0.5">
                        {format(selectedDate, 'EEEE, MMMM d, yyyy')}
                      </h3>
                    </div>
                    {isPast(format(selectedDate, 'yyyy-MM-dd')) && (
                      <Badge variant="destructive" className="shrink-0">Past date</Badge>
                    )}
                  </div>

                  {isLoadingSlots ? (
                    <div className="text-center py-14 px-4 rounded-2xl border border-rose-200/80 bg-white/80">
                      <div className="flex flex-col items-center gap-3">
                        <Loader2 className="h-8 w-8 animate-spin text-rose-800" strokeWidth={1.5} />
                        <p className="text-xs sm:text-sm text-stone-600">Loading available time slots...</p>
                      </div>
                    </div>
                  ) : isDateClosed(selectedDate) && !isPast(format(selectedDate, 'yyyy-MM-dd')) ? (
                    <div className="text-center py-14 px-4 rounded-2xl border border-stone-200/80 bg-stone-50/70">
                      <h4 className="text-xl font-serif font-normal text-stone-900 mb-2">
                        Closed
                      </h4>
                      <p className="text-xs sm:text-sm text-stone-600 max-w-xs mx-auto leading-relaxed font-sans">
                        The studio is closed on this date. Please choose another date.
                      </p>
                    </div>
                  ) : timeSlots.length === 0 ? (
                    <div className="text-center py-14 px-4 rounded-2xl border border-rose-200/80 bg-white/80">
                      <h4 className="text-xl font-serif font-normal text-stone-900 mb-2">
                        No appointments scheduled for this date
                      </h4>
                      <p className="text-xs sm:text-sm text-stone-600 max-w-xs mx-auto leading-relaxed font-sans">
                        {isPast(format(selectedDate, 'yyyy-MM-dd'))
                          ? 'This date has passed. Please choose a future appointment date from the calendar.'
                          : 'No 30-minute studio windows are open for this date. Please choose another date.'}
                      </p>
                    </div>
                  ) : openTimeSlots.length === 0 ? (
                    <div className="text-center py-14 px-4 rounded-2xl border border-stone-200/80 bg-stone-50/70">
                      <h4 className="text-xl font-serif font-normal text-stone-900 mb-2">
                        Fully Booked
                      </h4>
                      <p className="text-xs sm:text-sm text-stone-600 max-w-xs mx-auto leading-relaxed font-sans">
                        All appointment windows for this date are already reserved. Please choose another date.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-5">
                      <div className="text-xs text-stone-500 mb-3 flex items-center justify-between">
                        <span className="font-medium text-stone-700">Available appointment windows</span>
                        <span className="tabular-nums font-mono text-rose-800 text-xs">
                          {openTimeSlots.length} {openTimeSlots.length === 1 ? 'window' : 'windows'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                        {openTimeSlots.map((slot) => (
                          <Link
                            key={`${slot.startTime}-${slot.endTime}`}
                            href={`/booking?date=${format(selectedDate, 'yyyy-MM-dd')}&time=${slot.startTime}`}
                            className="block group"
                          >
                            <div
                              className="w-full h-12 px-4 rounded-xl border border-rose-200/80 flex items-center justify-between transition-all duration-150 bg-white/80 hover:bg-rose-50 hover:border-rose-300 text-stone-900 cursor-pointer shadow-2xs"
                            >
                              <span className="tabular-nums text-xs sm:text-sm font-medium group-hover:text-rose-900 transition-colors">
                                {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                              </span>
                              <ChevronRight className="h-4 w-4 text-stone-400 group-hover:text-rose-800 transition-colors shrink-0" strokeWidth={1.5} />
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-14 px-4 rounded-2xl border border-rose-200/80 bg-white/60">
                  <h4 className="text-xl font-serif font-normal text-stone-900 mb-2">
                    Select an appointment date
                  </h4>
                  <p className="text-xs sm:text-sm text-stone-600 max-w-xs mx-auto leading-relaxed font-sans">
                    Choose an active day from the calendar to inspect open private 1-on-1 studio time slots.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* CTA Bottom Banner */}
        <div className="mt-14 sm:mt-16 text-center p-8 sm:p-12 rounded-2xl border border-rose-200/80 bg-gradient-to-br from-white via-rose-50/50 to-pink-50/30 shadow-card max-w-3xl mx-auto">

          <h2 className="text-2xl sm:text-3xl font-serif font-normal text-stone-900 tracking-tight">
            Ready to reserve your appointment?
          </h2>
          <p className="mt-3 text-xs sm:text-sm text-stone-600 max-w-md mx-auto leading-relaxed font-normal">
            Choose your service tier and preferred timing. Reservation deposit via GCash or Maya guarantees your exclusive slot.
          </p>
          <div className="mt-6 flex justify-center">
            <Link href="/booking">
              <button
                type="button"
                className="inline-flex items-center justify-center h-14 sm:h-16 px-10 rounded-full bg-rose-900 hover:bg-rose-950 text-white font-medium text-base sm:text-lg tracking-normal shadow-[0_6px_24px_rgba(76,5,25,0.28)] hover:shadow-[0_8px_32px_rgba(76,5,25,0.4)] border border-rose-800/80 transition-all duration-300 hover:scale-[1.01]"
              >
                <span>Reserve Appointment</span>
              </button>
            </Link>
          </div>
          <p className="mt-4 text-xs text-rose-800/70 font-normal tracking-wide">
            Deposit manually reviewed before confirmation
          </p>
        </div>

        {/* Studio Sanctuary Information Block (Relocated Below Reservation CTA) */}
        <div className="mt-8 max-w-3xl mx-auto text-center">
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed font-normal">
            Appointments open from tomorrow up to 30 days ahead. <strong>Free rescheduling is permitted up to 12 hours prior to your slot.</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
