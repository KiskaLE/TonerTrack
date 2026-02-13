import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Manrope", "ui-sans-serif", "system-ui"]
      },
      boxShadow: {
        soft: "0 14px 30px rgba(15,23,42,0.12)",
        glow: "0 0 0 1px rgba(14,165,233,0.2), 0 8px 24px rgba(14,165,233,0.15)"
      },
      colors: {
        brand: {
          50: "#ecfeff",
          100: "#cffafe",
          500: "#06b6d4",
          600: "#0891b2"
        }
      }
    }
  },
  plugins: []
} satisfies Config;
