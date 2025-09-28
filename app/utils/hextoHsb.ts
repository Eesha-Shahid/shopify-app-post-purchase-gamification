import { hexToRgb } from "@shopify/polaris";

export interface HSBColor {
  hue: number;
  saturation: number;
  brightness: number;
}

// Helper function to convert hex to HSB
export const hexToHsb = (hex: string): HSBColor => {
  const rgb = hexToRgb(hex);
  if (!rgb) {
    return { hue: 0, saturation: 0, brightness: 0 };
  }
  const { red, green, blue } = rgb;
  const max = Math.max(red, green, blue) / 255;
  const min = Math.min(red, green, blue) / 255;
  const delta = max - min;
  let hue = 0;
  const brightness = max;
  const saturation = max === 0 ? 0 : delta / max;

  if (delta !== 0) {
    if (max === red / 255) {
      hue = ((green / 255 - blue / 255) / delta) % 6;
    } else if (max === green / 255) {
      hue = (blue / 255 - red / 255) / delta + 2;
    } else {
      hue = (red / 255 - green / 255) / delta + 4;
    }
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  return {
    hue,
    saturation,
    brightness,
  };
};
