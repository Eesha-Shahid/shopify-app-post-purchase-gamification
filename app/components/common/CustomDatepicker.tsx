import { useEffect, useRef, useState } from "react";
import { Card, DatePicker, Icon, Popover, TextField } from "@shopify/polaris";
import { CalendarIcon } from '@shopify/polaris-icons';

type CustomDatepickerProps = {
  label?: string;
  currentValue: Date;
  onChange: (value: string) => void;
  disableDatesBefore?: boolean;
  disabled?: boolean;
}

const CustomDatepicker = (props: CustomDatepickerProps) => {
  const datePickerRef = useRef(null);
  const [visible, setVisible] = useState<boolean>(false);
  const [{ month, year }, setDate] = useState({
    month: props.currentValue.getMonth(),
    year: props.currentValue.getFullYear(),
  });

  useEffect(() => {
    if (props.currentValue) {
      setDate({
        month: props.currentValue.getMonth(),
        year: props.currentValue.getFullYear(),
      });
    }
  }, [props.currentValue]);
  
  return (
    <Popover
        active={visible}
        autofocusTarget="none"
        preferredAlignment="left"
        fullWidth
        preferInputActivator={false}
        preferredPosition="below"
        preventCloseOnChildOverlayClick
        onClose={() => setVisible(false)}
        activator={
          <TextField
            disabled={props.disabled}
            role="combobox"
            label={props.label}
            prefix={<Icon source={CalendarIcon} />}
            value={props.currentValue.toISOString().slice(0, 10) }
            onFocus={() => setVisible(true)}
            onChange={(value: string) => props.onChange(value)}
            autoComplete="off"
          />
        }
      >
        <div ref={datePickerRef}>
          <Card>
            <DatePicker
              disableDatesBefore={props.disableDatesBefore ? new Date() : undefined}
              month={month}
              year={year}
              selected={props.currentValue}
              onMonthChange={(month: number, year: number) => {
                setDate({ month, year });
              }}
              onChange={(range: { start: Date; end: Date }) => {
                setVisible(false)
                if (range?.end) {
                  props.onChange(range.end.toISOString().split("T")[0]);
                }
              }}
            />
          </Card>
        </div>
      </Popover>
  )
}

export default CustomDatepicker;