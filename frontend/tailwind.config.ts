import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: "#115E2B",
          hover: "#0D4A22",
          soft: "#E9F4EA",
        },
        ink: {
          DEFAULT: "#142419",
          muted: "#4B5D52",
        },
      },
    },
  },
  plugins: [],
};

export default config;
