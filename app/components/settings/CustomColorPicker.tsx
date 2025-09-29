import {
  BlockStack,
  Box,
  ColorPicker,
  hsbToHex,
  InlineStack,
  Text,
  TextField,
} from "@shopify/polaris";

interface ColorPickerProps {
  label: string;
  color: { hue: number; saturation: number; brightness: number };
  onChange: (color: {
    hue: number;
    saturation: number;
    brightness: number;
  }) => void;
}

const CustomColorPicker = ({ label, color, onChange }: ColorPickerProps) => {
  return (
    <BlockStack gap="300">
      <Text as="h3" variant="bodyLg">
        {label}
      </Text>
      <InlineStack gap="800" blockAlign="center">
        <ColorPicker onChange={onChange} color={color} />
        <Box width="120px">
          <TextField
            label="Hex Colour Code"
            value={hsbToHex(color).toUpperCase()}
            onChange={() => {}}
            autoComplete="off"
            readOnly
            selectTextOnFocus
          />
        </Box>
      </InlineStack>
    </BlockStack>
  );
};

export default CustomColorPicker;
