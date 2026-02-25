import React, { FC } from "react";
import { Box3DProvider } from "./Box3DContext";
import BoxMainGame from "./BoxMainGame";
import { useRouteLoaderData } from "react-router";
import { IWidgetSettings } from "../types";

const BoxMain: FC = () => {
  const { settings } = useRouteLoaderData('app/settings') as { settings: IWidgetSettings };

  return (
    <div
      className="w-full h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900"
      style={{
        backgroundImage: "url('/game_assets/3d_Box/dead-forest.webp')",
        backgroundSize: "cover",
      }}
    >
      <Box3DProvider
        playCount={0}
        widgetSettings={{...settings, creditPerAmount: 10}}
        prizes={[
          {
            id: 1,
            name: 'Coupon Prize',
            type: 1,
            discountCode: 'prize1',
            winningProbability: {
              mode: 1,
              value: 30
            },
            imageFile: null
          },
          {
            id: 2,
            name: 'Empty Prize',
            type: 4,
            winningProbability: {
              mode: 1,
              value: 50
            },
            imageFile: null
          },
          {
            id: 3,
            name: 'Prize 3',
            type: 3,
            winningProbability: {
              mode: 1,
              value: 20
            },
            imageFile: null
          }
        ]}
      >
        <BoxMainGame />
      </Box3DProvider>
    </div>
  );
};

export default BoxMain;
