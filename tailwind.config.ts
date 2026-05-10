import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        "flag-green": {
          DEFAULT: "hsl(var(--flag-green))",
          foreground: "hsl(var(--flag-green-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
        hl: {
          gold: "hsl(var(--hl-gold))",
          blue: "hsl(var(--hl-blue))",
          green: "hsl(var(--hl-green))",
          rose: "hsl(var(--hl-rose))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
        "gold-glow": {
          "0%, 100%": {
            textShadow:
              "0 0 8px hsl(var(--secondary) / 0.45), 0 0 18px hsl(var(--secondary) / 0.25)",
          },
          "50%": {
            textShadow:
              "0 0 16px hsl(var(--secondary) / 0.85), 0 0 36px hsl(var(--secondary) / 0.55), 0 0 60px hsl(var(--secondary) / 0.3)",
          },
        },
        "aurora-drift-1": {
          "0%": { transform: "translate(-6%, -4%) scale(1)" },
          "100%": { transform: "translate(10%, 8%) scale(1.15)" },
        },
        "aurora-drift-2": {
          "0%": { transform: "translate(8%, 6%) scale(1.1)" },
          "100%": { transform: "translate(-10%, -6%) scale(0.95)" },
        },
        "aurora-drift-3": {
          "0%": { transform: "translate(-50%, -8%) scale(1)" },
          "100%": { transform: "translate(-44%, 10%) scale(1.18)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "gold-glow": "gold-glow 3s ease-in-out infinite",
        "aurora-drift-1": "aurora-drift-1 24s ease-in-out infinite alternate",
        "aurora-drift-2": "aurora-drift-2 30s ease-in-out infinite alternate",
        "aurora-drift-3": "aurora-drift-3 36s ease-in-out infinite alternate",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
