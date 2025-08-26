import { BlockStack, Divider, Text, Button } from "@shopify/polaris";
import { BlindBox, BoxMain, ScratchGame, TreasureBoxGame } from "app/components";
import { GameProvider } from "../games/treasure_box/GameContext";
import { ScratchGameProvider } from "../games/scratch_card/ScratchGameContext";

interface GamePreviewProps {
  selectedGame?: number;
}

const GamePreview = ({ selectedGame }: GamePreviewProps) => {
  const renderGame = () => {
    switch (selectedGame) {
      case 1:
        return (
          <GameProvider>
            <TreasureBoxGame />
          </GameProvider>
        );
      case 2:
        return <BoxMain />;
      case 3:
        return <BlindBox />;
      case 4:
        return (
          <ScratchGameProvider>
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
    </BlockStack>
  );
};

export default GamePreview;
