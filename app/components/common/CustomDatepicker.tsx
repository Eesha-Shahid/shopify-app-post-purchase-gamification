import { useEffect, useRef, useState } from "react";
import { Card, DatePicker, Icon, Popover, TextField } from "@shopify/polaris";
import { CalendarIcon } from '@shopify/polaris-icons';
import { CustomDatepickerProps } from "./types";
import { toLocalDate, formatLocalDate } from "app/utils";

const CustomDatepicker = (props: CustomDatepickerProps) => {
  const datePickerRef = useRef(null);
  const [visible, setVisible] = useState<boolean>(false);
  const [currentDate, setCurrentDate] = useState<Date>(toLocalDate(props.currentValue));

  const [{ month, year }, setMonthYear] = useState({
    month: currentDate.getMonth(),
    year: currentDate.getFullYear(),
  });

  useEffect(() => {
    if (props.currentValue) {
      const localDate = toLocalDate(props.currentValue);
      setCurrentDate(localDate);
      setMonthYear({ month: localDate.getMonth(), year: localDate.getFullYear() });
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
          error={props.error}
          disabled={props.disabled}
          role="combobox"
          label={props.label}
          prefix={<Icon source={CalendarIcon} />}
          value={formatLocalDate(currentDate)}
          onFocus={() => setVisible(true)}
          onChange={(value: string) => {
            const newDate = toLocalDate(value);
            setCurrentDate(newDate);
            props.onChange(value);
          }}
          autoComplete="off"
        />
      }
    >
      <div ref={datePickerRef}>
        <Card>
          <DatePicker
            disableDatesBefore={props.disableDatesBefore ? toLocalDate(new Date()) : undefined}
            month={month}
            year={year}
            selected={currentDate}
            onMonthChange={(month: number, year: number) => {
              setMonthYear({ month, year });
            }}
            onChange={(range: { start: Date; end: Date }) => {
              setVisible(false);
              if (range?.end) {
                const localEnd = toLocalDate(range.end);
                setCurrentDate(localEnd);
                props.onChange(formatLocalDate(localEnd));
              }
            }}
          />
        </Card>
      </div>
    </Popover>
  );
};

export default CustomDatepicker;
