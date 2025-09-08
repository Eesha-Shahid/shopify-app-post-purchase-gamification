import React from "react";
import { GAME_CONFIG, IMAGE_PATHS } from "./GameConfig";

interface PipeProps {
  x: number;
  topHeight: number;
}

const Pipe: React.FC<PipeProps> = ({ x, topHeight }) => {
  const bottomHeight =
    GAME_CONFIG.GAME_HEIGHT - topHeight - GAME_CONFIG.PIPE_GAP;

  return (
    <>
      {/* Top pipe - uses pipe_up.png */}
      <div
        className="absolute"
        style={{
          left: `${x}px`,
          top: "0px",
          width: `${GAME_CONFIG.PIPE_WIDTH}px`,
          height: `${topHeight}px`,
          backgroundImage: `url(${IMAGE_PATHS.PIPE_UP})`,
          backgroundSize: `${GAME_CONFIG.PIPE_WIDTH}px auto`, // Maintain aspect ratio
          backgroundRepeat: "repeat-y", // Repeat vertically to fill height
          backgroundPosition: "top center",
        }}
      ></div>

      {/* Bottom pipe - uses pipe_down.png */}
      <div
        className="absolute"
        style={{
          left: `${x}px`,
          bottom: "0px",
          width: `${GAME_CONFIG.PIPE_WIDTH}px`,
          height: `${bottomHeight}px`,
          backgroundImage: `url(${IMAGE_PATHS.PIPE_DOWN})`,
          backgroundSize: `${GAME_CONFIG.PIPE_WIDTH}px auto`, // Maintain aspect ratio
          backgroundRepeat: "repeat-y", // Repeat vertically to fill height
          backgroundPosition: "bottom center",
        }}
      ></div>
    </>
  );
};

export default Pipe;
