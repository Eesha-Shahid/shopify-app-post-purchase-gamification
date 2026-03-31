import { Typography } from "..";
import { CustomTabsProps } from "./types";

const CustomTabs = ({
  label,
  options,
  currentValue,
  onChange,
}: CustomTabsProps) => {
  return (
    <s-stack rowGap="small">
      {label && <Typography type="heading" text={label} size='sm' />}
      <s-stack direction="inline" columnGap="large">
        {options.map((option, index) => (
          <button
            type="button" 
            key={index}
            className={`custom-tab ${currentValue === option.value ? "active" : ""}`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
        <style>
          {`
            .custom-tab {
              border: none;
              background: transparent;
              padding: 10px 40px;
              border-radius: 1.5rem;
            }

            .custom-tab:hover {
              cursor: pointer;
              background-color: #f1f1f1;
            }

            .custom-tab.active {
              background: #EBEBEB;
              font-weight: 600;
            }
          `}
        </style>
      </s-stack>
    </s-stack>
  );
};

export default CustomTabs;
