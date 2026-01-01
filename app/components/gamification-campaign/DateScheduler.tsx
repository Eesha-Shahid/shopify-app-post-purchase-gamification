import { CustomInlineError, CustomTimepicker } from "app/components";
import { DateSchedulerProps } from "./types";

const DateScheduler = (props: DateSchedulerProps) => {
  return (
    <s-stack rowGap="small">
      <s-heading>Active Dates</s-heading>
      <s-stack direction="inline" columnGap="base" alignItems="end">
        <s-date-field
          label="Start date"
          value={props.start.date.value}
          onInput={(e) => props.start.date.onChange(e.currentTarget.value)}
        />
        <CustomTimepicker
          label="Start Time (EDT)"
          currentValue={props.start.time.value}
          onChange={props.start.time.onChange}
        />
      </s-stack>
      <s-checkbox
        label="Set End Date"
        checked={props.setEndDate}
        onInput={(e) => props.onSetEndDate(e.currentTarget.checked)}
      />
      {props.setEndDate && 
        <s-stack direction="inline" columnGap="base">
          <s-date-field
            label="End date"
            value={props.start.date.value}
            onInput={(e) => props.end.date.onChange(e.currentTarget.value)}
          />
          <CustomTimepicker
            label="End Time (EDT)"
            currentValue={props.end.time.value}
            onChange={props.end.time.onChange}
          />
        </s-stack>
      }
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
