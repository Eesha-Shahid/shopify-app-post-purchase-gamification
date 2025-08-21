import { BlockStack, FormLayout, Checkbox } from "@shopify/polaris"
import { formatDateString } from "app/utils"
import { CustomDatepicker, CustomTimepicker, Typography } from 'app/components'

type ScheduleProps = {
  value: string | null;
  onChange: (value: string) => void;
}

type DateTimeProps = {
  date: ScheduleProps
  time: ScheduleProps
}

type DateSchedulerProps = {
  start: DateTimeProps;
  end: DateTimeProps;
  setEndDate: boolean;
  onSetEndDate: (value: boolean) => void;
}

const DateScheduler = (props: DateSchedulerProps) => {
  return (
    <BlockStack gap={'500'}>
      <Typography type="title" text="Active Dates" size='md'/>
      <BlockStack gap={'500'}>
        <FormLayout.Group>
          <CustomDatepicker 
            label="Start Date"
            currentValue={formatDateString(props.start.date.value)}
            onChange={props.start.date.onChange}
          />
          <CustomTimepicker 
            label="Start Time (EDT)"
            currentValue={props.start.time.value}
            onChange={props.start.time.onChange}
          />
        </FormLayout.Group>
        <Checkbox
          label="Set End Date"
          checked={props.setEndDate}
          onChange={props.onSetEndDate}
        />
        <FormLayout.Group>
          <CustomDatepicker 
            label="End Date"
            disabled={!props.setEndDate}
            currentValue={formatDateString(props.end.date.value)}
            onChange={props.end.date.onChange}
          />
          <CustomTimepicker 
            label="End Time (EDT)"
            disabled={!props.setEndDate}
            currentValue={props.end.time.value}
            onChange={props.end.time.onChange}
          />
        </FormLayout.Group>
      </BlockStack>
    </BlockStack>
  )
}

export default DateScheduler;