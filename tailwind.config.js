/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: "#0b0f17",
          card: "#121826",
          raised: "#1a2233",
          border: "#243049",
        },
        accent: {
          DEFAULT: "#22d3ee",
          dim: "#0e7490",
        },
        win: "#22c55e",
        loss: "#ef4444",
        pending: "#eab308",
        upcoming: "#3b82f6",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
}