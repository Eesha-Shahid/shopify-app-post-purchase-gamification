import "./App.css";
import { useEffect } from "react";
import { useGameStore } from "@src/stores/useGameStore";
import { ErrorBanner, Loader, ScratchGame, TreasureBoxGame } from "@src/components";
import { Box3DProvider } from "./components/3d_box/Box3DContext";
import BoxMainGame from "./components/3d_box/BoxMainGame";
import { BlindBoxProvider } from "./components/blind_box/BlindBoxContext";
import BlindBoxGame from "./components/blind_box/BlindBoxGame";
import { ScratchGameProvider } from "./components/scratch_card/ScratchGameContext";
import { GameProvider } from "./components/treasure_box/GameContext";

function App() {
  const gameData = useGameStore((s) => s.gameData);
  const gameType = useGameStore((state) => state.selectedGame);
  const fetchGameData = useGameStore((s) => s.fetchGameData);

  useEffect(() => {
    fetchGameData();
  }, []);

  if (gameData.loading) {
    return <Loader />
  } 

  if (gameData.error) {
    return (
      <ErrorBanner
        message={gameData.error}
        button={
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-red-500 text-white rounded-lg shadow-md transition"
          >
            Retry
          </button>
        }
      />
    );
  }

  switch (gameType) {
    case 1:
      return (
        <GameProvider>
          <TreasureBoxGame />
        </GameProvider>
      );
    case 2:
      return (
        <BlindBoxProvider>
          <BlindBoxGame />
        </BlindBoxProvider>
      );
    case 3:
      return (
        <Box3DProvider>
          <BoxMainGame />
        </Box3DProvider>
      );
    case 4:
      return (
        <ScratchGameProvider>
          <ScratchGame />
        </ScratchGameProvider>
      );
    default:
      return null;
  }
}

export default App;
