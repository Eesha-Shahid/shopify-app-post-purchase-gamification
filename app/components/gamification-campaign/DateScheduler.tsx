import {
  CustomInlineError,
  CustomTimepicker,
  PopoverDateField,
  Typography,
} from "app/components";
import { DateSchedulerProps } from "./types";

const DateScheduler = (props: DateSchedulerProps) => {
  // console.log({ start: props.start, end: props.end })
  return (
    <s-stack rowGap="small" padding="small">
      <Typography type="heading" size="sm" text="Active Dates" />
      <s-stack direction="inline" gap="base">
        <div className="flex-1">
          <PopoverDateField
            label="Start date"
            value={props.start.date.value}
            onChange={(value) => props.start.date.onChange(value)}
          />
        </div>
        <div className="flex-1">
          <CustomTimepicker
            id="start-time"
            label="Start Time"
            value={props.start.time.value}
            onChange={props.start.time.onChange}
          />
        </div>
      </s-stack>
      <s-checkbox
        label="Set End Date"
        checked={props.setEndDate}
        onInput={(e) => props.onSetEndDate(e.currentTarget.checked)}
      />
      {props.setEndDate && (
        <s-stack direction="inline" gap="base">
          <div className="flex-1">
            <PopoverDateField
              label="End date"
              value={props.end.date.value}
              onChange={(value) => props.end.date.onChange(value)}
            />
          </div>
          <div className="flex-1">
            <CustomTimepicker
              id="end-time"
              label="End Time"
              value={props.end.time.value}
              onChange={props.end.time.onChange}
            />
          </div>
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
