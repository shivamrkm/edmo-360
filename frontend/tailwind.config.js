/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        edmo: {
          50: "#edfcfc",
          100: "#d1f7f7",
          200: "#a3f0f0",
          300: "#31cdcf",
          400: "#1aabb0",
          500: "#0f8890",
          600: "#004a59",
          700: "#003a47",
          800: "#002b35",
          900: "#001c24",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
