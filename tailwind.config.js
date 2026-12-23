/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "var(--pl-bg, #FAF9F6)",
        ink: "var(--pl-text, #1A1A1A)",
        muted: "var(--pl-text-muted, #666666)",
        border: "var(--pl-border, #E7E5E4)",
        accent: "var(--pl-accent, #D97706)",
        accentHover: "var(--pl-accent-hover, #B45309)",
        surface: "var(--pl-surface, #FFFFFF)",
        success: "var(--pl-success, #16A34A)",
        danger: "var(--pl-danger, #DC2626)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
        display: ["Plus Jakarta Sans", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "18px",
        pill: "9999px",
      },
      boxShadow: {
        soft: "0 10px 30px -12px rgba(0, 0, 0, 0.18)",
        card: "0 1px 2px 0 rgba(0, 0, 0, 0.06), 0 10px 24px -12px rgba(0, 0, 0, 0.22)",
      },
    },
  },
  plugins: [],
};
