'use client';

import { useEffect, useState } from 'react';
import { availabilityApi } from '@/lib/api';
import { formatTime } from '@/lib/utils';
import type { DayScheduleDto } from '@/types';

/** Studio opening hours for the footer, read from the saved weekly schedule. */
export function FooterHours() {
  const [schedule, setSchedule] = useState<DayScheduleDto[]>([]);

  useEffect(() => {
    availabilityApi
      .getWeeklySchedule()
      .then((response) => setSchedule(response.data || []))
      .catch(() => setSchedule([]));
  }, []);

  const openDays = schedule
    .filter((day) => day.isOpen)
    .sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7));

  if (openDays.length === 0) {
    return <span>See the availability page for hours</span>;
  }

  return (
    <span>
      {openDays.map((day) => (
        <span key={day.dayOfWeek} className="block">
          {day.shortName}: {formatTime(day.startTime)} – {formatTime(day.endTime)}
        </span>
      ))}
    </span>
  );
}
