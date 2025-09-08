import { Icon, TextField } from "@shopify/polaris";
import { ClockIcon } from "@shopify/polaris-icons";
import { CustomTimepickerProps } from "./types";

const CustomTimepicker = (props: CustomTimepickerProps) => {
  return (
    <>
      <TextField
        error={props.error}
        disabled={props.disabled}
        type="time"
        label={props.label}
        prefix={<Icon source={ClockIcon} />}
        value={props.currentValue}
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
