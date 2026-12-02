import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, isValid } from 'date-fns';

/**
 * PURPOSE: Merges Tailwind CSS class names and resolves conflicting utility classes.
 * PARAMS: inputs (ClassValue[]) - Class values, arrays, or conditional objects accepted by clsx.
 * RETURNS: string - Merged class name string.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls clsx and twMerge; called across UI components.
 * GOTCHAS: None.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * PURPOSE: Formats a monetary amount in centavos as a Philippine Peso currency string.
 * PARAMS: centavos (number) - Price in centavos (100 centavos = 1 PHP).
 * RETURNS: string - Formatted price string prefixed with '₱' and two decimal places.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by service, booking, and report components.
 * GOTCHAS: Assumes centavos is a finite number; negative values produce '₱-X.XX'.
 */
export function formatPrice(centavos: number): string {
  return `₱${(centavos / 100).toFixed(2)}`;
}

/**
 * PURPOSE: Formats an ISO date string into a long human-readable Philippine English date.
 * PARAMS: dateString (string) - ISO 8601 date string; options (Intl.DateTimeFormatOptions, optional) - Overrides for default formatting.
 * RETURNS: string - Formatted date string, or 'Invalid date' if parsing fails.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls date-fns parseISO and isValid.
 * GOTCHAS: Returns 'Invalid date' silently on invalid input or thrown exceptions.
 */
export function formatDate(dateString: string, options?: Intl.DateTimeFormatOptions): string {
  try {
    const date = parseISO(dateString);
    if (!isValid(date)) return 'Invalid date';
    return date.toLocaleDateString('en-PH', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      ...options,
    });
  } catch {
    return 'Invalid date';
  }
}

/**
 * PURPOSE: Formats an ISO date string into a short Philippine English date (e.g., "Dec 2, 2026").
 * PARAMS: dateString (string) - ISO 8601 date string.
 * RETURNS: string - Short formatted date string, or 'Invalid date' if parsing fails.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls parseISO and isValid; called by formatDateTime and formatRelativeTime.
 * GOTCHAS: Returns 'Invalid date' silently on invalid input or thrown exceptions.
 */
export function formatDateShort(dateString: string): string {
  try {
    const date = parseISO(dateString);
    if (!isValid(date)) return 'Invalid date';
    return date.toLocaleDateString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Invalid date';
  }
}

/**
 * PURPOSE: Converts a 24-hour "HH:mm" time string into a 12-hour "h:mm AM/PM" string.
 * PARAMS: timeString (string) - Time string in "HH:mm" format.
 * RETURNS: string - 12-hour formatted time string, or the original string if parsing fails.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by formatDateTime and booking/availability components.
 * GOTCHAS: Expects exactly two colon-separated parts; returns input unchanged on malformed strings.
 */
export function formatTime(timeString: string): string {
  try {
    const parts = timeString.split(':');
    if (parts.length !== 2) return timeString;
    const hour = parseInt(parts[0], 10);
    const minutes = parts[1];
    if (isNaN(hour) || !minutes) return timeString;
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  } catch {
    return timeString;
  }
}

/**
 * PURPOSE: Combines a date string and time string into a single readable date-time string.
 * PARAMS: dateString (string) - ISO date string; timeString (string) - Time string in "HH:mm" format.
 * RETURNS: string - Combined string in the form "<short date> at <12-hour time>".
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls formatDateShort and formatTime.
 * GOTCHAS: None.
 */
export function formatDateTime(dateString: string, timeString: string): string {
  return `${formatDateShort(dateString)} at ${formatTime(timeString)}`;
}

/**
 * PURPOSE: Extracts and formats the time portion of an ISO timestamp into 12-hour "h:mm AM/PM" format.
 * PARAMS: dateString (string) - ISO 8601 date-time string.
 * RETURNS: string - 12-hour formatted time string, or empty string if parsing fails.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls parseISO, isValid, and formatTime.
 * GOTCHAS: Returns '' silently on invalid input.
 */
export function formatTimestampTime(dateString: string): string {
  try {
    const date = parseISO(dateString);
    if (!isValid(date)) return '';
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return formatTime(`${hours}:${minutes}`);
  } catch {
    return '';
  }
}

/**
 * PURPOSE: Formats a user or card UUID into a prefixed 8-character loyalty member card ID.
 * PARAMS: id (string) - Raw identifier string.
 * RETURNS: string - Formatted ID as "PNA-XXXXXXXX", or empty string if id is falsy.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by loyalty card components.
 * GOTCHAS: Strips non-alphanumeric characters and truncates to 8 characters.
 */
export function formatMemberCardId(id: string): string {
  if (!id) return '';
  const clean = id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `PNA-${clean.slice(0, 8)}`;
}

/**
 * PURPOSE: Maps a booking status string to Tailwind CSS background and text color classes.
 * PARAMS: status (string) - Booking status (PENDING, CONFIRMED, COMPLETED, CANCELLED, NO_SHOW).
 * RETURNS: string - Tailwind CSS class string for badge styling.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by booking status badges and tables.
 * GOTCHAS: Unknown statuses fall back to gray styling.
 */
export function getStatusColor(status: string): string {
  switch (status) {
    case 'PENDING':
      return 'bg-yellow-100 text-yellow-800';
    case 'CONFIRMED':
      return 'bg-blue-100 text-blue-800';
    case 'COMPLETED':
      return 'bg-green-100 text-green-800';
    case 'CANCELLED':
      return 'bg-red-100 text-red-800';
    case 'NO_SHOW':
      return 'bg-gray-100 text-gray-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

/**
 * PURPOSE: Converts an uppercase snake_case status string into Title Case words.
 * PARAMS: status (string) - Raw status string (e.g., "NO_SHOW").
 * RETURNS: string - Human-readable label (e.g., "No Show").
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by booking status displays.
 * GOTCHAS: None.
 */
export function getStatusLabel(status: string): string {
  return status
    .toLowerCase()
    .replace(/_/g, ' ')
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * PURPOSE: Maps a service or gallery category string to Tailwind CSS badge color classes.
 * PARAMS: category (string) - Category key (GEL, EXTENSION, PEDICURE, ADDON, NAIL_ART).
 * RETURNS: string - Tailwind CSS class string.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by service and gallery category badges.
 * GOTCHAS: Unknown categories fall back to gray styling.
 */
export function getCategoryColor(category: string): string {
  switch (category) {
    case 'GEL':
      return 'bg-rose-100 text-rose-800';
    case 'EXTENSION':
      return 'bg-pink-100 text-pink-800';
    case 'PEDICURE':
      return 'bg-teal-100 text-teal-800';
    case 'ADDON':
      return 'bg-orange-100 text-orange-800';
    case 'NAIL_ART':
      return 'bg-rose-100 text-rose-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

/**
 * PURPOSE: Maps a service variant enum value to its display label.
 * PARAMS: variant (string) - Variant key (SMALL, MEDIUM, LONG).
 * RETURNS: string - Display label ("Short", "Medium", "Long") or the original string if unknown.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by service and booking UI components.
 * GOTCHAS: None.
 */
export function getVariantLabel(variant: string): string {
  switch (variant) {
    case 'SMALL':
      return 'Short';
    case 'MEDIUM':
      return 'Medium';
    case 'LONG':
      return 'Long';
    default:
      return variant;
  }
}

/**
 * PURPOSE: Converts a string into a URL-safe lowercase hyphenated slug.
 * PARAMS: text (string) - Input text to slugify.
 * RETURNS: string - Lowercase slug with non-word characters removed and spaces replaced by hyphens.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: None observed in frontend; utility helper.
 * GOTCHAS: Strips all non-ASCII word characters.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * PURPOSE: Truncates a string to a maximum length and appends "..." if exceeded.
 * PARAMS: text (string) - Input text; length (number) - Maximum character count before truncation.
 * RETURNS: string - Original text if within limit, or trimmed substring with "..." appended.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Utility helper.
 * GOTCHAS: None.
 */
export function truncate(text: string, length: number): string {
  if (text.length <= length) return text;
  return text.slice(0, length).trim() + '...';
}

/**
 * PURPOSE: Generates a random UUID v4 string using the Web Crypto API.
 * PARAMS: None.
 * RETURNS: string - UUID v4 string.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls crypto.randomUUID().
 * GOTCHAS: Requires a secure context or Node/browser environment with crypto.randomUUID.
 */
export function generateId(): string {
  return crypto.randomUUID();
}

/**
 * PURPOSE: Wraps a function so it only executes after `wait` ms have elapsed since the last call.
 * PARAMS: func (T) - Function to debounce; wait (number) - Delay in milliseconds.
 * RETURNS: Debounced function with a `.cancel()` method to clear any pending timer.
 * SIDE EFFECTS: Manages an internal setTimeout timer.
 * CALLED BY / CALLS: Utility helper.
 * GOTCHAS: Return value of `func` is discarded.
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): { (...args: Parameters<T>): void; cancel: () => void } {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  const debounced = (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
  debounced.cancel = () => {
    if (timeout) clearTimeout(timeout);
    timeout = null;
  };
  return debounced;
}

/**
 * PURPOSE: Extracts up to two uppercase initials from a person's full name.
 * PARAMS: name (string) - Full name string.
 * RETURNS: string - Up to 2 uppercase characters representing initials.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by Avatar and profile components.
 * GOTCHAS: Returns empty string for whitespace-only input.
 */
export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/**
 * PURPOSE: Checks whether an ISO date string corresponds to today's date in Asia/Manila timezone.
 * PARAMS: dateString (string) - ISO 8601 date string.
 * RETURNS: boolean - True if the date matches today in Manila; false if invalid or not today.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls date-fns parseISO and isValid.
 * GOTCHAS: None.
 */
export function isToday(dateString: string): boolean {
  const today = new Date();
  const manilaToday = new Date(today.toLocaleString('en-US', { timeZone: 'Asia/Manila' }));
  const date = parseISO(dateString);
  if (!isValid(date)) return false;
  return date.toDateString() === manilaToday.toDateString();
}

/**
 * PURPOSE: Checks whether an ISO date string is strictly before today (00:00:00) in Asia/Manila timezone.
 * PARAMS: dateString (string) - ISO 8601 date string.
 * RETURNS: boolean - True if the date is in the past; false if today, future, or invalid.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls date-fns parseISO and isValid.
 * GOTCHAS: None.
 */
export function isPast(dateString: string): boolean {
  const today = new Date();
  const manilaToday = new Date(today.toLocaleString('en-US', { timeZone: 'Asia/Manila' }));
  manilaToday.setHours(0, 0, 0, 0);
  const date = parseISO(dateString);
  if (!isValid(date)) return false;
  return date < manilaToday;
}

/**
 * PURPOSE: Returns a new Date shifted by a given number of days without mutating the input Date.
 * PARAMS: date (Date) - Base date; days (number) - Number of days to add (can be negative).
 * RETURNS: Date - New Date instance.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Utility helper.
 * GOTCHAS: None.
 */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * PURPOSE: Returns the number of days in a given month and year.
 * PARAMS: year (number) - Full year; month (number) - Zero-indexed month (0 = January, 11 = December).
 * RETURNS: number - Total days in that month (28-31).
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by calendar/availability components.
 * GOTCHAS: `month` is 0-indexed, matching JS Date conventions.
 */
export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/**
 * PURPOSE: Returns the day-of-week index for the first day of a given month.
 * PARAMS: year (number) - Full year; month (number) - Zero-indexed month (0 = January, 11 = December).
 * RETURNS: number - Day of week (0 = Sunday, 6 = Saturday).
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Called by calendar/availability components.
 * GOTCHAS: `month` is 0-indexed, matching JS Date conventions.
 */
export function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay(); // 0 = Sunday
}

/**
 * Parses a Manila date/time string into a UTC Date object.
 * Manila is UTC+8 with no DST.
 * Handles both "YYYY-MM-DD" and ISO UTC timestamp formats for appointmentDate.
 * @param appointmentDate - Date string in Manila time (e.g., "2025-12-25") or ISO string
 * @param startTime - Time string in HH:mm format (e.g., "10:00") in Manila time
 * @returns UTC Date object representing the appointment instant
 * @throws Error if inputs are invalid
 */
function parseManilaDateTime(appointmentDate: string, startTime: string): Date {
  const timeParts = startTime.split(':').map(Number);
  if (timeParts.length !== 2 || timeParts.some(isNaN)) {
    throw new Error(`Invalid startTime format: ${startTime}`);
  }
  const [hours, minutes] = timeParts;

  // Handle both "YYYY-MM-DD" and ISO timestamp formats
  let datePart = appointmentDate;
  if (appointmentDate.includes('T')) {
    // ISO timestamp - extract date part in Manila timezone
    const date = new Date(appointmentDate);
    if (isNaN(date.getTime())) {
      throw new Error(`Invalid appointmentDate format: ${appointmentDate}`);
    }
    // Convert to Manila timezone for date parts
    const manilaDate = new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Manila' }));
    const year = manilaDate.getFullYear();
    const month = manilaDate.getMonth() + 1;
    const day = manilaDate.getDate();
    datePart = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
  }

  const dateParts = datePart.split('-').map(Number);
  if (dateParts.length !== 3 || dateParts.some(isNaN)) {
    throw new Error(`Invalid appointmentDate format: ${appointmentDate}`);
  }
  const [year, month, day] = dateParts;

  // Manila time = UTC+8, so UTC time = Manila time - 8 hours
  return new Date(Date.UTC(year, month - 1, day, hours - 8, minutes, 0, 0));
}

/**
 * Checks if a booking appointment is within 24 hours from now in Manila timezone (UTC+8).
 * Manila does not observe DST, so offset is always +8 hours.
 * @param appointmentDate - Date string in Manila time (e.g., "2025-12-25") or ISO string
 * @param startTime - Time string in HH:mm format (e.g., "10:00") in Manila time
 * @returns true if the appointment is within 24 hours (excluding past appointments)
 */
export function isWithin24HoursManila(appointmentDate: string, startTime: string): boolean {
  try {
    const appointmentDateObj = parseManilaDateTime(appointmentDate, startTime);
    const now = new Date();
    const diffMs = appointmentDateObj.getTime() - now.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);
    return diffHours <= 24 && diffHours > 0;
  } catch {
    return false;
  }
}

/**
 * Checks if a booking appointment is in the past in Manila timezone.
 * @param appointmentDate - Date string in Manila time (e.g., "2025-12-25") or ISO string
 * @param startTime - Time string in HH:mm format (e.g., "10:00") in Manila time
 */
export function isPastManila(appointmentDate: string, startTime: string): boolean {
  try {
    const appointmentDateObj = parseManilaDateTime(appointmentDate, startTime);
    const now = new Date();
    return appointmentDateObj < now;
  } catch {
    return false;
  }
}

/**
 * Computes today's date string in Manila timezone (YYYY-MM-DD).
 */
export function getManilaTodayString(): string {
  const now = new Date();
  return now.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
}

/**
 * Computes a max date string in Manila timezone (YYYY-MM-DD) for booking limits.
 */
export function getManilaMaxDateString(daysAhead: number = 90): string {
  const now = new Date();
  const manilaNow = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Manila' }));
  manilaNow.setDate(manilaNow.getDate() + daysAhead);
  return manilaNow.toISOString().split('T')[0];
}

/**
 * Calculates end time from start time and duration in minutes.
 * Does NOT wrap around midnight (returns time that may exceed 23:59 to indicate next day).
 * @param startTime - Time string in HH:mm format
 * @param durationMinutes - Duration in minutes
 * @returns End time string in HH:mm format (hours may exceed 23)
 */
export function calculateEndTime(startTime: string, durationMinutes: number): string {
  const [hours, minutes] = startTime.split(':').map(Number);
  if (isNaN(hours) || isNaN(minutes)) return startTime;
  const totalMinutes = hours * 60 + minutes + durationMinutes;
  const endHours = Math.floor(totalMinutes / 60);
  const endMins = totalMinutes % 60;
  return `${endHours.toString().padStart(2, '0')}:${endMins.toString().padStart(2, '0')}`;
}

/**
 * Validates that a redirect URL is safe (same-origin, no protocol, no backslashes).
 * Prevents open redirect vulnerabilities.
 * @param redirectTo - The redirect URL to validate
 * @returns true if the redirect is safe, false otherwise
 */
export function isSafeRedirect(redirectTo: string): boolean {
  return redirectTo.startsWith('/') && !redirectTo.startsWith('//') && !redirectTo.startsWith('/\\');
}

/**
 * Validates that an image URL is safe for rendering.
 * Only allows https URLs and data URLs (for previews).
 * @param url - The URL to validate
 * @returns true if the URL is safe for image rendering
 */
export function isSafeImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'data:';
  } catch {
    return false;
  }
}

/**
 * Validates that an external URL is safe for navigation.
 * Only allows https URLs.
 * @param url - The URL to validate
 * @returns true if the URL is safe for external navigation
 */
export function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Formats a date string as a relative time (e.g., "2 hours ago", "3 days ago").
 * @param dateString - ISO date string
 * @returns Relative time string
 */
export function formatRelativeTime(dateString: string): string {
  try {
    const date = parseISO(dateString);
    if (!isValid(date)) return 'Unknown time';
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatDateShort(dateString);
  } catch {
    return 'Unknown time';
  }
}