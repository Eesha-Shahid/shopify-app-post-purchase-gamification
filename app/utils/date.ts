import { fromZonedTime, toZonedTime, format } from 'date-fns-tz';

export const toDateTime = (dateStr: string, timeStr: string): Date => {
  const [year, month, day] = dateStr.split("-").map(Number);

  const [time, modifier] = timeStr.split(" ");
  // eslint-disable-next-line prefer-const
  let [hours, minutes] = time.split(":").map(Number);

  if (modifier === "PM" && hours !== 12) {
    hours += 12;
  }
  if (modifier === "AM" && hours === 12) {
    hours = 0;
  }

  return new Date(Date.UTC(year, month - 1, day, hours, minutes, 0, 0));
};

export const formatDateString = (dateTimeStr: string): string => {
  const date = new Date(dateTimeStr);
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  };
  return date.toLocaleDateString("en-GB", options);
};

export const getShopLocalDateTimeStrings = (timeZone: string, date = new Date()) => {
  // Use the same date for both date and time extraction
  const dtfDate = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const dtfTime = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const dateParts = dtfDate.formatToParts(date);
  const timeParts = dtfTime.formatToParts(date);

  const year = dateParts.find(p => p.type === "year")?.value ?? "0000";
  const month = dateParts.find(p => p.type === "month")?.value ?? "01";
  const day = dateParts.find(p => p.type === "day")?.value ?? "01";

  const hours = timeParts.find(p => p.type === "hour")?.value ?? "00";
  const minutes = timeParts.find(p => p.type === "minute")?.value ?? "00";
  const dayPeriod = timeParts.find(p => p.type === "dayPeriod")?.value.toUpperCase() ?? "AM"; // Get AM/PM

  return {
    dateStr: `${year}-${month}-${day}`, // "YYYY-MM-DD"
    timeStr: `${hours}:${minutes} ${dayPeriod}`,     // "HH:MM AM/PM"
  };
}

export const formatDBTime = (
  dbDate: string | null | undefined
): string => {
  if (!dbDate) return "";

  // Remove Z and milliseconds if present
  const cleaned = dbDate.replace(/(\.000Z|Z)$/, "");

  // Split into date and time
  const [datePart, timePart] = cleaned.split(/[T ]/);
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute, second] = (timePart || "00:00:00").split(":").map(Number);

  // Build a local Date — JS will treat this as wall-clock in local TZ
  const localDate = new Date(year, month - 1, day, hour, minute, second);

  // Format as Jan 20 2026 01:38:00 AM
  return localDate.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).replace(",", "");
};

export const areOverlappingDates = (
  currentStart: string,
  currentEnd: string | undefined,
  existingStart: string,
  existingEnd: string | undefined,
): boolean => {
  const newStart = new Date(currentStart).getTime();
  const newEnd = currentEnd ? new Date(currentEnd).getTime() : Number.POSITIVE_INFINITY;
  const oldStart = new Date(existingStart).getTime();
  const oldEnd = existingEnd ? new Date(existingEnd).getTime() : Number.POSITIVE_INFINITY;

  return newStart <= oldEnd && oldStart <= newEnd;
};

export function getMonthDateRange(year: number, month: number) {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0));

  const formatDate = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(
      d.getUTCDate()
    ).padStart(2, "0")}`;

  return {
    startDate: formatDate(start),
    endDate: formatDate(end),
  };
}

export function toUTCDateTime(date: string | null, time: string | null, ianaTimezone: string): string | null {
  if (!date || !time) return null;

  const [timePart, meridiem] = time.split(' ');
  // eslint-disable-next-line prefer-const
  let [hours, minutes] = timePart.split(':').map(Number);

  if (meridiem === 'PM' && hours !== 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;

  const localDateTimeStr = `${date}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;

  // Convert from the given timezone to UTC
  const utcDate = fromZonedTime(localDateTimeStr, ianaTimezone);

  return utcDate.toISOString();
}

export function fromUTCToZoned(utcDate: Date | string | null, ianaTimezone: string): { date: string; time: string } | null {
  if (!utcDate) return null;

  const zonedDate = toZonedTime(new Date(utcDate), ianaTimezone);

  return {
    date: format(zonedDate, 'yyyy-MM-dd', { timeZone: ianaTimezone }),  // "2026-03-31"
    time: format(zonedDate, 'hh:mm aa', { timeZone: ianaTimezone }),    // "12:23 PM"
  };
}