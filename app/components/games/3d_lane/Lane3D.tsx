import React, { useEffect } from "react";
import LaneGame3D from "./LaneGame3D";
import { LaneGameProvider } from "./LaneGameContext";
import LaneGameLogic from "./LaneGameLogic";
import LaneGameUI from "./LaneGameUI";

interface OriginalStyles {
  overflow: string;
  touchAction: string;
  height: string;
  position: string;
}

const Lane3D: React.FC = () => {
  // Set up mobile viewport and prevent scrolling
  useEffect(() => {
    // Set viewport meta tag for mobile
    let viewport = document.querySelector(
      "meta[name=viewport]",
    ) as HTMLMetaElement;
    if (!viewport) {
      viewport = document.createElement("meta");
      viewport.name = "viewport";
      document.head.appendChild(viewport);
    }
    viewport.content =
      "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover";

    // Set CSS custom properties for full viewport
    document.documentElement.style.setProperty(
      "--vh",
      `${window.innerHeight * 0.01}px`,
    );

    // Update on resize
    const updateVH = (): void => {
      document.documentElement.style.setProperty(
        "--vh",
        `${window.innerHeight * 0.01}px`,
      );
    };
    window.addEventListener("resize", updateVH);

    // Prevent scrolling and zooming on mobile
    const preventDefaultTouch = (e: Event): void => {
      e.preventDefault();
    };

    const preventDefaultWheel = (e: Event): void => {
      e.preventDefault();
    };

    // Add styles to prevent scrolling
    const originalStyle: OriginalStyles = {
      overflow: document.body.style.overflow,
      touchAction: document.body.style.touchAction,
      height: document.body.style.height,
      position: document.body.style.position,
    };

    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    document.body.style.height = "100vh";
    document.body.style.position = "fixed";
    document.body.style.width = "100%";

    // Prevent pull-to-refresh and other touch behaviors
    document.addEventListener("touchmove", preventDefaultTouch, {
      passive: false,
    });
    document.addEventListener("wheel", preventDefaultWheel, { passive: false });
    document.addEventListener("gesturestart", preventDefaultTouch, {
      passive: false,
    });
    document.addEventListener("gesturechange", preventDefaultTouch, {
      passive: false,
    });
    document.addEventListener("gestureend", preventDefaultTouch, {
      passive: false,
    });

    return () => {
      // Cleanup: restore original styles
      document.body.style.overflow = originalStyle.overflow;
      document.body.style.touchAction = originalStyle.touchAction;
      document.body.style.height = originalStyle.height;
      document.body.style.position = originalStyle.position;
      document.body.style.width = "";

      document.removeEventListener("touchmove", preventDefaultTouch);
      document.removeEventListener("wheel", preventDefaultWheel);
      document.removeEventListener("gesturestart", preventDefaultTouch);
      document.removeEventListener("gesturechange", preventDefaultTouch);
      document.removeEventListener("gestureend", preventDefaultTouch);
      window.removeEventListener("resize", updateVH);
    };
  }, []);

  const handleTouch = (e: React.TouchEvent): void => {
    e.preventDefault();
  };

  return (
    <LaneGameProvider>
      <div
        data-game-container
        className="w-screen h-screen overflow-hidden bg-gray-900 relative"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          minHeight: "calc(var(--vh, 1vh) * 100)",
          touchAction: "manipulation",
          userSelect: "none",
          WebkitUserSelect: "none",
          WebkitTouchCallout: "none",
          WebkitTapHighlightColor: "transparent",
          overscrollBehavior: "none",
        }}
        onTouchStart={handleTouch}
        onTouchMove={handleTouch}
        onTouchEnd={handleTouch}
      >
        <LaneGame3D />
        <LaneGameLogic />
        <LaneGameUI />
      </div>
    </LaneGameProvider>
  );
};

export default Lane3D;
