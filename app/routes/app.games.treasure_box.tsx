import TreasureBoxGame from "./games/treasure_box/TreasureBoxGame";
import { GameProvider } from "./games/treasure_box/GameContext";

const TreasureBoxRoute = () => {
  return (
    <GameProvider>
      <TreasureBoxGame />
    </GameProvider>
  );
};

export default TreasureBoxRoute;
