import { UTCDate } from "@date-fns/utc";
import { format, type FormatOptions } from "date-fns";

export namespace DateFormat {
  // REFACTOR: rename to DATE_ONLY
  export const DATE = "yyyy-MM-dd";
  export const WITH_MINUTES = DATE + " HH:mm";
  export const WITH_SECONDS = WITH_MINUTES + ":ss";
  export const WITH_MILLIS = WITH_SECONDS + ".SSS";
}

/**
 * Like {@link format} but with default format string showing up to minutes only.
 */
export function formatDate(
  date: Date | number | string,
  formatStr?: string,
  options?: FormatOptions & {
    /** Whether to format the date in UTC instead of the local time zone. */
    utc?: boolean;
  },
): string {
  const { utc, ...formatOptions } = options ?? {};
  return format(
    utc ? new UTCDate(date) : date,
    formatStr ?? DateFormat.WITH_MINUTES,
    formatOptions,
  );
}

/**
 * Convert seconds since the Unix epoch, 1970-01-01 00:00 UTC, to a Date, keeping the milliseconds.
 *
 * The Date has no time zone of its own: {@link formatDate} prints it in the local time zone, or in
 * UTC with its `utc` option.
 */
export function epochToDate(epoch: number) {
  // rounded, since e.g. `1.005 * 1000` is 1004.9999999999999, which `Date` truncates to 1004 ms
  return new Date(Math.round(epoch * 1000));
}

export function getPastDate(days: number) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
}

export function dateToEpoch(date: Date): number {
  return date.getTime() / 1000;
}

export function addToDate(date: Date, add: { seconds?: number; milliseconds?: number }): Date {
  const result = new Date(date);
  result.setSeconds(
    date.getSeconds() + (add.seconds ?? 0),
    date.getMilliseconds() + (add.milliseconds ?? 0),
  );
  return result;
}

export function relativeTime(since: Date): string {
  const minute = 60;
  const hour = minute * 60;
  const day = hour * 24;
  const week = day * 7;
  const month = day * 30;
  const year = day * 365;

  const seconds = Math.round((new Date().getTime() - since.getTime()) / 1000);
  if (seconds < 30) {
    return "now";
  }

  let value;
  let unit;
  if (seconds < minute) {
    value = seconds;
    unit = "second";
  } else if (seconds < hour) {
    value = Math.floor(seconds / minute);
    unit = "minute";
  } else if (seconds < day) {
    value = Math.floor(seconds / hour);
    unit = "hour";
  } else if (seconds < week) {
    value = Math.floor(seconds / day);
    unit = "day";
  } else if (seconds < month) {
    value = Math.floor(seconds / week);
    unit = "week";
  } else if (seconds < year) {
    value = Math.floor(seconds / month);
    unit = "month";
  } else {
    value = Math.floor(seconds / year);
    unit = "year";
  }

  if (value > 1) {
    unit += "s";
  } else {
    value = "a";
  }
  return `${value} ${unit} ago`;
}
