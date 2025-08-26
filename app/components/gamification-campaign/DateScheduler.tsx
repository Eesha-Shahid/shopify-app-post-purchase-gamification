import { BlockStack, FormLayout, Checkbox } from "@shopify/polaris";
import { parseDate } from "app/utils";
import {
  CustomDatepicker,
  CustomInlineError,
  CustomTimepicker,
  Typography,
} from "app/components";
import { DateSchedulerProps } from "./types";

const DateScheduler = (props: DateSchedulerProps) => {
  
  return (
    <BlockStack gap={"500"}>
      <Typography type="title" text="Active Dates" size="md" />
      <BlockStack gap={"500"}>
        <FormLayout.Group>
          <CustomDatepicker
            disableDatesBefore
            label="Start Date"
            currentValue={parseDate(props.start.date.value)}
            onChange={props.start.date.onChange}
            error={
              props.error && props.error.field === "startDate"
                ? true
                : undefined
            }
          />
          <CustomTimepicker
            label="Start Time (EDT)"
            currentValue={props.start.time.value}
            onChange={props.start.time.onChange}
            error={
              props.error && props.error.field === "startDate"
                ? true
                : undefined
            }
          />
        </FormLayout.Group>
        <Checkbox
          label="Set End Date"
          checked={props.setEndDate}
          onChange={props.onSetEndDate}
        />
        <FormLayout.Group>
          <CustomDatepicker
            disableDatesBefore
            label="End Date"
            disabled={!props.setEndDate}
            currentValue={parseDate(props.end.date.value)}
            onChange={props.end.date.onChange}
            error={
              props.error && props.error.field === "endDate"
                ? true
                : undefined
            }
          />
          <CustomTimepicker
            label="End Time (EDT)"
            disabled={!props.setEndDate}
            currentValue={props.end.time.value}
            onChange={props.end.time.onChange}
            error={
              props.error && props.error.field === "endDate"
                ? true
                : undefined
            }
          />
        </FormLayout.Group>
        <CustomInlineError
          error={
            props.error && props.error.field === "endDate"
              ? props.error.error
              : undefined
          }
        />
      </BlockStack>
    </BlockStack>
  );
};

export default DateScheduler;
