import { Icon, TextField } from "@shopify/polaris";
import { ClockIcon } from "@shopify/polaris-icons";
import { parseDateTime } from "app/utils";

type CustomTimepickerProps = {
  label?: string;
  currentValue: string | null;
  onChange: (value: string) => void;
  disabled?: boolean;
};

const CustomTimepicker = (props: CustomTimepickerProps) => {
  return (
    <>
      <TextField
        disabled={props.disabled}
        type="time"
        label={props.label}
        prefix={<Icon source={ClockIcon} />}
        value={props.currentValue ?? parseDateTime(new Date()).timeStr}
        onChange={props.onChange}
        autoComplete=""
      />
      <style>
        {`
          input[type="time"]::-webkit-calendar-picker-indicator {
            display: none;
            -webkit-appearance: none;
          }
        `}
      </style>
    </>
  );
};

export default CustomTimepicker;
