import { ToneValue } from "app/constants/enums";
import { TypographyProps } from "./types";

const Typography = ({ text, size, tone, style, type }: TypographyProps) => {
  const fontSize =
    size === "xs"
      ? "0.7rem"
      : size === "sm"
        ? "0.9rem"
        : size === "base"
          ? "1.1rem"
          : size === "lg"
            ? "1.25rem"
            : size === 'xl'
              ? "1.65rem"
              : "2.25rem"

  const fontWeight =
    type === "heading" ? (size === "lg" ? "600" : "500") : "normal";

  const color =
    tone === ToneValue.Critical
      ? "rgb(250, 0, 0)"
      : tone === "subdued"
        ? "#494949"
        : "black";

  return <text style={{ fontSize, color, fontWeight, ...style }}>{text}</text>;
};

export default Typography;
