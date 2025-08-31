import { useEffect, useState } from "react";
import { BlockStack, Divider, Text } from "@shopify/polaris";
import { InlineBanner, ScratchGame, TreasureBoxGame } from "app/components";
import { GameProvider } from "../games/treasure_box/GameContext";
import { ScratchGameProvider } from "../games/scratch_card/ScratchGameContext";
import { ToneValue } from "app/constants/enums";
import { BlindBoxProvider } from "../games/blind_box/BlindBoxContext";
import BlindBoxGame from "../games/blind_box/BlindBoxGame";
import { Box3DProvider } from "../games/3d_box/Box3DContext";
import BoxMainGame from "../games/3d_box/BoxMainGame";
import { GamePreviewProps } from "./types";

const GamePreview: React.FC<GamePreviewProps> = ({
  selectedGame,
  prizes,
  playCount,
}) => {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [prizes, selectedGame]);

  const renderGame = () => {
    if (!prizes || prizes.length < 1) {
      setError("You need to add atleast one prize for preview.");
      return null;
    }
    // if (!prizes || (selectedGame === 3 && prizes.length !== 3)) {
    //   setError("You need to add three prizes for preview.");
    //   return null;
    // }

    // if (!prizes || (selectedGame !== 3  && prizes.length < 1)) {
    //   setError("You need to add atleast one prize for preview.");
    //   return null;
    // }

    const probabilityModePrizes = prizes.filter(
      (p) => p.winningProbability.mode === 1,
    );

    const totalProbability = probabilityModePrizes.reduce(
      (sum, p) => sum + (p.winningProbability.value || 0),
      0,
    );

    if (probabilityModePrizes.length > 0 && totalProbability !== 100) {
      setError(
        `Winning probabilities must add up to 100% (currently ${totalProbability}%)`,
      );
      return null;
    }

    switch (selectedGame) {
      case 1:
        return (
          <GameProvider>
            <TreasureBoxGame prizes={prizes} playCount={playCount} />
          </GameProvider>
        );
      case 2:
        return (
          <BlindBoxProvider prizes={prizes} playCount={playCount}>
            <div className="">
              {/* Main Game Interface */}
              <BlindBoxGame />
            </div>
          </BlindBoxProvider>
        );
      case 3:
        return (
          <div
            className="w-full h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900"
            style={{
              backgroundImage: "url('/game_assets/3d_Box/dead-forest.png')",
              backgroundSize: "cover",
            }}
          >
            <Box3DProvider prizes={prizes} playCount={playCount}>
              <BoxMainGame />
            </Box3DProvider>
          </div>
        );
      case 4:
        return (
          <ScratchGameProvider prizes={prizes} playCount={playCount}> 
            <ScratchGame />
          </ScratchGameProvider>
        );
      default:
        return (
          <Text as="p" variant="bodyMd">
            Please select a game to preview.
          </Text>
        );
    }
  };

  return (
    <BlockStack align="center" gap="400">
      <Text as="h1" variant="headingMd" fontWeight="regular">
        Preview
      </Text>
      <Divider />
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
    </BlockStack>
  );
};

export default GamePreview;
