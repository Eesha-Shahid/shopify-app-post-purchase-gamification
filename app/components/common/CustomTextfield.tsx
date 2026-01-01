import { CustomTextfieldProps } from "./types";

const CustomTextfield: React.FC<CustomTextfieldProps> = ({
  label,
  currentValue,
  required = false,
  type = "text",
  size = 'base',
  onChange,
  onInput,
  error,
  icon,
  min,
  max,
  suffix,
  prefix,
  inputMode,
  placeholder
}) => {
  const handleEvent = (e: any) => {
    if (onChange) onChange(e.target.value);
    else if (onInput) onInput(e.target.value);
  };

  if (type === "number") {
    return (
      <>
        {size === 'small' ? (
          <s-stack rowGap='small'>
            <s-text>{label}</s-text>
            <s-stack maxInlineSize='140px'>
              <s-number-field
                required={required}
                value={currentValue}
                error={error}
                min={min}
                max={max}
                prefix={prefix}
                suffix={suffix}
                inputMode={inputMode}
                {...(onChange ? { onChange: handleEvent } : { onInput: handleEvent })}
                placeholder={placeholder}
              />
            </s-stack>
          </s-stack>
        ) : (
          <s-number-field
            required={required}
            value={currentValue}
            error={error}
            min={min}
            max={max}
            prefix={prefix}
            suffix={suffix}
            inputMode={inputMode}
            {...(onChange ? { onChange: handleEvent } : { onInput: handleEvent })}
            placeholder={placeholder}
          />
        )}
      </>
    );
  }

  else if (type === 'textarea') {
    return (
      <s-text-area
        required={required}
        label={label}
        value={currentValue}
        placeholder={placeholder}
        rows={5}
        {...(onChange ? { onChange: handleEvent } : { onInput: handleEvent })}
      />
    )
  }

  return (
    <>
      {
        size === 'small' ? (
          <s-stack rowGap='small'>
            <s-text>{label}</s-text>
            <s-stack maxInlineSize='200px'>
              <s-text-field
                required={required}
                value={currentValue}
                {...(onChange ? { onChange: handleEvent } : { onInput: handleEvent })}
                prefix={prefix}
                suffix={suffix}
                icon={icon}
                placeholder={placeholder}
                error={error}
              />
            </s-stack>
          </s-stack>
        ) : (
          <s-text-field
            required={required}
            label={label}
            value={currentValue}
            {...(onChange ? { onChange: handleEvent } : { onInput: handleEvent })}
            prefix={prefix}
            suffix={suffix}
            icon={icon}
            placeholder={placeholder}
            error={error}
          />
        )
      }
    </>
  );
};

export default CustomTextfield;
