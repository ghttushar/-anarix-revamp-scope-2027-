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
      fontFamily: {
        heading: ["var(--font-heading)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      /* Type scale = the old design's (new-page-old-design / anarix-ui: rem against an 11px root), so new screens
         and the ported ones read the same. Expressed against this app's 18px root, so only type changes, not spacing:
         2xs 11 (1rem) · caption 12.1 (1.1rem) · xs 13.2 (1.2rem, body/tables) · sm 14.3 (1.3rem) · base 15.4 (1.4rem)
         · lg/xl 17.6 (1.6rem, section headings) · 2xl 22 (2rem, page titles) · 3xl 26.4 (2.4rem, big KPI values).
         11px is the floor; no text-[Npx]. */
      fontSize: {
        // --table-bump (index.css) is 2px inside tables and 0 everywhere else, so table text sits 2px above the scale.
        "2xs": ["calc(0.6111rem + var(--table-bump, 0px))", { lineHeight: "calc(0.8889rem + var(--table-bump, 0px) / 2)" }],
        caption: ["calc(0.6722rem + var(--table-bump, 0px))", { lineHeight: "calc(0.9444rem + var(--table-bump, 0px) / 2)" }],
        xs: ["calc(0.7333rem + var(--table-bump, 0px))", { lineHeight: "calc(1.0556rem + var(--table-bump, 0px) / 2)" }],
        sm: ["calc(0.7944rem + var(--table-bump, 0px))", { lineHeight: "calc(1.1111rem + var(--table-bump, 0px) / 2)" }],
        base: ["calc(0.8556rem + var(--table-bump, 0px))", { lineHeight: "calc(1.2222rem + var(--table-bump, 0px) / 2)" }],
        lg: ["calc(0.9778rem + var(--table-bump, 0px))", { lineHeight: "calc(1.3333rem + var(--table-bump, 0px) / 2)" }],
        xl: ["calc(0.9778rem + var(--table-bump, 0px))", { lineHeight: "calc(1.3333rem + var(--table-bump, 0px) / 2)" }],
        "2xl": ["calc(1.2222rem + var(--table-bump, 0px))", { lineHeight: "calc(1.5556rem + var(--table-bump, 0px) / 2)" }],
        "3xl": ["calc(1.4667rem + var(--table-bump, 0px))", { lineHeight: "calc(1.7778rem + var(--table-bump, 0px) / 2)" }],
        "4xl": ["calc(1.8333rem + var(--table-bump, 0px))", { lineHeight: "calc(2.2222rem + var(--table-bump, 0px) / 2)" }],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        surface: "hsl(var(--surface))",
        // Text tones (with foreground = strong, muted-foreground = muted)
        body: "hsl(var(--text-body))",
        faint: "hsl(var(--text-faint))",
        line2: "hsl(var(--line-2))",
        tint: { DEFAULT: "hsl(var(--tint))", line: "hsl(var(--tint-line))" },
        /* palette:start */
        peri: { "25": "hsl(var(--peri-25))", "50": "hsl(var(--peri-50))", "100": "hsl(var(--peri-100))", "150": "hsl(var(--peri-150))", "200": "hsl(var(--peri-200))", "300": "hsl(var(--peri-300))", "400": "hsl(var(--peri-400))", "500": "hsl(var(--peri-500))", "600": "hsl(var(--peri-600))", "700": "hsl(var(--peri-700))", "800": "hsl(var(--peri-800))", "900": "hsl(var(--peri-900))" },
        haze: { "25": "hsl(var(--haze-25))", "50": "hsl(var(--haze-50))", "75": "hsl(var(--haze-75))", "100": "hsl(var(--haze-100))", "125": "hsl(var(--haze-125))", "150": "hsl(var(--haze-150))", "175": "hsl(var(--haze-175))", "200": "hsl(var(--haze-200))", "225": "hsl(var(--haze-225))", "250": "hsl(var(--haze-250))", "300": "hsl(var(--haze-300))", "350": "hsl(var(--haze-350))", "400": "hsl(var(--haze-400))", "450": "hsl(var(--haze-450))", "500": "hsl(var(--haze-500))", "550": "hsl(var(--haze-550))", "600": "hsl(var(--haze-600))", "650": "hsl(var(--haze-650))", "700": "hsl(var(--haze-700))", "750": "hsl(var(--haze-750))", "800": "hsl(var(--haze-800))", "850": "hsl(var(--haze-850))", "900": "hsl(var(--haze-900))" },
        grey: { "0": "hsl(var(--grey-0))", "50": "hsl(var(--grey-50))", "100": "hsl(var(--grey-100))", "150": "hsl(var(--grey-150))", "200": "hsl(var(--grey-200))", "250": "hsl(var(--grey-250))", "300": "hsl(var(--grey-300))", "350": "hsl(var(--grey-350))", "400": "hsl(var(--grey-400))", "450": "hsl(var(--grey-450))", "500": "hsl(var(--grey-500))", "600": "hsl(var(--grey-600))", "700": "hsl(var(--grey-700))", "800": "hsl(var(--grey-800))", "900": "hsl(var(--grey-900))", "1000": "hsl(var(--grey-1000))" },
        info: { "400": "hsl(var(--info-400))", "500": "hsl(var(--info-500))", "600": "hsl(var(--info-600))", "700": "hsl(var(--info-700))" },
        danger: { "50": "hsl(var(--danger-50))", "300": "hsl(var(--danger-300))", "400": "hsl(var(--danger-400))", "500": "hsl(var(--danger-500))", "600": "hsl(var(--danger-600))" },
        positive: { "50": "hsl(var(--positive-50))", "100": "hsl(var(--positive-100))", "150": "hsl(var(--positive-150))", "500": "hsl(var(--positive-500))", "600": "hsl(var(--positive-600))" },
        caution: { "50": "hsl(var(--caution-50))", "300": "hsl(var(--caution-300))", "400": "hsl(var(--caution-400))", "500": "hsl(var(--caution-500))", "600": "hsl(var(--caution-600))" },
        /* palette:end */
        hover: "hsl(var(--hover))",
        selected: "hsl(var(--selected))",
        // Chips: fill / outline opacity come from --control-alpha / --control-border-alpha (0 inside a kit sheet = ghost).
        control: { DEFAULT: "hsl(var(--control) / var(--control-alpha))", border: "hsl(var(--control-border) / var(--control-border-alpha))" },
        field: "hsl(var(--field))",
        track: "hsl(var(--track))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          // Contrast roles (WCAG 2.2 AA): hover fill, readable blue text/links, and the solid selection tint.
          hover: "hsl(var(--primary-hover))",
          text: "hsl(var(--primary-text))",
          tint: "hsl(var(--primary-tint))",
        },
        // Control outlines (inputs, chips, outline buttons): 3:1 against card, canvas and well.
        "line-strong": "hsl(var(--line-strong))",
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
          text: "hsl(var(--destructive-text))",
          tint: "hsl(var(--destructive-tint))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
          tint: "hsl(var(--success-tint))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
          graphic: "hsl(var(--warning-graphic))",
          tint: "hsl(var(--warning-tint))",
        },
        // Chart series 1-6 + good / bad (colour-blind safe with a ▲▼ / ± mark), all ≥3:1 on the card.
        chart: { "1": "hsl(var(--chart-1))", "2": "hsl(var(--chart-2))", "3": "hsl(var(--chart-3))", "4": "hsl(var(--chart-4))", "5": "hsl(var(--chart-5))", "6": "hsl(var(--chart-6))", good: "hsl(var(--chart-good))", bad: "hsl(var(--chart-bad))" },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        // Coral: the stand-off accent (pinned bars, floating rims). Not for status, not for primary actions.
        highlight: {
          DEFAULT: "hsl(var(--highlight))",
          soft: "hsl(var(--highlight-soft))",
          text: "hsl(var(--highlight-text))", // coral you can read: #F26E77 itself is 2.9:1 on white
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
      },
      boxShadow: {
        e1: "var(--k-shadow-e1)",
        card: "var(--k-shadow-card)",
        e2: "var(--k-shadow-e2)",
        e3: "var(--k-shadow-e3)",
      },
      /* One curve for UI transitions (§16). ease-out / ease-in-out are remapped so existing classes follow it too. */
      transitionTimingFunction: {
        DEFAULT: "var(--motion-ease)",
        ui: "var(--motion-ease)",
        out: "var(--motion-ease)",
        "in-out": "var(--motion-ease)",
      },
      // One time per kind of movement (lib/motion.ts has the same values for scripts):
      // press = press, hover, and anything opening over the page · close = it closing · turn = arrows ·
      // unfold = a list or a strip opening in place · panel = an editor or a card opening in place
      transitionDuration: { DEFAULT: "160ms", press: "160ms", close: "120ms", turn: "200ms", unfold: "240ms", panel: "320ms" },
      // Squircle-sized scale: lg = cards / panels, md = controls, sm = small parts. Nested pieces follow the
      // concentric rule (inner = outer − padding) in index.css.
      borderRadius: {
        lg: "var(--radius)",
        md: "var(--radius-md)",
        sm: "var(--radius-sm)",
        xl: "calc(var(--radius) + 4px)",
        "2xl": "calc(var(--radius) + 8px)",
      },
      keyframes: {
        "k-fade-up": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
        "k-row-in": { from: { opacity: "0", transform: "translateY(3px)" }, to: { opacity: "1", transform: "none" } },
        "k-pop-in": { from: { opacity: "0", transform: "scale(.96) translateY(-4px)" }, to: { opacity: "1", transform: "none" } },
        // Collapsible sections (nav groups, marketplace list): height from Radix's own variable, with a soft fade.
        "collapsible-down": {
          from: { height: "0", opacity: "0" },
          to: { height: "var(--radix-collapsible-content-height)", opacity: "1" },
        },
        "collapsible-up": {
          from: { height: "var(--radix-collapsible-content-height)", opacity: "1" },
          to: { height: "0", opacity: "0" },
        },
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
      },
      animation: {
        "accordion-down": "accordion-down 0.24s var(--motion-ease)",
        "collapsible-down": "collapsible-down 0.24s var(--motion-ease)",
        "collapsible-up": "collapsible-up 0.24s var(--motion-ease)",
        "accordion-up": "accordion-up 0.24s var(--motion-ease)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
