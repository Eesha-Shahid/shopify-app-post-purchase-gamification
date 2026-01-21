import { CustomTextfield, Typography } from "../common";

interface ColorPickerProps {
  label: string;
  color: string;
  onChange: (value: string) => void;
}

const CustomColorPicker = ({ label, color, onChange }: ColorPickerProps) => {
  return (
    <s-stack rowGap="small">
      <Typography type="heading" text={label} size="sm" />
      <s-stack
        direction="inline"
        columnGap='base'
        alignItems="center"
        alignContent="center"
      >
        <s-color-picker
          value={color}
          onChange={(e) => onChange(e.currentTarget.value)}
        />
        <CustomTextfield
          prefix="#"
          width="140px"
          label="Hex Code"
          currentValue={color?.startsWith("#") ? color.slice(1) : color}
          onChange={(value) => onChange(`#${value}`)}
        />
      </s-stack>
    </s-stack>
  );
};

export default CustomColorPicker;
