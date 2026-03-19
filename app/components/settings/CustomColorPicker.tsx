import { Typography } from "../common";
import Colorful from "@uiw/react-color-colorful";
import { hsvaToHex } from "@uiw/color-convert";
import { CallbackEvent } from "@shopify/polaris-types";
interface ColorPickerProps {
  label: string;
  color: string;
  onChange: (value: string) => void;
}

const CustomColorPicker = ({ label, color, onChange }: ColorPickerProps) => {
  return (
    <>
      <s-stack rowGap="small">
        <Typography type="heading" text={label} size="sm" />
        <s-stack direction="inline" alignItems="center" alignContent="center" gap="base">
          <Colorful
            color={color}
            defaultValue={"#000000"}
            disableAlpha={true}
            onChange={(color) => {
              onChange(hsvaToHex(color.hsva))
            }}
          />
          <div className="w-1/5 flex flex-col gap-3">
            <Typography type="heading" text="Hex Code" size="sm" />
            <s-text-field
              autocomplete="off"
              required={true}
              value={color?.startsWith("#") ? color.slice(1) : color}
              onChange={(event: CallbackEvent<"s-text-field">) => {
                const value = (event.target as HTMLInputElement)?.value;
                onChange(`#${value}`)
              }}
              prefix={"#"}
            />
          </div>
        </s-stack>
      </s-stack>
      <style>
        {`
        .w-color-interactive {
          cursor: pointer !important;
        }
      `}
      </style>
    </>
  );
};

export default CustomColorPicker;
