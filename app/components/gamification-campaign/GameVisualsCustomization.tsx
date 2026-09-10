import { CustomFile, IGameVisuals } from "app/definitions/types";
import {
  CustomDropzone,
  CustomColorPicker,
  SectionLayout,
  Typography,
} from "app/components";
import { AcceptedFileType } from "app/constants/enums";
import FontSelect from "./FontSelect";

interface GameVisualsCustomizationProps {
  visuals: IGameVisuals;
  onChange: (updated: Partial<IGameVisuals>) => void;
  availableFonts: string[];
}

const IMAGE_ACCEPTED_TYPES = [
  AcceptedFileType.PNG,
  AcceptedFileType.JPEG,
  AcceptedFileType.WEBP,
];

const GameVisualsCustomization = ({
  visuals,
  onChange,
  availableFonts,
}: GameVisualsCustomizationProps) => {
  const renderColorField = (
    label: string,
    enabledKey: keyof IGameVisuals,
    colorKey: keyof IGameVisuals,
  ) => {
    const enabled = Boolean(visuals[enabledKey]);
    const color = (visuals[colorKey] as string) ?? "#000000";

    return (
      <s-stack rowGap="small">
        <s-stack
          direction="inline"
          alignItems="center"
          justifyContent="space-between"
        >
          <Typography type="heading" text={`${label} (Optional)`} size="sm" />
          <s-switch
            checked={enabled}
            onChange={(e) =>
              onChange({ [enabledKey]: (e.target as HTMLInputElement).checked })
            }
          />
        </s-stack>
        {enabled && (
          <CustomColorPicker
            label=""
            color={color.toUpperCase()}
            onChange={(value) => onChange({ [colorKey]: value.toUpperCase() })}
          />
        )}
      </s-stack>
    );
  };

  const renderImageField = (
    label: string,
    key: keyof IGameVisuals,
    recommendedDimension: string,
  ) => (
    <s-stack rowGap="small">
      <Typography type="heading" text={`${label} (Optional)`} size="sm" />
      <CustomDropzone
        label=""
        acceptedTypes={IMAGE_ACCEPTED_TYPES}
        value={
          (visuals[key] as CustomFile | null)?.url
            ? ((visuals[key] as CustomFile).url as string)
            : undefined
        }
        onChange={(file) =>
          onChange({
            [key]: file ? ({ id: null, url: file } as CustomFile) : null,
          })
        }
      />
      <s-text color="subdued">{`*Recommended dimension (${recommendedDimension}).`}</s-text>
    </s-stack>
  );

  return (
    <SectionLayout>
      <s-stack
        direction="inline"
        alignItems="center"
        justifyContent="space-between"
      >
        <Typography
          type="heading"
          text="Game Visuals Advanced Customisation (Optional)"
          size="base"
        />
        <s-switch
          checked={visuals.gameVisualsEnabled}
          onChange={(e) =>
            onChange({
              gameVisualsEnabled: (e.target as HTMLInputElement).checked,
            })
          }
        />
      </s-stack>

      {visuals.gameVisualsEnabled && (
        <s-stack rowGap="large-300">
          {renderImageField(
            "Background Image",
            "backgroundImage",
            "Width: 1920px, Height: 1080px",
          )}
          {renderImageField(
            "Background Image Mobile Version",
            "backgroundImageMobile",
            "Width: 1080px, Height: 1920px",
          )}
          {renderImageField(
            "Gift Box Closed Image",
            "giftBoxClosedImage",
            "Width: 700px, Height: 700px",
          )}
          {renderImageField(
            "Gift Box Opened Image",
            "giftBoxOpenImage",
            "Width: 750px, Height: 700px",
          )}

          <FontSelect
            id="text-font"
            label="Text Font (Optional)"
            width="250px"
            currentValue={visuals.textFont ?? "Default"}
            onChange={(value) => onChange({ textFont: value })}
            options={availableFonts}
          />
          <FontSelect
            id="button-text-font"
            label="Button Text Font (Optional)"
            width="250px"
            currentValue={visuals.buttonTextFont ?? "Default"}
            onChange={(value) => onChange({ buttonTextFont: value })}
            options={availableFonts}
          />

          {renderColorField(
            "Congratulatory Message Colour",
            "congratsMessageColorEnabled",
            "congratsMessageColor",
          )}
          {renderColorField(
            "Play Again Text Colour",
            "playAgainTextColorEnabled",
            "playAgainTextColor",
          )}
          {renderColorField(
            "Play Again Button Colour",
            "playAgainButtonColorEnabled",
            "playAgainButtonColor",
          )}
          {renderColorField(
            "Play Again Button Border Colour",
            "playAgainButtonBorderColorEnabled",
            "playAgainButtonBorderColor",
          )}
        </s-stack>
      )}
    </SectionLayout>
  );
};

export default GameVisualsCustomization;
