import { ToneValue } from "app/constants/enums";
import { TypographyProps } from "./types";

const Typography = ({ text, size, tone, style }: TypographyProps) => {
  const fontSize = size === 'small' ? '0.9rem' : size === 'base' ? '1.1rem' : '1.25rem'
  const fontWeight = size === 'small' ? '500' : size === 'base' ? '500' : '600'
  const color = tone === ToneValue.Critical ? "rgb(250, 0, 0)" : 'black'
  return (
    <text style={{ fontSize, color, fontWeight, ...style }}>{text}</text>
  )
}

export default Typography;