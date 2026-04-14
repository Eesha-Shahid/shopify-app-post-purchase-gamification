import { useRouteLoaderData } from "react-router";
import { IRootData } from "app/routes/app";
import { DateSchedulerProps } from "./types";
import { DateTime } from "luxon";
import {
  CustomInlineError,
  CustomTimepicker,
  PopoverDateField,
  Typography,
} from "app/components";

const DateScheduler = (props: DateSchedulerProps) => {
  const { ianaTimezone } = useRouteLoaderData("routes/app") as IRootData;
  const abbr = DateTime.now()
    .setZone(ianaTimezone)
    .toFormat("ZZ")        // +08:00
    .replace(":00", "")    // +08
    .replace("+0", "+")    // optional: +08 → +8
    .replace("-0", "-");   // optional: -08 → -8

  const formattedAbbr = `UTC${abbr}`;

  enum ColumnKey {
    StartDate = "startDate",
    EndDate = "endDate",
  }
  return (
    <s-stack rowGap="small" padding="small">
      <Typography type="heading" size="sm" text="Active Dates" />
      <s-stack
        direction="inline"
        gap="base"
        >
        <div className="flex-1">
          <PopoverDateField
            id={`dateScheduler-${ColumnKey.StartDate}`}
            label="Start Date"
            value={props.start.date.value}
            onChange={(value) => props.start.date.onChange(value)}
          />
        </div>
        <div className="flex-1">
          <CustomTimepicker
            id="start-time"
            label={`Start Time (${formattedAbbr})`}
            value={props.start.time.value}
            onChange={props.start.time.onChange}
          />
        </div>
      </s-stack>
      <CustomInlineError
        error={
          props.error && props.error.field === ColumnKey.StartDate
            ? props.error.error
            : undefined
        }
      />
      <s-checkbox
        label="Set End Date"
        checked={props.setEndDate}
        onInput={(e) => props.onSetEndDate(e.currentTarget.checked)}
      />
      {props.setEndDate && (
        <s-stack
        direction="inline"
        gap="base"
        >
          <div className="flex-1">
            <PopoverDateField
              id={`dateScheduler-${ColumnKey.EndDate}`}
              label="End Date"
              value={props.end.date.value}
              onChange={(value) => props.end.date.onChange(value)}
            />
          </div>
          <div className="flex-1">
            <CustomTimepicker
              id="end-time"
              label={`End Time (${formattedAbbr})`}
              value={props.end.time.value}
              onChange={props.end.time.onChange}
            />
          </div>
        </s-stack>
      )}
      <CustomInlineError
        error={
          props.error && props.error.field === ColumnKey.EndDate
            ? props.error.error
            : undefined
        }
      />
    </s-stack>
  );
};

export default DateScheduler;