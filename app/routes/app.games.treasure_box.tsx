import { TreasureBoxGame } from "app/components";
import { GameProvider } from "app/components/games/treasure_box/GameContext";

const TreasureBoxRoute = () => {
  return (
    <GameProvider>
      <TreasureBoxGame />
    </GameProvider>
  );
};

export default TreasureBoxRoute;
