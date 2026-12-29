import { SurfaceTable } from "./figures";
import type { RuleGroup } from "./types";

/** What each kind of component must do. */
export const PARTS: RuleGroup[] = [
  {
    title: "Buttons",
    rules: [
      {
        rule: "One loud button per area, the rest quiet",
        values: [["Main action", "solid primary"], ["Second choice", "outline"], ["Small actions", "primary text"], ["Cancel", "grey text, no fill or outline"], ["Back", "primary text with a left arrow, no outline"]],
        no: "Two solid buttons next to each other.",
        code: ["src/components/ui/button.tsx", "src/components/kit/BackButton.tsx"],
      },
      {
        rule: "One button, one job, named after it",
        yes: "Create campaign, Save changes, Connect Account.",
        no: "Go, OK, Process, Submit.",
      },
      {
        rule: "The main button is always in the same place",
        values: [["Table", "far left of the toolbar"], ["Flow", "far right of the footer"], ["Popup", "bottom right, Cancel to its left"], ["Filters and dates", "Apply at the bottom right"]],
      },
      {
        rule: "Every press gets an answer straight away",
        values: [["Press", "160ms, shrinks to 97%"], ["Order", "rest, hover, pressed, working, done or failed"]],
        why: "If nothing happens, people press again.",
      },
      {
        rule: "Show the work, then what happened",
        values: [["Working", "a spinner in the button, at least 350ms so it doesn't flicker"], ["Done", "a tick and the past tense: Save changes, Saving, Saved, for 0.9 seconds"], ["A field needs fixing", "no spinner and no tick: the field says what's wrong"], ["Failed", "“Try again” in the button, and a toast that says why"], ["Pressed twice", "one request only"]],
        no: "A tick before the save has finished, or a made-up wait.",
        code: ["src/components/motion/MorphButton.tsx"],
      },
      {
        rule: "Saving is one click. Deleting is a hold",
        values: [["Save, apply, activate", "one click"], ["Delete, archive, remove, disconnect", "hold for 900ms. Letting go early drains it back"]],
        why: "A save can be edited again. A delete is the one that needs a moment.",
        code: ["src/components/motion/HoldButton.tsx"],
      },
      {
        rule: "A switched-off button says why",
        values: [["In the button", "a small info mark"], ["On hover or focus", "the reason, after 150ms: “Select a campaign to continue”"], ["On click", "points at the field that's missing, with a 2px outline"], ["Once fixed", "wakes at once, and the mark leaves"]],
        no: "A grey button with no reason, or text beside it that pushes the layout.",
        code: ["WithReason, ReasonMark and useRequirementFocus in src/components/kit/DisabledHint.tsx"],
      },
      {
        rule: "Row actions show an icon and a word, all in one style",
        yes: "Edit COGS and Trends, side by side and alike.",
        no: "One as an icon and the other as text.",
        code: ["ProductAction in ProductDetails.tsx"],
      },
      {
        rule: "Offer an action once per screen",
        no: "Two upload buttons, or Ask Ann in both the footer and the island.",
      },
    ],
  },
  {
    title: "Hover, press, focus and selected",
    note: "Every control has all of these. The Controls section shows each one.",
    rules: [
      {
        rule: "Hover is light and brief. Selected is stronger and stays",
        values: [["Hover", "--hover"], ["Selected", "--selected, or primary text"], ["Hover alone", "never saves, submits or deletes"]],
      },
      {
        rule: "Selected is never shown by color alone",
        values: [["Tabs", "2px line under the name"], ["Period card", "3px primary edge on the left"], ["Forecast card", "its whole dashed edge turns primary"], ["Rows", "tick and tint"], ["Navigation", "primary text, a tint, bold, and a 2px edge on inner pages"]],
        no: "A highlight on all four sides of a period card.",
      },
      {
        rule: "One hover per row",
        values: [["Row", "--row-hover, the same in every column"], ["Fields in a cell", "stay white, with only their outline"]],
        no: "A second, darker tint on the cell under the pointer.",
      },
      {
        rule: "Focus is always visible",
        values: [["Ring", "2px, --ring"], ["Fields", "primary outline at 50% and a 2px ring at 15%"], ["Keys", "Tab, Shift + Tab, Enter, Space, Esc and the arrows inside menus"]],
        code: ["focus-visible:ring-2"],
      },
      {
        rule: "The whole row is the target",
        why: "A 16px checkbox is a small thing to aim at.",
        values: [["Lists with checkboxes", "click anywhere in the row"], ["Tables", "the checkbox selects. Names and buttons keep their own click"]],
        code: ["rowToggle in src/components/kit/AnimatedList.tsx"],
      },
      {
        rule: "Pictures that open something look like they do",
        values: [["At rest", "2px pale edge"], ["Hover", "1px primary edge"], ["Open", "thicker primary edge"]],
        code: ["src/components/kit/ProductThumb.tsx"],
      },
      {
        rule: "The page's own nav item has no hover",
        why: "There's nowhere to go: you're already there.",
      },
    ],
  },
  {
    title: "Menus and popups",
    figure: <SurfaceTable />,
    rules: [
      {
        rule: "Keep options in a menu, not on the face of the component",
        why: "A row of chips and switches on every card makes the data hard to find.",
        yes: "Show the current value. Put the choices behind it.",
        no: "Every metric, chart type and setting visible at once.",
      },
      {
        rule: "Menus grow out of the control that opened them",
        values: [["Open", "160ms, from the control's edge"], ["Close", "120ms, back the same way"]],
        code: ["[data-radix-popper-content-wrapper] in src/index.css"],
      },
      {
        rule: "A menu under a search box is exactly as wide as the box",
        values: [["Multi-select search", "400px, box and menu"]],
      },
      {
        rule: "Edits open above the page. Details open in it",
        values: [["Dialog", "page dimmed 30% and blurred 3px, only the dialog can be used"], ["In-screen panel", "nothing dimmed, the page keeps working"], ["Panel size", "420px wide, 560px tall at most"], ["Panel place", "8px from what was clicked, 16px from the window's edge, and it can be dragged"]],
        code: ["src/components/ui/dialog.tsx", "src/components/kit/FloatingPanel.tsx"],
      },
      {
        rule: "Opening another row's details swaps the panel's content",
        no: "A second panel on top of the first.",
        code: ["anchorKey in FloatingPanel.tsx"],
      },
      {
        rule: "Everything closes with Esc, and focus goes back to where it was",
      },
      {
        rule: "Panels leave the way they came",
        yes: "Ann opens from the right and leaves to the right.",
      },
      {
        rule: "Tooltips are small, light and name the thing",
        values: [["Corner", "8px"], ["Color", "the menu color, never black"], ["Text", "one line for tools"], ["Placement", "always above the table, never cut by a card"]],
        no: "Something people need to know, shown only in a tooltip.",
      },
      {
        rule: "Leave out headings that repeat the control's name",
        no: "“Performance by period” above the period cards.",
      },
    ],
  },
  {
    title: "Search, filters and columns",
    rules: [
      {
        rule: "Page search sits first in the page bar, closed until it's used",
        values: [["Closed", "104px, with the word “Search”"], ["Open", "widens in 300ms"], ["Placeholder", "what can be searched: “Search by name or ASIN”"], ["Esc", "clears it"]],
        code: ["src/components/bars/BarSearch.tsx"],
      },
      {
        rule: "Where a page lists things, search picks several",
        values: [["Tick", "stays through the next search"], ["Select all", "ticks what this search found"], ["Empty search", "lists what's picked first"], ["Nothing picked", "shows everything"]],
        code: ["src/components/bars/MultiSearchPicker.tsx"],
      },
      {
        rule: "What's applied is always in sight, on the bar's second line",
        values: [["Chip", "field, operator, value, ✕"], ["Click a chip", "opens the filter to edit"], ["+", "adds one more"], ["Too many", "the line scrolls sideways, with an arrow at each end"], ["Nothing applied", "the line isn't there"]],
        code: ["src/components/kit/AppliedRow.tsx"],
      },
      {
        rule: "Filters apply on Apply, and the button is at the bottom",
        values: [["Tool when on", "the count in primary"], ["Add", "“Add filter”"]],
        code: ["src/components/bars/FilterButton.tsx"],
      },
      {
        rule: "Export asks: with filters or without",
        code: ["src/components/bars/ExportButton.tsx"],
      },
      {
        rule: "Columns can be hidden and dragged into order",
        values: [["While dragging", "the row floats, and a primary line marks where it will land"], ["Remembered", "per table"]],
        code: ["ColumnList.tsx", "src/hooks/useTableColumns.ts"],
      },
      {
        rule: "While rows are grouped, editing is off",
        yes: "Edit is switched off and says why.",
      },
    ],
  },
  {
    title: "Dates",
    rules: [
      {
        rule: "One date picker for the whole app",
        values: [["Forms", "range, single day, open-ended range, several days, compare"], ["Day", "33 × 29px in the page bar's picker"]],
        no: "The browser's own date field.",
        code: ["src/components/kit/DatePicker.tsx", "src/components/kit/DateComparePicker.tsx"],
      },
      {
        rule: "Ranges always offer the presets",
        yes: "Last 7 days, Last quarter and the rest, beside the calendar.",
      },
      {
        rule: "The picked range and Apply sit at the bottom",
      },
      {
        rule: "Dates come first in the page bar, with a solid calendar icon",
        code: ["AnxCalendarSolid"],
      },
      {
        rule: "An end date is optional, and there's a checkbox for it",
        yes: "“No end date”",
      },
    ],
  },
  {
    title: "Tables",
    rules: [
      {
        rule: "Three kinds of table, no others",
        values: [["Primary", "a page's main table: every tool, column widths, pins, totals"], ["Compact", "the same look with less space, no width or pin tools"], ["Secondary", "simple tables in popups and beside another table"]],
        why: "A new table picks one of these. It never gets its own style.",
        code: ["src/components/ui/table.tsx, variant"],
      },
      {
        rule: "Column heads, totals and a Total column wear the row hover color",
        values: [["Color", "--row-hover over the card"], ["Head text", "--foreground"], ["Totals", "bold, vertically centered"]],
      },
      {
        rule: "Every head reads the same: sort, name, pin",
        values: [["Sort", "one triangle to the left of the name. It turns over for the other direction"], ["Pin", "at the right"], ["Not in use", "grey"], ["In use", "primary"], ["Numbers, dates, text", "the same order for all"]],
        code: ["SortableTableHead.tsx", "SortGlyph.tsx"],
      },
      {
        rule: "Totals are always in sight",
        values: [["Rows", "scroll under them"], ["Table half on screen", "a copy of the totals pins to the bottom of the window"], ["The real totals in view", "the copy fades out"]],
        code: ["createTotalsDock in table-columns.ts"],
      },
      {
        rule: "The first column stays when scrolling sideways",
        values: [["Pinned column", "moves next to the first one"], ["Edge", "a 14px shadow, so columns look like they pass under it"], ["Fill", "the same as every other column"]],
      },
      {
        rule: "Column widths have limits that come from the content",
        values: [["Narrowest", "the full head, and short values (180px or less) never cut"], ["Long text", "keeps its picture and icons plus 96px of text, 140px at least"], ["Widest", "the longest content plus 24px, 720px at most"], ["At a limit", "the column's right edge lights up in primary and fades"]],
        code: ["columnBounds in src/components/ui/table-columns.ts"],
      },
      {
        rule: "Name and status share a cell",
        values: [["Line 1", "the name"], ["Line 2", "status dot and word, type, tag, all at 11px"]],
        yes: "“● Live · Auto · Brand” under the campaign's name.",
        no: "A Status column, or pills.",
        code: ["src/components/kit/StatusDot.tsx", "CampaignTypeMark.tsx"],
      },
      {
        rule: "Product details take three lines, not three columns",
        values: [["1", "name, linked, with its actions"], ["2", "ASIN and SKU"], ["3", "price, COGS and stock"], ["Stock", "underlined, opens on hover after 120ms"], ["Picture", "opens the product's details"]],
        code: ["src/components/profitability/ProductDetails.tsx"],
      },
      {
        rule: "Lines between rows only",
        values: [["Between columns", "off. People can turn them on in Preferences"], ["In the head", "a short grey line where a column can be resized"]],
        no: "Column borders added to one table.",
        code: ["src/lib/tableLines.ts"],
      },
      {
        rule: "Opening a parent shows where the children belong",
        values: [["Children", "indented, with a line running down from the parent"], ["Line", "180ms, then the branch 140ms, then the row 220ms"], ["All at once", "one button expands or collapses everything"]],
        no: "The parent row moving when it opens.",
        code: [".tree-child in src/index.css"],
      },
      {
        rule: "The footer is plain",
        values: [["Left", "page arrows, three page numbers at most, “1 of 13”"], ["Right", "“1–50 of 603”, then rows per page"], ["Tint", "the current page and the rows-per-page box"], ["Outlines", "none"]],
        code: ["src/components/tables/TablePagination.tsx"],
      },
      {
        rule: "Selecting many rows is quick",
        values: [["Drag down the checkboxes", "ticks every row you pass (starts after 4px)"], ["Head checkbox", "this page"], ["Checkbox in “0 of 45 selected”", "every page"]],
        code: ["src/lib/dragSelectRows.ts"],
      },
      {
        rule: "The up-and-down scroll bar sits outside the card",
        values: [["Sideways bar", "right under the totals"]],
      },
    ],
  },
  {
    title: "Period cards and deltas",
    rules: [
      {
        rule: "A closed card shows four figures",
        values: [["Figures", "GMV, Net Profit, Ad Cost, Orders"], ["Top row", "name and date on one line, dates starting at the same place on every card"], ["Always there", "“View More” in full, not only an icon"]],
      },
      {
        rule: "The open card is marked on its left edge only",
        values: [["Edge", "3px primary"], ["Forecast", "1.5px dashed all around: accent when closed, primary when open"], ["Card color", "white in every state, --selected on hover"]],
        code: [".pf-wallet-card in src/styles/profit-kit.css"],
      },
      {
        rule: "The change sits beside its number. The earlier value sits below",
        yes: "$4,210 +6.4%, and under it “vs $3,957”.",
        no: "The delta on the second row, or only the delta with no value to compare.",
      },
      {
        rule: "Deltas are plain colored text",
        values: [["Size", "11.5px beside a figure"], ["Up or down", "a sign or an arrow as well as the color"], ["Hover", "the earlier value and its dates"]],
        no: "A pill, a box or a tint behind it.",
        code: ["src/components/profitability/ChangeChip.tsx", "src/components/ui/delta-badge.tsx"],
      },
      {
        rule: "Green is good for the business, not “went up”",
        values: [["Up is good", "sales, orders, units, profit, ROAS"], ["Down is good", "ad cost, COGS, expenses, returns, cancelled, TACOS"], ["No change", "grey"]],
        code: ["POLARITY in src/lib/profitability/periods.ts"],
      },
      {
        rule: "Compare changes the figures, not the layout",
        values: [["Applies to", "cards, chart, View More and the table, all at once"], ["Card layout", "identical with Compare on or off"]],
      },
      {
        rule: "A clickable figure drives its chart",
        yes: "Pick a KPI in Campaign Manager and the chart under it draws that metric.",
      },
    ],
  },
  {
    title: "Charts",
    rules: [
      {
        rule: "One chart card for every chart",
        values: [["Heights", "240, 300 or 400px"], ["Metrics at once", "four at most"], ["Frequency", "Daily, Weekly, Monthly, and the data changes with it"]],
        code: ["src/components/charts/ChartCard.tsx", "CHART_HEIGHT in src/components/bars/tokens.ts"],
      },
      {
        rule: "The legend sits under the chart, centered, and works as switches",
        values: [["Click", "hides or shows that series"], ["Text", "--foreground"], ["Color", "only on the mark"]],
      },
      {
        rule: "The earlier period is a dashed line in the same color",
        values: [["Now", "solid"], ["Before", "dashed, thick enough to follow"], ["Each", "has its own switch in the legend"]],
      },
      {
        rule: "Color is never the only way to tell series apart",
        values: [["Patterns and markers", "a setting in Preferences, for every chart"], ["New chart", "takes its cue from useSeriesCues()"]],
        code: ["useSeriesCues"],
      },
      {
        rule: "The hover guide is neutral",
        values: [["Line and tooltip", "grey slate, with values lined up"]],
        code: ["src/components/charts/theme.tsx"],
      },
      {
        rule: "Tools on a chart are icons in grey",
        values: [["Which", "expand, zoom in, zoom out, reset"]],
      },
    ],
  },
];
