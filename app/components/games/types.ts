import { ScreenPosition } from "app/constants/enums";

export interface IWidgetSettings {
  iconDisplay: string;
  iconBg: string;
  iconColor: string;
  position: ScreenPosition;
  verticalPosVal: number;
  horizontalPosVal: number;
}