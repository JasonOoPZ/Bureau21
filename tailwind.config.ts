import type { Config } from "tailwindcss";

/** A colour backed by a channel-triplet CSS variable from globals.css. */
const token = (name: string) => `rgb(var(--t-${name}) / <alpha-value>)`;

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Theme-aware design tokens (see "Design tokens" in globals.css).
      colors: {
        surface: {
          DEFAULT: token("surface"),
          raised: token("surface-raised"),
          sunken: token("surface-sunken"),
        },
        edge: { DEFAULT: token("edge"), strong: token("edge-strong") },
        ink: {
          DEFAULT: token("ink"),
          muted: token("ink-muted"),
          faint: token("ink-faint"),
        },
        accent: { DEFAULT: token("accent"), ink: token("accent-ink") },
        glow: token("glow"),
        danger: token("danger"),
        success: token("success"),
        warning: token("warning"),
        backdrop: token("backdrop"),
      },
      borderRadius: {
        chip: "var(--t-radius-chip)",
        control: "var(--t-radius-control)",
        panel: "var(--t-radius-panel)",
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
};

export default config;
