import { ToneValue } from "app/constants/enums";
import { Typography } from "..";
import { CustomSelectProps } from "./types";

const CustomSelect = ({
  id,
  label,
  icon,
  detail,
  options,
  width,
  currentValue,
  onChange,
  required,
  error,
}: CustomSelectProps) => {
  const hasOptions = options && options.length > 0;

  const renderLabel = () => (
    <s-stack direction="inline" alignItems='center'>
      {label && <Typography type="heading" text={label} size='sm' />}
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
  )

  const renderSelect = () => (
    <s-select
      id={id}
      icon={icon}
      labelAccessibilityVisibility='exclusive'
      value={currentValue}
      onChange={(e) => onChange((e.target as HTMLSelectElement).value)}
      error={error}
    >
      {hasOptions ? (
        options.map((option) => (
          <s-option key={option.value} value={option.value}>
            {option.label}
          </s-option>
        ))
      ) : (
        <s-option>No options available</s-option>
      )}
      disabled={!hasOptions}
    </s-select>
  )

  const renderField = (children: React.ReactNode) => {
    if (!label && !detail) {
      return (
        <>{children}</>
      )
    }
    return (
      <s-stack gap="small">
        {label && renderLabel()}
        {children}
        {detail && <s-text color="subdued">{detail}</s-text>}
      </s-stack>
    )
  }

  return (
    <>
      {width !== undefined ? (
        <>
          {renderField(
            <s-stack maxInlineSize={width}>
              {renderSelect()}
            </s-stack>
          )}
        </>
      ) : (
        <>
          {renderField(
            <>
              {renderSelect()}
            </>
          )}
        </>
      )}
    </>
  );
};

export default CustomSelect;
