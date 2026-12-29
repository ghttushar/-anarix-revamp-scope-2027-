import { ColorRoles, CornerExamples, LayerOrder } from "./figures";
import type { RuleGroup } from "./types";

/** How things look: corners, color, depth, type. */
export const LOOK: RuleGroup[] = [
  {
    title: "Corners",
    note: "A rounded box inside a rounded box never gets the same corner. Work the inner one out from the outer one.",
    figure: <CornerExamples />,
    rules: [
      {
        rule: "Work out an inner corner from the outer one",
        why: "Both curves then share one center, so the gap between them is the same all the way around the corner.",
        values: [
          ["No border", "inner = outer − padding"],
          ["With a border", "inner = outer − border − padding"],
          ["Example", "24px card, 8px padding: 16px inside"],
          ["Example", "12px box, 1px border, 4px padding: 7px inside"],
        ],
        yes: "Count the outer border as part of the gap.",
        no: "Give the inner box the same corner as the card. The gap swells at the corner.",
        code: ["innerRadius() in src/lib/radius.ts"],
      },
      {
        rule: "Stop subtracting once the gap passes half the outer corner",
        why: "Far from the edge, a smaller and smaller corner only looks sharp. The box is no longer read as a pair with its card.",
        values: [
          ["Gap up to 0.5 × outer", "outer − gap"],
          ["Gap 0.5 to 1.25 × outer", "outer ÷ 2"],
          ["Gap 1.25 to 2 × outer", "moves evenly from outer ÷ 2 to the part's own corner"],
          ["Gap 2 × outer or more", "the part's own corner"],
        ],
        code: ["innerRadius() in src/lib/radius.ts"],
      },
      {
        rule: "Use the corner tokens, never a one-off number",
        values: [
          ["Cards, tables, page bar, yes or no questions", "--radius · 24px"],
          ["Menus, popovers, period cards", "--radius-panel · 20px"],
          ["Toasts", "14px, drawn with their close button"],
          ["Dialogs and panels with a close button", "10px, drawn with their close button"],
          ["Buttons, fields, chips, menu rows", "--radius-md · 10px"],
          ["Tags and small icon buttons", "--radius-sm · 7px"],
          ["Strip around a group of tools", "10px + 2px padding · 12px"],
          ["Tooltips", "8px"],
          ["Left nav", "right side only"],
        ],
        code: ["src/index.css", "rounded-lg, rounded-md, rounded-sm in tailwind.config.ts"],
      },
      {
        rule: "Keep controls at 10px, even where the formula gives more",
        why: "A control is 30px tall. With a 16px corner it turns into a pill.",
        values: [
          ["Page bar", "formula 24 − 8 = 16px · used 10px"],
          ["KPI strip cells", "formula 24 − 4 = 20px · used 14px"],
        ],
        no: "Pill-shaped buttons, tabs or fields.",
      },
      {
        rule: "Corners are squircles. Circles stay circles",
        why: "A squircle eases into its curve, so big cards look softer at the same radius.",
        values: [
          ["Everything with a radius", "corner-shape: squircle"],
          ["Stays round", "switches, radios, avatars, dots, Ann"],
          ["Browsers without it", "plain round corners, same radius"],
        ],
        code: ["src/index.css, “Squircle corners everywhere”"],
      },
      {
        rule: "Where two halves make one card, the meeting edges are square",
        values: [
          ["Table toolbar", "24px 24px 0 0"],
          ["Table under it", "0 0 24px 24px"],
          ["Column heads", "square ends, so rows never show behind a corner while scrolling"],
        ],
        code: ["[data-table-toolbar] + [data-table-frame]"],
      },
      {
        rule: "Every close button sits in the same scooped corner",
        why: "Closing looks the same on popups, panels and toasts, so nobody has to look for it.",
        values: [
          ["Popups", "28px disc, 4px gap, 7px where the scoop meets the edge"],
          ["Toasts", "22px disc, 3.5px gap, 5px where the scoop meets the edge"],
          ["Place", "top right, always"],
        ],
        code: ["src/components/kit/NotchFrame.tsx"],
      },
    ],
  },
  {
    title: "Color use",
    note: "Each color has one job. Values are read from the app's stylesheet.",
    figure: <ColorRoles />,
    rules: [
      {
        rule: "If it can be clicked, it's primary. If it's primary, it can be clicked",
        why: "One color for everything clickable means nobody has to guess what's a button and what's only text.",
        values: [
          ["Primary text", "text buttons, links, product names, Back, View More, breadcrumbs above this one"],
          ["Exceptions, in grey", "expand, zoom and reset on charts, and scroll arrows beside filter chips"],
        ],
        yes: "Edit COGS, Trends and “+ Add period” in primary.",
        no: "Primary text used only for emphasis.",
        code: ["text-primary-text", "Button variant=\"link\""],
      },
      {
        rule: "The picked option turns primary, with no check mark beside it",
        why: "It reads at a glance and the menu stays clean.",
        values: [
          ["Pick one", "the option's text in primary"],
          ["Pick several", "checkboxes stay, and ticked ones fill with primary"],
          ["On the control itself", "the picked value in primary"],
        ],
        code: ["src/components/bars/BarChip.tsx"],
      },
      {
        rule: "A setting with nothing picked shows only its name, in plain text",
        yes: "“Group by”",
        no: "“Group by: None”",
        code: ["src/components/bars/BarChip.tsx"],
      },
      {
        rule: "The page background belongs to the page alone",
        why: "A chip, field or selected row in the background color looks switched off.",
        values: [["Page", "--background"], ["Cards, nav, tables", "--card"], ["Fields and wells", "--field"], ["Selected", "--selected"], ["Under the pointer", "--hover"]],
        no: "bg-background on anything that sits on a card.",
      },
      {
        rule: "Never make something usable look grey",
        why: "In a user test, people missed buttons, options and text because they blended into the background. Grey means it's off.",
        values: [["Text", "4.5 : 1 or more"], ["Large text, outlines, chart marks", "3 : 1 or more"], ["High contrast mode", "text 7 : 1 or more"], ["Switched off", "50% opacity"]],
      },
      {
        rule: "Red means a mistake, a failure or a loss",
        values: [["Token", "--destructive"], ["Used for", "errors, over a limit, failed uploads, bad changes, negative money, delete"]],
        no: "Red on something the person changed on purpose. A change isn't a mistake.",
      },
      {
        rule: "Green means a gain, or a change not saved yet",
        values: [["Token", "--success"], ["Edited row", "7% green over the card (11% in dark), 3px green edge on the left"], ["Edited field", "green border, until it's saved"]],
        code: ["src/lib/editedFields.ts", "[data-edited] in src/index.css"],
      },
      {
        rule: "Numbers in tables are the strong text color, never grey",
        values: [["Normal", "--foreground"], ["Net Profit", "green above zero, red below"], ["Profit & Loss", "money out in red, a profit on the bottom line in green"], ["Totals", "same color, bold"]],
      },
      {
        rule: "Charts have their own palette",
        why: "Theme colors mean “clickable” and red, yellow and green mean “good” or “bad”. A line on a chart is neither.",
        values: [["Pick from", "VIZ, 13 colors"], ["Unnamed series, in order", "violet, teal, orange, magenta, azure, sienna, amethyst, ocean"], ["Amounts and ages", "VIZ_SEQUENTIAL, 5 steps of one hue"]],
        yes: "A metric keeps its color in every chart.",
        no: "Primary, accent, red, yellow or green for a series.",
        code: ["src/lib/constants/metrics.ts"],
      },
      {
        rule: "The accent is Ann's",
        values: [["Token", "--accent · #F26E77"], ["Used for", "Ann, the Forecast card, unread marks, the island while it's dragged"]],
        no: "Accent for status, errors or the main button.",
      },
      {
        rule: "No gradients, no tinted cards",
        why: "Color on every surface leaves nothing for the eye to land on.",
        yes: "White cards (the card color in dark), with color only in small marks and figures.",
        no: "Gradient titles, washed backgrounds, colored pills around numbers.",
      },
      {
        rule: "Color dots belong to charts and legends only",
        yes: "A status dot, always with its word beside it.",
        no: "Dots beside KPI names, column names or table values.",
        code: ["StatusDot in src/components/kit/StatusDot.tsx"],
      },
      {
        rule: "Primary and accent are the same in light and dark",
        values: [["Primary", "#4A62D9 in both"], ["Accent", "#F26E77 in both"]],
        why: "Only the surfaces and the text change with the theme.",
      },
      {
        rule: "Write the token, never the hex",
        why: "Dark mode, high contrast and the color vision modes all swap the tokens. A written hex stays behind.",
        values: [["Text on primary", "--primary-foreground, never #fff"], ["Chart series", "var(--viz-…)"], ["See-through", "hsl(var(--primary) / 0.1)"]],
        code: ["src/index.css", "src/styles/colour-modes.css"],
      },
      {
        rule: "If no color fits, ask before adding one",
        why: "The palette has 70 steps. A one-off tint is how two pages start to look different.",
        code: ["--peri-…, --haze-…, --grey-… in src/index.css"],
      },
    ],
  },
  {
    title: "Shadows, edges and layers",
    figure: <LayerOrder />,
    rules: [
      {
        rule: "Cards stand off the page by color and shadow, not an outline",
        values: [["Card", "no visible border, --k-shadow-card"], ["Light", "page #F4F4F5, card white"], ["Dark", "very soft shadow. The two shades do the work"], ["Dark, card on a card", "--k-shadow-card-nested, a little deeper"]],
        code: ["shadow-card", "html[data-soft-page] in src/index.css"],
      },
      {
        rule: "Anything that opens over the page has a primary edge and a deeper shadow",
        values: [["Edge", "1px, primary at 55% (60% in dark)"], ["Shadow", "0 24px 48px −14px and 0 6px 14px −4px"], ["Applies to", "menus, popovers, dialogs, side panels, in-screen panels"], ["Not to", "tooltips"]],
        code: ["--pop-rim, --pop-lift in src/index.css"],
      },
      {
        rule: "Controls in one bar share one outline",
        values: [["Width", "2px"], ["Color", "--secondary-line"], ["Open or focused", "primary at 50%, with a 2px ring at 15%"], ["Between joined controls", "2px, the same color"]],
        no: "A thick line beside a thin one in the same bar.",
        code: ["[data-app-taskbar], [data-chart-bar], [data-bar-outline]"],
      },
      {
        rule: "Period cards keep a short, sharp shadow on top and bottom",
        values: [["Each side", "0 1px 0 at 10% and 0 2px 3px at 20%"], ["In dark", "55% and 60% black"]],
        no: "A large soft shadow that greys out the space between cards.",
        code: [".pf-wallet in src/styles/profit-kit.css"],
      },
      {
        rule: "What's pinned hides what scrolls under it",
        values: [["Page bar and flow footer", "10px ring of page background around it, reaching 40px past the edge of the screen"], ["Tabs", "10px ring of page background"]],
        no: "Rows or cards showing above, beside or under a pinned bar.",
        code: ["[data-stuck], [data-step-footer], [data-sticky-tabs] in src/index.css"],
      },
      {
        rule: "Keep the layer order",
        why: "Toasts come out from behind the action island, so the island must stay on top of them.",
        values: [["Order", "page, pinned bars, docked totals, menus and dialogs, toasts, action island, tooltips"]],
      },
    ],
  },
  {
    title: "Text and numbers",
    rules: [
      {
        rule: "Use the eight text sizes, nothing between",
        values: [["26.4px", "text-3xl · KPI values"], ["22px", "text-2xl"], ["17.6px", "text-xl · section headings"], ["15.4px", "text-base · card titles"], ["14.3px", "text-sm · body text"], ["13.2px", "text-xs · controls and tables"], ["12.1px", "text-caption"], ["11px", "text-2xs · the smallest allowed"]],
        no: "text-[13px] and other one-off sizes.",
        code: ["fontSize in tailwind.config.ts"],
      },
      {
        rule: "Three fonts, each with one job",
        values: [["Headings and big figures", "Satoshi · font-heading"], ["Everything else", "Noto Sans · font-body"], ["The word “Ann”", "Righteous · font-aan"]],
      },
      {
        rule: "Text in tables is 2px larger. Changes and compared values are not",
        why: "Rows need to be readable. A delta is a footnote to its number and must not grow with it.",
        values: [["Tables", "--table-bump: 2px, added by every text size"], ["Left out", "anything inside data-delta or data-table-panel"], ["A fixed size in a cell", "calc(12px + var(--table-bump, 0px))"]],
        code: ["--table-bump in src/index.css"],
      },
      {
        rule: "Figures line up in columns",
        values: [["Every number", "tabular-nums"], ["Totals", "bold"], ["Figures in one group", "all the same size"]],
        no: "Net Profit larger than TACOS and ROAS beside it.",
      },
      {
        rule: "Keep paragraphs narrow",
        values: [["Longest line", "65ch (45 to 75 characters)"], ["Line height", "1.6 × the text size"], ["Not for", "headings, buttons, table cells"]],
        code: [".prose-ui in src/index.css"],
      },
      {
        rule: "No page titles on the page",
        why: "The nav already says where you are, and the space is worth more to the data.",
        values: [["Page name", "the browser tab, set by PageHeader"], ["Inside a level", "the breadcrumb in the page bar"]],
        no: "A heading above a table or chart that repeats what the tab or nav says.",
        code: ["src/components/layout/PageHeader.tsx"],
      },
      {
        rule: "Cut long text with an ellipsis and show it in full on hover",
        no: "Text running into the next column, or wrapping a row taller.",
      },
    ],
  },
];
