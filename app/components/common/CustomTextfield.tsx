import { ToneValue } from "app/constants/enums";
import { Typography } from "..";
import { CustomTextfieldProps } from "./types";

const CustomTextfield: React.FC<CustomTextfieldProps> = ({
  label,
  currentValue,
  detail,
  required = false,
  width,
  type = "text",
  onChange,
  onInput,
  error,
  icon,
  min,
  max,
  suffix,
  prefix,
  inputMode,
  placeholder,
}) => {
  const handleEvent = (e: any) => {
    if (onChange) onChange(e.target.value);
    else if (onInput) onInput(e.target.value);
  };

  const renderLabel = () => (
    <>
      {label && (
        <s-stack direction="inline">
          <Typography text={label} size="small" />
          {required && (
            <Typography
              text="*"
              size="small"
              tone={ToneValue.Critical}
              style={{ marginLeft: "0.2rem" }}
            />
          )}
        </s-stack>
      )}
    </>
  );

  const renderField = (children: React.ReactNode) => (
    <s-stack rowGap="small">
      {renderLabel()}
      {children}
    </s-stack>
  );

  if (type === "number") {
    return (
      <>
        {width !== undefined ? (
          <>
            {renderField(
              <s-stack rowGap="small">
                <s-stack maxInlineSize={width}>
                  <s-number-field
                    value={currentValue}
                    error={error}
                    min={min}
                    max={max}
                    prefix={prefix}
                    suffix={suffix}
                    inputMode={inputMode}
                    {...(onChange
                      ? { onChange: handleEvent }
                      : { onInput: handleEvent })}
                    placeholder={placeholder}
                  />
                </s-stack>
                <s-text color="subdued">{detail}</s-text>
              </s-stack>
            )}
          </>
        ) : (
          <>
            {renderField(
              <s-number-field
                value={currentValue}
                details={detail}
                error={error}
                min={min}
                max={max}
                prefix={prefix}
                suffix={suffix}
                inputMode={inputMode}
                {...(onChange
                  ? { onChange: handleEvent }
                  : { onInput: handleEvent })}
                placeholder={placeholder}
              />,
            )}
          </>
        )}
      </>
    );
  } else if (type === "textarea") {
    return (
      <>
        {renderField(
          <s-text-area
            value={currentValue}
            details={detail}
            placeholder={placeholder}
            rows={5}
            {...(onChange
              ? { onChange: handleEvent }
              : { onInput: handleEvent })}
          />,
        )}
      </>
    );
  }

  return (
    <>
      {width !== undefined ? (
        <>
          {renderField(
            <s-box maxInlineSize={width}>
              <s-text-field
                value={currentValue}
                details={detail}
                {...(onChange
                  ? { onChange: handleEvent }
                  : { onInput: handleEvent })}
                prefix={prefix}
                suffix={suffix}
                icon={icon}
                placeholder={placeholder}
                error={error}
              />
            </s-box>,
          )}
        </>
      ) : (
        <>
          {renderField(
            <s-text-field
              value={currentValue}
              details={detail}
              {...(onChange
                ? { onChange: handleEvent }
                : { onInput: handleEvent })}
              prefix={prefix}
              suffix={suffix}
              icon={icon}
              placeholder={placeholder}
              error={error}
            />,
          )}
        </>
      )}
    </>
  );
};

export default CustomTextfield;
