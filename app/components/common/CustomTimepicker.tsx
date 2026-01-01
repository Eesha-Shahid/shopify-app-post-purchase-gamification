import CustomInlineError from "./CustomInlineError";
import { CustomTimepickerProps } from "./types";

const CustomTimepicker = (props: CustomTimepickerProps) => {
  return (
    <s-stack>
      <s-text>{props.label}</s-text>
      <input
        className="custom-time-input"
        aria-label="Time"
        type="time"
        value={props.currentValue}
        onChange={(e) => props.onChange(e.target.value)}
      />
      <CustomInlineError error={props.error?.toString() ?? null}/>
      <style>
        {`
            .custom-time-input {
              margin-top: 2px;
            }

            input[type="time"].custom-time-input {
              appearance: none !important;
              -webkit-appearance: none !important;
              -moz-appearance: none !important;
              border: 0.5px solid #a5a5a5ff;
              border-radius: 0.5rem;
              font-size: 0.8125rem;;
              outline: none;
              // transition: border-color 0.2s, box-shadow 0.2s;
              width: 198px;
              font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
            }
            input:not([type="image" i], [type="range" i], [type="checkbox" i], [type="radio" i]).custom-time-input {
              padding: 5px 12px;
              height: fit-content;
            }

            input[type="time"]::-webkit-calendar-picker-indicator.custom-time-input {
              pointer-events: none;
            }

          `}
      </style>
    </s-stack>
  );
};

export default CustomTimepicker;
