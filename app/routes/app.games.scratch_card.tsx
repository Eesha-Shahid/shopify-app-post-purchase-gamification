import ScratchGame from "./games/scratch_card/ScratchGame";
import { ScratchGameProvider } from "./games/scratch_card/ScratchGameContext";

const ScratchCardRoute = () => {
  return (
    <ScratchGameProvider>
      <ScratchGame />
    </ScratchGameProvider>
  );
};

export default ScratchCardRoute;
