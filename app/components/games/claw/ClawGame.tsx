import React from "react";
import { ClawGameProvider } from "./ClawContext";
import ClawMachine from "./ClawMachine";
import PrizeReveal from "./PrizeReveal";

const ClawGame: React.FC = () => {
  return (
    <ClawGameProvider>
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center p-4">
        <ClawMachine />
        <PrizeReveal />
      </div>
    </ClawGameProvider>
  );
};

export default ClawGame;
