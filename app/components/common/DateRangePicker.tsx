import { CustomSelect } from "app/components";
import { useEffect, useState } from "react";

export interface DateRange {
  since: Date;
  until: Date;
}

interface DateRangePickerProps {
  compareRange?: DateRange;
  setCompareRange?: (range: DateRange) => void;

  customRange?: DateRange;
  setCustomRange?: (range: DateRange) => void;
}

const formatDate = (date: Date) =>
  date.toISOString().split("T")[0];

const getPresetRange = (preset: string): DateRange => {
  const today = new Date();
  const start = new Date(today);
  const end = new Date(today);

  switch (preset) {
    case "yesterday":
      start.setDate(today.getDate() - 1);
      end.setDate(today.getDate() - 1);
      break;

    case "last7days":
      start.setDate(today.getDate() - 6);
      break;

    case "last90days":
      start.setDate(today.getDate() - 89);
      break;

    case "today":
    default:
      break;
  }

  return { since: start, until: end };
};

const DateRangePicker = ({
  compareRange,
  setCompareRange,
  customRange,
  setCustomRange,
}: DateRangePickerProps) => {
  /* ---------------- Compare (preset) ---------------- */
  const [preset, setPreset] = useState("today");

  const handlePresetChange = (value: string) => {
    setPreset(value);
    const range = getPresetRange(value);
    setCompareRange?.(range);
  };

  /* ---------------- Custom (date fields) ---------------- */
  const [startDate, setStartDate] = useState(
    formatDate(customRange?.since ?? new Date())
  );
  const [endDate, setEndDate] = useState(
    formatDate(customRange?.until ?? new Date())
  );

  useEffect(() => {
    setCustomRange?.({
      since: new Date(startDate),
      until: new Date(endDate),
    });
  }, [startDate, endDate]);

  return (
    <s-stack direction="inline" columnGap="small">
      {/* Compare Range */}
      <CustomSelect
        label="Compare"
        size="small"
        options={[
          { label: "Today", value: "today" },
          { label: "Yesterday", value: "yesterday" },
          { label: "Last 7 days", value: "last7days" },
          { label: "Last 90 days", value: "last90days" },
        ]}
        currentValue={preset}
        onChange={handlePresetChange}
      />

      {/* Custom Range */}
      <s-date-field
        label="Start date"
        value={startDate}
        onChange={(e: any) => setStartDate(e.target.value)}
      />

      <s-date-field
        label="End date"
        value={endDate}
        onChange={(e: any) => setEndDate(e.target.value)}
      />
    </s-stack>
  );
};

export default DateRangePicker;
