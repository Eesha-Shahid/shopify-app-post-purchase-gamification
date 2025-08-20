import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        flappy: ["FlappyFont", "sans-serif"],
        whack: ["WhackFont", "sans-serif"],
        scratch: ["ScratchFont", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
