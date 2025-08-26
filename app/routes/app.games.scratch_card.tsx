import { ScratchGame } from "app/components";
import { ScratchGameProvider } from "app/components/games/scratch_card/ScratchGameContext";

const ScratchCardRoute = () => {
  return (
    <ScratchGameProvider>
      <ScratchGame />
    </ScratchGameProvider>
  );
};

export default ScratchCardRoute;
