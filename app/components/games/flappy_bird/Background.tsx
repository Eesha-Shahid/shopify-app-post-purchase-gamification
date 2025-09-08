import React from "react";
import { IMAGE_PATHS } from "./GameConfig";

const Background: React.FC = () => {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Sky background with local image */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `url(${IMAGE_PATHS.SKY})`,
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center",
        }}
      ></div>
    </div>
  );
};

export default Background;
