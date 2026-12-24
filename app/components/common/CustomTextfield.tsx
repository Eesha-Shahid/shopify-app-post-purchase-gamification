import { ToneValue } from "app/constants/enums";
import { CustomInlineError, Typography } from "app/components";
import { CustomTextfieldProps } from "./types";
import { CallbackEvent } from "@shopify/polaris-types";
import { lazy, Suspense, useEffect } from "react";

// Loaded lazily — only load it when a "tel" field is actually
// rendered.
const PhoneInput = lazy(() => import("react-phone-number-input"));

const CustomTextfield: React.FC<CustomTextfieldProps> = ({
  id,
  label,
  detail,
  currentValue,
  required = false,
  type = "text",
  size = "base",
  onChange,
  onInput,
  onFocus,
  error,
  icon,
  min,
  max,
  maxLength,
  suffix,
  prefix,
  inputMode,
  placeholder,
  includeNeg = false,
  labelStyle,
}: CustomTextfieldProps) => {
  useEffect(() => {
    if (type === "tel") {
      import("react-phone-number-input/style.css");
    }
  }, [type]);

  // Unified event handler
  const handleEvent = (
    e:
      | CallbackEvent<"s-email-field">
      | CallbackEvent<"s-number-field">
      | CallbackEvent<"s-text-area">
      | CallbackEvent<"s-text-field">,
  ) => {
    let value = (e.target as HTMLInputElement | HTMLTextAreaElement).value;

    if (type === "number" && value !== "") {
      const num = Number(value);
      if (!includeNeg) {
        if (!Number.isNaN(num) && num < 0) {
          value = "0";
          if (e.target)
            (e.target as HTMLInputElement | HTMLTextAreaElement).value = value;
        }
      }
      if (max && num > max) {
        value = String(max);
        if (e.target)
          (e.target as HTMLInputElement | HTMLTextAreaElement).value = value;
      } else if (min && num < min) {
        value = String(min);
        if (e.target)
          (e.target as HTMLInputElement | HTMLTextAreaElement).value = value;
      }
    }

    if (onChange) onChange(value);
    else if (onInput) onInput(value);
  };

  // Render label
  const renderLabel = () =>
    label ? (
      <s-stack direction="inline">
        <Typography type="heading" text={label} size="sm" style={labelStyle} />
        {required && (
          <Typography
            type="heading"
            text="*"
            size="sm"
            tone={ToneValue.Critical}
            style={{ marginLeft: "0.2rem" }}
          />
        )}
      </s-stack>
    ) : null;

  // Wrapper for size/detail
  const wrapField = (field: React.ReactNode) => {
    if (size === "small" && detail) {
      return (
        <s-stack rowGap="small">
          <s-stack maxInlineSize="140px">{field}</s-stack>
          <s-text color="subdued">{detail}</s-text>
        </s-stack>
      );
    } else if (size === "small") {
      return <s-stack maxInlineSize="140px">{field}</s-stack>;
    } else if (detail) {
      return (
        <s-stack rowGap="small">
          {field}
          <s-text color="subdued">{detail}</s-text>
        </s-stack>
      );
    }
    return field;
  };

  // Base field per type
  let field: React.ReactNode;
  switch (type) {
    case "number":
      field = (
        <s-number-field
          id={id}
          autocomplete="off"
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
      );
      break;

    case "email":
      field = (
        <s-email-field
          id={id}
          autocomplete="off"
          placeholder={placeholder}
          value={currentValue}
          error={error}
          {...(onChange ? { onChange: handleEvent } : { onInput: handleEvent })}
        />
      );
      break;

    case "textarea":
      field = (
        <s-text-area
          id={id}
          autocomplete="off"
          required={required}
          error={error}
          value={currentValue}
          placeholder={placeholder}
          rows={5}
          maxLength={maxLength ?? 170}
          {...(onChange ? { onChange: handleEvent } : { onInput: handleEvent })}
        />
      );
      break;

    case "tel":
      if (!onChange) return null;
      return (
        <div
          style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}
        >
          {label && (
            <label
              htmlFor={label.toLowerCase()}
              style={{ fontWeight: 500, fontSize: "0.9rem", color: "black" }}
            >
              {label}
              {required && <span style={{ color: "red" }}>*</span>}
            </label>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <Suspense fallback={null}>
              <PhoneInput
                id={label?.toLowerCase()}
                autoComplete="off"
                international
                defaultCountry="SG"
                value={currentValue}
                onChange={(value) => onChange(value || "")}
              />
            </Suspense>
            <CustomInlineError error={error} />
          </div>
        </div>
      );

    default:
      field = (
        <s-text-field
          id={id}
          autocomplete="off"
          onFocus={onFocus}
          required={required}
          value={currentValue}
          {...(onChange ? { onChange: handleEvent } : { onInput: handleEvent })}
          prefix={prefix}
          suffix={suffix}
          icon={icon}
          placeholder={placeholder}
          error={error}
        />
      );
      break;
  }

  return (
    <>
      <s-stack rowGap="small">
        {renderLabel()}
        {wrapField(field)}
      </s-stack>
      <style>
        {`
          .PhoneInputCountry, .PhoneInputInput {
            border: 1px solid rgb(138, 138, 138);
            padding: 5.5px 8px !important;
            border-radius: 8px;
          }

          .PhoneInputInput:focus {
            border-color: rgba(26, 26, 26, 1);
            outline: 0.125rem solid rgba(0, 91, 211, 1) !important;
            outline-offset: 0.0625rem;
          }
        `}
      </style>
    </>
  );
};

export default CustomTextfield;