import { HeightExample, PageAnatomy, SlotTable } from "./figures";
import type { RuleGroup } from "./types";

/** Where things go: the page, heights that never move, and the bars. */
export const LAYOUT: RuleGroup[] = [
  {
    title: "Page layout",
    note: "Measured in the app at 100% size on a 1,600px wide window.",
    figure: <PageAnatomy />,
    rules: [
      {
        rule: "Every page stacks in the same order",
        values: [["1", "Page bar"], ["2", "Tabs, if the page has them"], ["3", "Figures and chart"], ["4", "Table toolbar and table, as one card"], ["5", "Flow footer, only in a flow"]],
        no: "Anything above the page bar.",
      },
      {
        rule: "One spacing between blocks, everywhere",
        values: [["Page edge, and between blocks", "27px (1.5rem)"], ["Between cards side by side", "18px (1rem)"], ["Inside a card", "18px"], ["Under the last block", "64px, so the action island never covers it"]],
        why: "1rem is 18px in this app.",
        code: ["AppLayout", "space-y-6, gap-4, p-4"],
      },
      {
        rule: "Sections stay separate cards",
        why: "One merged sheet with figures, chart, tabs and table reads as a single wall.",
        values: [["Joined on purpose", "toolbar and table, and Campaign Manager's KPI strip and chart"]],
      },
      {
        rule: "One thing leads on every screen",
        why: "The eye needs a place to start. On a page of numbers, size, weight and space decide what that is.",
        yes: "One open period card, one main button, one big figure per group.",
        no: "Two solid buttons side by side, or every number in the same size and weight.",
      },
      {
        rule: "The page bar, tabs and column heads stay on screen while scrolling",
        values: [["Page bar", "pins 36px from the top of the window"], ["Tabs", "pin 9px under the bar"], ["Column heads", "pin under the tabs, 160ms fade and 200ms slide"], ["Totals", "pin to the bottom of the screen"]],
        code: ["[data-sticky-tabs], [data-head-dock], [data-totals-dock] in src/index.css"],
      },
      {
        rule: "The nav never moves or reorders",
        values: [["Pinned", "234px (13rem)"], ["Unpinned", "54px (3rem), opens over the page on hover"], ["Open sections", "two at most. Opening a third closes the oldest"], ["Current page", "stays marked, with no hover effect"]],
        code: ["src/components/layout/AppSidebar.tsx"],
      },
      {
        rule: "Only Ann and Notifications slide in from the side",
        why: "Everything else would cover the page someone is working on. See “Menus and popups” for what to use.",
      },
      {
        rule: "The page scrolls as one. Only a part that can outgrow the screen scrolls by itself",
        values: [["Scrolls by itself", "table rows, long menus, in-screen panels, the chat with Ann"], ["Main scroll bar", "turns stronger while the page is moving"], ["When idle", "every scroll bar fades out after 2 seconds without input, over 700ms. Any input brings them back in 450ms"], ["Space", "bars keep their room, so nothing shifts"]],
        code: ["src/lib/idleScrollbars.ts"],
      },
      {
        rule: "Amazon and Walmart screens are the same",
        values: [["Same", "tabs, columns, labels, tools"], ["May differ", "the data, the listing link, and the Campaign Creator"]],
        no: "Branching a screen on the marketplace.",
      },
    ],
  },
  {
    title: "Heights that don't move",
    note: "Opening, closing, comparing or picking something must never shift the page below it.",
    figure: <HeightExample />,
    rules: [
      {
        rule: "Opening or closing a card never changes the page's height",
        why: "If the page jumps, people lose their place and click the wrong thing.",
        values: [["Dashboard figures and chart", "648px (36rem) in every state"], ["States measured", "all closed, one open, Forecast open, View More, Compare on, Compare off"], ["Table below", "starts at the same pixel in all of them"]],
        yes: "Size the section for its tallest state. When every card is closed, the cards share the spare room.",
        no: "Let the open card push the table down.",
        code: ["ProfitabilityPeriodBoard.tsx", ".pf-wallet in src/styles/profit-kit.css"],
      },
      {
        rule: "One card open at a time",
        values: [["Open", "click a closed card. The open one closes"], ["Close", "click the open card again"], ["No", "✕ button or “Collapse” text"]],
      },
      {
        rule: "Cards and the chart beside them end on the same line",
        values: [["How", "the cards set the height. The chart is laid over its column, so it can fill the row but never stretch it"]],
        code: ["xl:absolute xl:inset-0 around the chart"],
      },
      {
        rule: "Keep the room for a line that comes and goes",
        yes: "The “vs” line keeps its space when Compare is off. Text that changes with a choice has room for its longest version.",
        no: "A box that grows by one line when another option is picked.",
      },
      {
        rule: "When content outgrows its card, scroll inside the card",
        values: [["Cost periods", "scroll after 5 rows"], ["Schedule windows", "six at most, laid out in tracks. “All day” keeps the line's height"], ["In-screen panels", "560px at most, then the body scrolls"], ["Menus", "300px at most, then the list scrolls"]],
        yes: "Keep the summary or buttons pinned under the scrolling part, like “What's left” in View More.",
      },
      {
        rule: "Every table row is 48px",
        values: [["Rows", "48px"], ["Column heads", "32px"], ["Totals", "48px"], ["Pictures in a row", "36px at most"], ["Space above and below", "4px"]],
        yes: "Three short lines of details fit in one row.",
        no: "A row that grows because of its content.",
        code: [".pulse-table in src/index.css"],
      },
      {
        rule: "Tables on every page are the same height",
        values: [["Beside a chart or figures", "10 rows"], ["A page that is only a table", "fills the screen, footer included, without scrolling the page"], ["Other full tables", "19 rows, 18 with totals, 17 with totals and page numbers"], ["Smallest", "6 rows"], ["Fewer rows than that", "empty rows fill the rest"]],
        code: ["src/components/ui/table.tsx"],
      },
      {
        rule: "Tables side by side start and end on the same lines",
        code: ["data-table-align around both", "src/components/ui/table.tsx"],
      },
      {
        rule: "A popup keeps its size whatever is picked in it",
        yes: "The date picker is the same width for one day, a week or a custom range.",
        code: ["src/components/kit/DatePicker.tsx"],
      },
      {
        rule: "A button keeps its size while it works",
        why: "The label becomes a spinner in the same space, so nothing beside it moves.",
        code: ["Button loading"],
      },
      {
        rule: "Hover never moves its neighbors",
        yes: "Reserve the space, or draw the thicker edge as a shadow. In the tool strip only the icon grows.",
        no: "A border that appears on hover and pushes the text.",
      },
      {
        rule: "Editing opens inside the table, under its row",
        why: "The table keeps its height because the editor scrolls with the rows.",
        yes: "The cost editor and order costs unfold under the row they belong to.",
        code: ["SkuCostEditor", "OrderCostRow"],
      },
    ],
  },
  {
    title: "Page bar, table toolbar and chart bar",
    note: "Fixed controls sit at fixed ends. Only the middle changes from page to page, so a new option always has a place.",
    figure: <SlotTable />,
    rules: [
      {
        rule: "Page bar: search, then dates, then settings. Ad type and store at the far right",
        values: [["Height", "54px, controls 30px"], ["Left to right", "breadcrumb line, search, date range, other settings as one joined group"], ["Far right", "ad type, then the store switcher"], ["Second line", "what's picked in search or filters, only when there is something"], ["No Run button", "a setting applies as soon as it changes"]],
        code: ["src/components/layout/AppTaskbar.tsx"],
      },
      {
        rule: "Breadcrumbs only on pages inside another page",
        values: [["This page", "grey, not a link"], ["Pages above it", "primary links"], ["Under it", "a 3px line in the page background color, edge to edge"]],
      },
      {
        rule: "Table toolbar: create at the far left, tools at the far right",
        values: [["Left", "main button (Create campaign, Add products), then the view switch and search"], ["Right, always in this order", "Edit · Deltas, Group by, Filter, Columns · Upload, Export"]],
        yes: "A table can leave a tool out.",
        no: "Reorder the tools or add one of its own.",
        code: ["DataTableToolbar.tsx", "TABLE_TOOLBAR_ORDER in src/components/bars/tokens.ts"],
      },
      {
        rule: "Tools show an icon and a name, and say what they do on hover",
        values: [["When on", "icon and name in primary, with what's picked: “Group by: Type”"], ["Under the pointer", "the icon grows, the name doesn't"], ["Tooltip", "one line"]],
        code: ["src/components/motion/MagnifyDock.tsx"],
      },
      {
        rule: "Chart bar: title left, controls right, Expand last",
        values: [["Right side", "settings, chart type, one action, Expand"], ["Left out", "a ⋯ menu and downloads"]],
        code: ["src/components/charts/ChartCard.tsx"],
      },
      {
        rule: "Every control in a bar is 30px tall",
        code: ["--k-control-h", "h-[var(--k-control-h)]"],
      },
      {
        rule: "A menu opened from a joined group lines up with the group",
        values: [["First control (dates)", "as wide as the whole group"], ["Any other", "from its own left edge to the end of the group"]],
        code: ["src/components/bars/groupFit.ts"],
      },
      {
        rule: "The flow footer is the page bar's twin",
        values: [["Look", "same card, 54px, 30px controls, same outline"], ["Left", "Back"], ["Center", "Step 2 of 3, always here"], ["Right", "Save draft, then the main button"], ["While scrolling", "pinned to the bottom, with nothing showing around it"]],
        code: ["src/components/kit/StepFooter.tsx"],
      },
    ],
  },
];
