/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { CallbackEvent } from "@shopify/polaris-types";
import { capitalize } from "app/utils";
import React, { useEffect, useMemo, useRef, useState } from "react";

export interface DateRange {
  since: string;
  until: string;
}

// Utility: simple YYYY-MM-DD validation
function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr) - 1;
  const day = Number(dayStr);
  const date = new Date(year, month, day);
  if (Number.isNaN(date.getTime())) return false;
  return (
    date.getFullYear() === year &&
    date.getMonth() === month &&
    date.getDate() === day
  );
}

function parseIsoToDate(value: string | null | undefined): Date | null {
  if (!value || !isValidIsoDate(value)) return null;
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr) - 1;
  const day = Number(dayStr);
  return new Date(year, month, day);
}

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function isFutureIso(value: string): boolean {
  const todayIso = toIso(new Date());
  return value > todayIso;
}

/**
 * Validate a date range for:
 * - correct ISO format
 * - no future dates
 * - non-inverted order (since <= until)
 */
function validateRange(since: string, until: string): boolean {
  if (!isValidIsoDate(since) || !isValidIsoDate(until)) {
    return false;
  }
  if (isFutureIso(since) || isFutureIso(until)) {
    return false;
  }

  const sinceDate = parseIsoToDate(since)!;
  const untilDate = parseIsoToDate(until)!;

  return sinceDate.getTime() <= untilDate.getTime();
}

interface DateRangePickerProps {
  label?: string;
  /** ISO date strings: YYYY-MM-DD */
  since: string;
  until: string;
  onChange: (value: { since: string; until: string }) => void;
  popoverId?: string;
}

enum QuickRangeKey {
  Today = "today",
  Yesterday = "yesterday",
  ThisMonth = "this month",
  Last7Days = "last 7 days",
  Last30Days = "last 30 days",
  Last90Days = "last 90 days",
  Last365Days = "last 365 days",
  LastMonth = "last month",
  Last12Months = "last 12 months",
  LastYear = "last year",
  Custom = "custom",
}

// Given since/until, try to infer which quick range it matches.
function deriveQuickRange(since: string, until: string): QuickRangeKey | null {
  const today = new Date();
  const sinceDate = parseIsoToDate(since);
  const untilDate = parseIsoToDate(until);

  // No dates at all: nothing selected
  if (!since && !until) return null;

  // If either date is invalid, treat as custom
  if (!sinceDate || !untilDate) return QuickRangeKey.Custom;

  // helper to compare two dates by yyyy-mm-dd
  const sameDay = (a: Date, b: Date) => toIso(a) === toIso(b);

  // Today
  if (sameDay(sinceDate, today) && sameDay(untilDate, today)) {
    return QuickRangeKey.Today;
  }

  // Yesterday
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(sinceDate, yesterday) && sameDay(untilDate, yesterday)) {
    return QuickRangeKey.Yesterday;
  }

  const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  if (sameDay(sinceDate, thisMonthStart) && sameDay(untilDate, today)) {
    return QuickRangeKey.ThisMonth;
  }

  // Last N days helpers (inclusive, ending today)
  const matchesRollingDays = (days: number): boolean => {
    const start = new Date(today);
    start.setDate(today.getDate() - (days - 1));
    return sameDay(sinceDate, start) && sameDay(untilDate, today);
  };

  if (matchesRollingDays(7)) return QuickRangeKey.Last7Days;
  if (matchesRollingDays(30)) return QuickRangeKey.Last30Days;
  if (matchesRollingDays(90)) return QuickRangeKey.Last90Days;
  if (matchesRollingDays(365)) return QuickRangeKey.Last365Days;

  // Last month (previous calendar month)
  const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0); // day 0 of this month = last day prev month
  if (sameDay(sinceDate, lastMonthStart) && sameDay(untilDate, lastMonthEnd)) {
    return QuickRangeKey.LastMonth;
  }

  // Last 12 months (12 full months including current month)
  const last12Start = new Date(today.getFullYear(), today.getMonth() - 11, 1);
  const last12End = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  if (sameDay(sinceDate, last12Start) && sameDay(untilDate, last12End)) {
    return QuickRangeKey.Last12Months;
  }

  // Last year (previous calendar year)
  const lastYearStart = new Date(today.getFullYear() - 1, 0, 1);
  const lastYearEnd = new Date(today.getFullYear() - 1, 11, 31);
  if (sameDay(sinceDate, lastYearStart) && sameDay(untilDate, lastYearEnd)) {
    return QuickRangeKey.LastYear;
  }

  // Any other valid combination is treated as custom
  return QuickRangeKey.Custom;
}

export default function DateRangePicker({
  since,
  until,
  onChange,
}: DateRangePickerProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const today = new Date();
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const yyyyTomorrow = tomorrow.getFullYear();
  const mmTomorrow = String(tomorrow.getMonth() + 1).padStart(2, "0");
  const ddTomorrow = String(tomorrow.getDate()).padStart(2, "0");
  const disallowFuture = `${yyyyTomorrow}-${mmTomorrow}-${ddTomorrow}--`;

  const [sinceInput, setSinceInput] = useState<string>(since ?? "");
  const [untilInput, setUntilInput] = useState<string>(until ?? "");

  // Derive quick range from current props
  const derivedQuickRange = useMemo(
    () => deriveQuickRange(since, until),
    [since, until],
  );

  // Local state so we can also explicitly set to "custom" when user starts editing
  const [selectedQuickRange, setSelectedQuickRange] =
    useState<QuickRangeKey | null>(derivedQuickRange);

  // Keep local quick-range selection in sync when props change externally
  useEffect(() => {
    setSelectedQuickRange(derivedQuickRange);
  }, [derivedQuickRange]);

  // keep local inputs in sync
  useEffect(() => {
    setSinceInput(since ?? "");
  }, [since]);

  useEffect(() => {
    setUntilInput(until ?? "");
  }, [until]);

  const applyQuickRange = (type: QuickRangeKey) => {
    if (type === QuickRangeKey.Custom) {
      // Just mark that the user is in "Custom" mode; don't change dates.
      setSelectedQuickRange(QuickRangeKey.Custom);
      return;
    }

    const today = new Date();
    const end = new Date(today);
    const start = new Date(today);

    switch (type) {
      case QuickRangeKey.Today: {
        // start and end are today
        break;
      }
      case QuickRangeKey.Yesterday: {
        start.setDate(start.getDate() - 1);
        end.setDate(end.getDate() - 1);
        break;
      }
      case QuickRangeKey.ThisMonth: {
        start.setDate(1);
        // end stays as today (already initialized that way above)
        break;
      }
      case QuickRangeKey.Last7Days: {
        start.setDate(start.getDate() - 6);
        break;
      }
      case QuickRangeKey.Last30Days: {
        start.setDate(start.getDate() - 29);
        break;
      }
      case QuickRangeKey.Last90Days: {
        start.setDate(start.getDate() - 89);
        break;
      }
      case QuickRangeKey.Last365Days: {
        start.setDate(start.getDate() - 364);
        break;
      }
      case QuickRangeKey.LastMonth: {
        // previous calendar month
        start.setDate(1);
        start.setMonth(start.getMonth() - 1);
        end.setDate(0); // last day of previous month
        break;
      }
      case QuickRangeKey.Last12Months: {
        // last 12 full months including current month
        start.setMonth(start.getMonth() - 11);
        start.setDate(1);
        end.setMonth(end.getMonth() + 1);
        end.setDate(0);
        break;
      }
      case QuickRangeKey.LastYear: {
        // previous calendar year
        const year = today.getFullYear() - 1;
        start.setFullYear(year, 0, 1);
        end.setFullYear(year, 11, 31);
        break;
      }
    }

    const newSince = toIso(start);
    const newUntil = toIso(end);
    setSinceInput(newSince);
    setUntilInput(newUntil);
    setSelectedQuickRange(type);
    onChange({ since: newSince, until: newUntil });
  };

  const handleRangeBlur = () => {
    const trimmedSince = sinceInput.trim();
    const trimmedUntil = untilInput.trim();

    // If both are empty, clear the range
    if (!trimmedSince && !trimmedUntil) {
      setSinceInput("");
      setUntilInput("");
      setSelectedQuickRange(null);
      onChange({ since: "", until: "" });
      return;
    }

    // If only one side is filled in, treat as invalid and revert
    if (!trimmedSince || !trimmedUntil) {
      setSinceInput(since ?? "");
      setUntilInput(until ?? "");
      // Remain on whatever quick range we had before
      return;
    }

    // Now both sides are non-empty; validate the range:
    if (!validateRange(trimmedSince, trimmedUntil)) {
      // Invalid: either bad format, future date, or inverted range
      // Revert to the last valid range from props
      setSinceInput(since ?? "");
      setUntilInput(until ?? "");
      return;
    }

    // Valid range: accept and mark as custom
    setSinceInput(trimmedSince);
    setUntilInput(trimmedUntil);
    setSelectedQuickRange(QuickRangeKey.Custom);
    onChange({ since: trimmedSince, until: trimmedUntil });
  };

  return (
    <s-box ref={wrapperRef}>
      {/* Trigger field */}
      <s-clickable
        command="--toggle"
        commandFor="date-range-popover"
        padding="none"
      >
        <s-box
          id="date-range-popover-field"
          paddingInline="small"
          background="base"
          border="base"
          borderRadius="base"
          borderColor="strong"
        >
          <s-stack direction="inline" alignItems="center">
            <s-icon color="subdued" type="calendar" />
            <text style={{ marginLeft: "4px", marginBlock: "5.5px" }}>
              {capitalize(selectedQuickRange as string)}
            </text>
          </s-stack>
        </s-box>
      </s-clickable>

      <s-popover id="date-range-popover">
        <s-box padding="small" inlineSize="100%">
          <s-grid
            gridTemplateColumns="minmax(0, 0.8fr) minmax(0, 1fr)"
            gap="base"
          >
            {/* Column 1: quick ranges */}
            <s-stack direction="block">
              <>
                {Object.values(QuickRangeKey).map(
                  (range: QuickRangeKey) => (
                    <React.Fragment key={range}>
                      <div
                        className={`range-option flex items-center justify-between cursor-pointer my-0.5 ${
                          selectedQuickRange === range ? "selected" : ""
                        }`}
                        onClick={() => applyQuickRange(range as QuickRangeKey)}
                      >
                        {capitalize(range)}
                        <s-icon
                          type={
                            selectedQuickRange === range ? "check" : undefined
                          }
                        />
                      </div>
                      {(range === QuickRangeKey.ThisMonth ||
                        range === QuickRangeKey.Last12Months) && <s-divider />}
                    </React.Fragment>
                  ),
                )}
                <style>
                  {`
                  .range-option {
                    padding: 7px 10px;
                    gap: 0.5px;
                    border-radius: 8px;
                    background-color: #fff;
                  }

                  .range-option:hover {
                    background-color: #f1f1f1;
                  }

                  .range-option.selected {
                    background-color: #ebebeb;
                    font-weight: 600;
                  }
                `}
                </style>
              </>
            </s-stack>

            {/* Column 2: Date Range Picker*/}
            <s-stack direction="block" gap="small-100">
              <s-text>
                <strong>Date Range</strong>
              </s-text>
              <s-text-field
                placeholder="YYYY-MM-DD--YYYY-MM-DD"
                value={`${sinceInput}--${untilInput}`}
                onChange={(event: CallbackEvent<"s-text-field">) => {
                  const raw = (event.target as HTMLInputElement)
                    ?.value as string;
                  const [tempSince = "", tempUntil = ""] = raw.split("--");
                  setSinceInput(tempSince);
                  setUntilInput(tempUntil);
                }}
                onBlur={handleRangeBlur}
              />
              <s-date-picker
                type="range"
                value={`${sinceInput}--${untilInput}`}
                disallow={disallowFuture}
                onChange={(event: CallbackEvent<"s-date-picker">) => {
                  const raw = (event.target as HTMLInputElement)
                    ?.value as string;

                  if (!raw) return;

                  const [newSince, newUntil] = raw.split("--");

                  if (!newSince || !newUntil) return;

                  if (isValidIsoDate(newSince) && isValidIsoDate(newUntil)) {
                    setSinceInput(newSince);
                    setUntilInput(newUntil);
                    setSelectedQuickRange(QuickRangeKey.Custom);
                    onChange({ since: newSince, until: newUntil });
                  }
                }}
              />
            </s-stack>
          </s-grid>
        </s-box>
      </s-popover>
    </s-box>
  );
}
