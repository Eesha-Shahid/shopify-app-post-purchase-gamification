import {
  CustomInlineError,
  CustomTimepicker,
  Typography,
} from "app/components";
import { DateSchedulerProps } from "./types";


import React, {useEffect, useId, useRef, useState} from "react";

interface PopoverDateFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

// Basic YYYY-MM-DD format + valid calendar date check
function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr) - 1; // JS Date months are 0-based
  const day = Number(dayStr);

  const date = new Date(year, month, day);
  if (Number.isNaN(date.getTime())) return false;

  // Ensure date components round-trip correctly (avoid 2025-02-31 -> Mar 3 etc.)
  return (
    date.getFullYear() === year &&
    date.getMonth() === month &&
    date.getDate() === day
  );
}

// Format YYYY-MM-DD into "September 14,2025" (no space after comma)
function formatDateForDisplay(value: string): string {
  if (!value) return "";
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr) - 1;
  const day = Number(dayStr);

  const date = new Date(year, month, day);
  if (Number.isNaN(date.getTime())) return value;

  const formatter = new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return formatter.format(date);
}

export const PopoverDateField: React.FC<PopoverDateFieldProps> = ({
  label,
  value,
  onChange,
  error,
}) => {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  // Local input state for editing in YYYY-MM-DD
  const [inputValue, setInputValue] = useState<string>(value ?? "");

  // Keep local input in sync when the external value changes (and we're not actively editing)
  useEffect(() => {
    if (!isFocused) {
      setInputValue(value ?? "");
    }
  }, [value, isFocused]);

  // Close when clicking/tapping outside the wrapper (text field + popover)
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!wrapperRef.current || !target) return;

      if (!wrapperRef.current.contains(target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [open]);

  const handleFocus = () => {
    setIsFocused(true);
    setOpen(true);
    // On focus, show the raw YYYY-MM-DD in the field
    setInputValue(value ?? "");
  };

  const handleBlur = () => {
    setIsFocused(false);

    const trimmed = inputValue.trim();

    if (trimmed === "") {
      // Allow clearing the date explicitly
      if (value !== "") {
        onChange("");
      }
      return;
    }

    if (isValidIsoDate(trimmed)) {
      if (trimmed !== value) {
        onChange(trimmed);
      }
    } else {
      // Revert to the last valid value
      setInputValue(value ?? "");
    }
  };

  // What to show in the field:
  // - Focused: raw YYYY-MM-DD (editable)
  // - Not focused: formatted "September 14,2025"
  const fieldValue = isFocused ? inputValue : formatDateForDisplay(value);

  return (
    <div
      ref={wrapperRef}
      className="popover-date-picker"
      style={{position: "relative"}}
    >
      <s-text-field
        id={inputId}
        label={label}
        value={fieldValue}
        placeholder="YYYY-MM-DD"
        error={error}
        icon='calendar'
        onFocus={handleFocus}
        onChange={(event: any) => {
          const next = event.target.value as string;
          setInputValue(next);
        }}
        onBlur={handleBlur}
      />

      {open && (
        <div
          style={{
            position: "absolute",
            bottom: "100%", // render above the field
            left: 0,
            zIndex: 10,
            marginBottom: "4px",
          }}
        >
          <s-box
            background="base"
            padding="small"
            borderRadius="base"
            border="small"
          >
            <s-date-picker
              type="single"
              value={value}
              onChange={(event: any) => {
                const newValue = event.target.value as string; // e.g. "2025-09-14"
                if (isValidIsoDate(newValue)) {
                  onChange(newValue);
                }
                setOpen(false);
              }}
            />
          </s-box>
        </div>
      )}
    </div>
  );
};

const DateScheduler = (props: DateSchedulerProps) => {
  return (
    <s-stack rowGap="small" padding="small">
      <Typography type="heading" size="sm" text="Active Dates" />
      <s-stack direction="inline" gap="base">
        <PopoverDateField
          label="Start date"
          value={props.start.date.value}
          onChange={(value) => props.start.date.onChange(value)}
        />
        <CustomTimepicker
          label="Start Time"
          value={props.start.time.value}
          onChange={props.start.time.onChange}
        />
      </s-stack>
      <s-checkbox
        label="Set End Date"
        checked={props.setEndDate}
        onInput={(e) => props.onSetEndDate(e.currentTarget.checked)}
      />
      {props.setEndDate && (
        <s-stack direction="inline" gap="base">
          <PopoverDateField
            label="End date"
            value={props.end.date.value}
            onChange={(value) => props.end.date.onChange(value)}
          />
          <CustomTimepicker
            label="End Time"
            value={props.end.time.value}
            onChange={props.end.time.onChange}
          />
        </s-stack>
      )}
      <CustomInlineError
        error={
          props.error && props.error.field === "endDate"
            ? props.error.error
            : undefined
        }
      />
    </s-stack>
  );
};

export default DateScheduler;
