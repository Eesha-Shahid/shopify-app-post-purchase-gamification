import React from "react";
import { BlindBoxProvider } from "./BlindBoxContext";
import BlindBoxGame from "./BlindBoxGame";
import { BlindBoxProps } from "./types";

const BlindBox:React.FC<BlindBoxProps> = ({ prizes, playCount }) => {
  return (
    <BlindBoxProvider prizes={prizes} playCount={playCount} widgetSettings={null}>
      <div className="">
        {/* Main Game Interface */}
        <BlindBoxGame />
      </div>
    </BlindBoxProvider>
  );
};

export default BlindBox;
