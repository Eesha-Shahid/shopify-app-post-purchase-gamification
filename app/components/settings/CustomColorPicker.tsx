import { Typography } from "../common";
import Colorful from "@uiw/react-color-colorful";
// import { hsvaToHex } from "@uiw/color-convert";
import { CallbackEvent } from "@shopify/polaris-types";
interface ColorPickerProps {
  label: string;
  color: string;
  onChange: (value: string) => void;
}

type HSVA = {
  h: number; // 0–360
  s: number; // 0–100
  v: number; // 0–100
  a?: number; // 0–1 (optional)
};

export const hsvaToHex = ({ h, s, v }: HSVA): string => {
  s /= 100;
  v /= 100;

  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

  let r = 0, g = 0, b = 0;

  if (h >= 0 && h < 60) {
    r = c; g = x; b = 0;
  } else if (h < 120) {
    r = x; g = c; b = 0;
  } else if (h < 180) {
    r = 0; g = c; b = x;
  } else if (h < 240) {
    r = 0; g = x; b = c;
  } else if (h < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  const toHex = (n: number) => {
    const hex = Math.round((n + m) * 255).toString(16);
    return hex.padStart(2, "0");
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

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
