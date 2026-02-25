import { ToneValue } from "app/constants/enums";
import { CustomInlineError, Typography } from "app/components";
import { CustomTextfieldProps } from "./types";
import PhoneInput from "react-phone-number-input";
import "app/styles/index.css";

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
  suffix,
  prefix,
  inputMode,
  placeholder,
  includeNeg = false,
}) => {
  // Unified event handler
  const handleEvent = (e: any) => {
    let value = e.target.value;

    if (type === "number" && value !== "" ) {
      const num = Number(value);
      if (!includeNeg) {
        if (!Number.isNaN(num) && num < 0) {
          value = "0";
          e.target.value = value;
        }
      }
      if (max && num > max) {
        value = max;
        e.target.value = value;
      }
      else if (min && num < min) {
        value = min;
        e.target.value = value;
      }
    }

    if (onChange) onChange(value);
    else if (onInput) onInput(value);
  };

  // Render label
  const renderLabel = () =>
    label ? (
      <s-stack direction="inline">
        <Typography type="heading" text={label} size="sm" />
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
          {...(onChange ? { onChange: handleEvent } : { onInput: handleEvent })}
        />
      );
      break;

    case "tel":
      if (!onChange) return null;
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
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
            <PhoneInput
              id={label?.toLowerCase()}
              autocomplete="off"
              international
              defaultCountry="SG"
              value={currentValue}
              onChange={(value) => onChange(value || "")}
            />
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
          /* Hide Shopify number field chevrons */
          .connected-right .number-controls .chevrons {
            display: none !important;
          }

          /* PhoneInput styles */
          .PhoneInput {
            display: flex;
            align-items: center;
          }
          .PhoneInputInput {
            flex: 1;
            min-width: 0;
          }
          .PhoneInputCountryIcon {
            width: calc(1em * 1.5);
            height: 1em;
          }
          .PhoneInputCountryIcon--square {
            width: 1em;
          }
          .PhoneInputCountryIcon--border {
            background-color: rgba(0,0,0,0.1);
            box-shadow: 0 0 0 1px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(0,0,0,0.5);
          }
          .PhoneInputCountryIconImg {
            display: block;
            width: 100%;
            height: 100%;
          }
          .PhoneInputInternationalIconPhone { opacity: 0.8; }
          .PhoneInputInternationalIconGlobe { opacity: 0.65; }
          .PhoneInputCountry, .PhoneInputInput {
            border: 1px solid rgb(138, 138, 138);
            padding: 0.5rem 0.75rem;
            border-radius: 8px;
          }
          .PhoneInputInput:focus {
            border-color: rgba(26,26,26,1);
            outline: 0.125rem solid rgba(0,91,211,1);
            outline-offset: 0.0625rem;
          }
        `}
      </style>
    </>
  );
};

export default CustomTextfield;
