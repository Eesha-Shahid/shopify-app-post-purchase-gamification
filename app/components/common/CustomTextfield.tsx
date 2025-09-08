import { BlockStack, Box, Card, TextField } from "@shopify/polaris";
import { CustomInlineError, Typography } from "app/components";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { CustomTextfieldProps } from "./types";

const CustomTextfield = ({
  label,
  type,
  prefix,
  autoComplete,
  currentValue,
  onChange,
  error,
  suffix,
  multiline,
  placeholder,
  subtitle,
  width,
  min,
  max
}: CustomTextfieldProps) => {

  const renderTextfield = () => {
    if (type === "tel") {
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <label
            htmlFor={label.toLowerCase()}
            style={{
              marginBottom: "4px",
              fontWeight: 500
            }}
          >
            {label}
          </label>
          <BlockStack gap={'100'}>
            <PhoneInput
              id={label.toLowerCase()}
              international
              defaultCountry="SG"
              value={currentValue}
              onChange={(value) => onChange(value || "")}
              autoComplete={autoComplete || "off"}
            />
            <CustomInlineError error={error} />
          </BlockStack>
        </div>
      );
    }

    return (
      <TextField
        id={label.toLowerCase()}
        name={label.toLowerCase()}
        min={min}
        max={max}
        prefix={prefix}
        suffix={suffix}
        placeholder={placeholder}
        type={type || "text"}
        label={label}
        size="medium"
        value={currentValue}
        onChange={(value) => {
          if (type === "number" && value !== "") {
            let numeric = Number(value);
            if (isNaN(numeric)) return;
            
            if (min !== undefined && numeric < min) {
              numeric = min;
            }
            
            if (max !== undefined && numeric > max) {
              numeric = max;
            }
            onChange(String(numeric));
          } else {
            onChange(value);
          }
        }}
        onFocus={(e) => {
          e?.currentTarget.addEventListener("wheel", (ev) => ev.preventDefault(), { passive: false });
        }}
        autoComplete={autoComplete || "off"}
        multiline={multiline || false}
        error={error ? " " : undefined}
      />
    );
  };

  return (
    <>
      {width && subtitle
        ? <BlockStack gap={'300'}>
            <BlockStack gap={'100'}>
              <Box width={`${width}px`}>
                {renderTextfield()}
              </Box>
              <CustomInlineError error={error}/>
            </BlockStack>
            {subtitle && <Typography type="subtitle" text={subtitle}/>}
        </BlockStack>
        : width 
          ? <BlockStack gap={'100'}>
              <Box width={`${width}px`}>
                {renderTextfield()}
              </Box>
              <CustomInlineError error={error}/>
            </BlockStack>
          : <BlockStack gap={'300'}>
              <BlockStack gap={'100'}>
                {renderTextfield()}
                <CustomInlineError error={error}/>
              </BlockStack>
              {subtitle && <Typography type="subtitle" text={subtitle}/>}
            </BlockStack>
      }
      <style>
        {`
          .PhoneInputCountry, .PhoneInputInput {
            border: 1px solid rgb(138, 138, 138);
            padding: 0.5rem 0.75rem;
            border-radius: 8px;
          }

          .PhoneInputInput:focus {
            border-color: rgba(26, 26, 26, 1);
            outline: 0.125rem solid rgba(0, 91, 211, 1);
            outline-offset: 0.0625rem;
          }
          .Polaris-TextField__Spinner {
            display: none;
          }
          .Polaris-Labelled__Error {
            display: none;
          }
        `}
      </style>
    </>
  );
};

export default CustomTextfield;
