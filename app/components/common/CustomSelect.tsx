import { CustomSelectProps } from "./types";

const CustomSelect = (props: CustomSelectProps) => {
  const hasOptions = props.options && props.options.length > 0;
  return (
    <s-box maxInlineSize={props.size === 'small' ? "200px" : undefined}>
      <s-select
        label={props.label}
        value={props.currentValue}
        onChange={(e) => props.onChange((e.target as HTMLSelectElement).value)}
        error={props.error}
      >
        {hasOptions ? (
          props.options.map((option) => (
            <s-option key={option.value} value={option.value}>
              {option.label}
            </s-option>
          ))
        ) : (
          <s-option>No options available</s-option>
        )}
        disabled={!hasOptions}
      </s-select>
    </s-box>
  );
};

export default CustomSelect;
