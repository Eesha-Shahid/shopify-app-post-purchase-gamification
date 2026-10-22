import { useEffect, useState } from "react";
import { GameProvider } from "../games/treasure_box/GameContext";
import { ScratchGameProvider } from "../games/scratch_card/ScratchGameContext";
import { ToneValue } from "app/constants/enums";
import { BlindBoxProvider } from "../games/blind_box/BlindBoxContext";
import BlindBoxGame from "../games/blind_box/BlindBoxGame";
import { Box3DProvider } from "../games/3d_box/Box3DContext";
import BoxMainGame from "../games/3d_box/BoxMainGame";
import { GamePreviewProps } from "./types";
import { IPrize, IScopedResource } from "app/definitions/types";
import { IWidgetSettings } from "../games/types";
import {
  InlineBanner,
  ScratchGame,
  TreasureBoxGame,
  Typography,
} from "app/components";
import { GachaponProvider } from "../games/gachapon/GachaponContext";
import GachaponLogic from "../games/gachapon/GachaponLogic";
import GachaponGame from "../games/gachapon/GachaponGame";

const dummyPrizes: IPrize[] = [
  {
    id: 1,
    type: 1,
    name: "Dummy Coupon",
    discountCode: "FREE30%OFF",
    winningProbability: { mode: 1, value: 30 },
    imageFile: null,
  },
  {
    id: 2,
    type: 4,
    name: "No Prize",
    winningProbability: { mode: 1, value: 60 },
    imageFile: null,
  },
  {
    id: 3,
    type: 3,
    name: "Custom Surprise",
    winningProbability: { mode: 1, value: 10 },
    imageFile: null,
  },
];

const GamePreview = ({
  selectedGame,
  prizes,
  playCount,
  settings,
  creditPerAmount = 100,
  scopeType,
  scopedResources,
  gameVisuals
}: GamePreviewProps) => {
  const [error, setError] = useState<string | null>(null);

  const widgetSettings = {
    ...settings,
    creditPerAmount,
    scopeType,
    scopedResources,
  } as IWidgetSettings & { 
    creditPerAmount: number;
    scopeType?: "ALL" | "SPECIFIC";
    scopedResources?: IScopedResource[] | null;
  };

  const activeVisuals =
    gameVisuals?.gameVisualsEnabled && (selectedGame === 1 || selectedGame === 2)
      ? gameVisuals
      : undefined;

  useEffect(() => {
    setError(null);
  }, [prizes, selectedGame]);

  const renderGame = () => {
    let validPrizes = prizes;

    const probabilityModePrizes = prizes.filter(
      (p) => p.winningProbability.mode === 1,
    );

    const totalProbability = probabilityModePrizes.reduce(
      (sum, p) => sum + (p.winningProbability.value || 0),
      0,
    );

    if (
      !prizes ||
      prizes.length < 1 ||
      (probabilityModePrizes.length > 0 && totalProbability !== 100)
    ) {
      validPrizes = dummyPrizes;
    }

    switch (selectedGame) {
      case 1:
        return (
          <GameProvider>
            <TreasureBoxGame
              prizes={validPrizes}
              playCount={playCount}
              widgetSettings={widgetSettings}
              gameVisuals={activeVisuals}
            />
          </GameProvider>
        );
      case 2:
        return (
          <BlindBoxProvider
            prizes={validPrizes}
            playCount={playCount}
            widgetSettings={widgetSettings}
          >
            <div className="">
              {/* Main Game Interface */}
              <BlindBoxGame gameVisuals={activeVisuals} />
            </div>
          </BlindBoxProvider>
        );
      case 3:
        return (
          <div
            className="w-full bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900"
            style={{
              backgroundImage: "url('/game_assets/3d_Box/dead-forest.webp')",
              backgroundSize: "cover",
            }}
          >
            <Box3DProvider
              prizes={validPrizes}
              playCount={playCount}
              widgetSettings={widgetSettings}
            >
              <BoxMainGame />
            </Box3DProvider>
          </div>
        );
      case 4:
        return (
          <ScratchGameProvider
            prizes={validPrizes}
            playCount={playCount}
            widgetSettings={widgetSettings}
          >
            <ScratchGame />
          </ScratchGameProvider>
        );
      case 5:
        return (
          <GachaponProvider
            prizes={validPrizes}
            playCount={playCount}
            widgetSettings={widgetSettings}
          >
            <GachaponLogic>
              <GachaponGame />
            </GachaponLogic>
          </GachaponProvider>
        );
      default:
        return (
          <InlineBanner
            message={"Please select a game to preview."}
            tone={ToneValue.Critical}
          />
        );
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        gap: "16px",
        width: "100%",
      }}
    >
      <Typography type="heading" text="Preview" size="base" />
      <hr
        style={{
          width: "100%",
          border: "none",
          borderTop: "1px solid var(--p-color-border, #e1e3e5)",
        }}
      />
      {error ? (
        <InlineBanner message={error} tone={ToneValue.Critical} />
      ) : (
        <div
          style={{
            position: "relative",
            width: "100%",
            borderRadius: "16px",
            overflow: "hidden",
            boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
            margin: "0 auto",
          }}
        >
          {/* Game */}
          {renderGame()}
        </div>
      )}
    </div>
  );
};

export default GamePreview;
