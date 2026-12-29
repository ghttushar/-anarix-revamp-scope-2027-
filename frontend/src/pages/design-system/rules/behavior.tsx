import { Checklist, NumbersTable, PartsTable, StaggerExample } from "./figures";
import type { RuleGroup } from "./types";

/** What the app does and says: forms, saving, messages, memory, motion, and how to build with it. */
export const BEHAVIOR: RuleGroup[] = [
  {
    title: "Forms",
    rules: [
      {
        rule: "The label stays visible after typing starts",
        values: [["Label", "above the field, 13.2px, says what it is: “Bid”"], ["Hint", "under the field, 11px, says the format: “In dollars, e.g. 0.75”"], ["Optional fields", "say “optional” beside the label"]],
        no: "A placeholder doing the label's job.",
        code: ["Field in src/components/kit/Field.tsx"],
      },
      {
        rule: "An error sits under its field and says how to fix it",
        yes: "“Add an @ sign, like name@example.com”",
        no: "“Invalid input”, or one message at the top for the whole form.",
        code: ["Field, error"],
      },
      {
        rule: "Check a field when the person leaves it or submits, not while they type",
        values: [["First check", "on leaving the field, or on submit"], ["After an error shows", "checks as they type, so it clears the moment it's right"]],
        code: ["useFieldValidation in src/components/kit/Field.tsx"],
      },
      {
        rule: "Never throw away what was typed",
        yes: "One wrong field leaves the others as they are. Back keeps every step's answers.",
      },
      {
        rule: "A number field has its own up and down buttons",
        no: "The browser's own spinner.",
        code: ["src/components/ui/input.tsx, type=\"number\""],
      },
      {
        rule: "Fields on a card are white with an outline",
        values: [["In tables", "--card with an --input outline"], ["In settings cards", "the same"]],
        no: "A tinted fill that turns a form into a block of color.",
      },
      {
        rule: "One upload dialog for every upload",
        values: [["Steps", "checking, failed, ready, uploading, processing, applied, applied with conflicts"], ["Each file", "has its own card and its own state"], ["Over the drop area", "the dots blur behind the text so it stays readable"]],
        code: ["src/components/upload/UploadFlowDialog.tsx"],
      },
    ],
  },
  {
    title: "Editing in tables",
    rules: [
      {
        rule: "Nothing changes in a table until Edit is on",
        values: [["Edit off", "read, sort, filter, export"], ["Edit on", "checkboxes, fields in cells, bulk actions, Save"]],
        code: ["showViewToggle, editActions in DataTableToolbar.tsx"],
      },
      {
        rule: "Bulk actions slide out of the tool strip, to its left",
        values: [["Order", "the same as the table's columns"], ["Status", "one “Set status” menu, not two buttons"], ["No rows ticked", "the actions are there, but dimmed"], ["Which ones", "only what this table can change"]],
      },
      {
        rule: "An edited field turns green, and so does its row",
        values: [["Until", "it's saved, or set back to what it was"], ["Over a limit", "red instead: the field shakes once (360ms, 6px), and the row turns red"], ["Over the budget limit", "a small toast says what the most is"]],
        code: ["src/lib/editedFields.ts", "BudgetInput.tsx"],
      },
      {
        rule: "Leaving with changes asks first",
        values: [["Question", "“Leave without saving?”"], ["Answers", "Stay, Leave"], ["Nothing changed", "no question"], ["Also covers", "nav links, Back, closing the tab"]],
        code: ["src/hooks/useLeaveGuard.tsx"],
      },
      {
        rule: "“Saved” appears only once it's saved",
        code: ["MorphButton waits for the request"],
      },
    ],
  },
  {
    title: "Deleting and undoing",
    rules: [
      {
        rule: "If it can be undone, do it and offer Undo",
        values: [["Toast", "“Keyword archived” with Undo, 6 seconds at least"], ["Undo", "puts it back in the same place, and says so"]],
        code: ["removeWithUndo in src/lib/undo.ts"],
      },
      {
        rule: "If it can't be undone, make it a hold or ask",
        no: "An Undo that doesn't bring everything back.",
      },
      {
        rule: "A removed row fades first, then the gap closes",
        why: "People see which one left, and the list doesn't jump.",
        values: [["Order", "fade out, rows move up, count updates, Undo appears"]],
        code: ["src/components/kit/AnimatedList.tsx"],
      },
      {
        rule: "Keep delete away from save",
        values: [["Look", "red text, no fill"], ["Place", "the other end of the row"]],
      },
    ],
  },
  {
    title: "Flows with steps",
    rules: [
      {
        rule: "Always say which step this is",
        values: [["Text", "“Step 2 of 3 · Choose campaigns”"], ["Line under it", "current ÷ total × 100"], ["Place", "the center of the footer, on every step"]],
        code: ["src/components/kit/StepIndicator.tsx"],
      },
      {
        rule: "Back is on the left, next is on the right, on every step",
        values: [["Next", "says where it goes and has an arrow"], ["Last step", "says what it does, with no arrow: “Activate”"]],
        code: ["src/components/kit/StepFooter.tsx"],
      },
      {
        rule: "Save draft is quiet",
        why: "A draft isn't the end of the job, so it never looks like the main button.",
      },
      {
        rule: "Picking products is a page, not a popup",
        values: [["Layout", "what's available on the left, what's picked on the right, both compact tables of one height"], ["No", "totals or page numbers"]],
      },
    ],
  },
  {
    title: "Messages",
    rules: [
      {
        rule: "Toasts stay long enough to read",
        values: [["Time", "1.7 seconds + 0.29 seconds per word"], ["Shortest, longest", "2 seconds, 10 seconds"], ["With an action", "6 seconds at least"], ["Errors", "6 seconds at least. With details, until it's closed"], ["Pointer or focus on it", "the time stops"]],
        code: ["toastMs() in src/lib/motion.ts"],
      },
      {
        rule: "One kind of toast, and it comes out of the action island",
        values: [["Width", "344px"], ["At once", "three"], ["Color", "a light tint: green done, red failed, amber careful, primary for the rest"], ["Failed", "opens to say what happened, with a link to the right page"]],
        no: "A second toast library, or toasts in another corner.",
        code: ["src/lib/toast", "src/components/toast/LiquidToaster.tsx"],
      },
      {
        rule: "Say exactly what happened",
        yes: "“2 campaigns created”, “Exported 45 rows”.",
        no: "“Success!”",
      },
      {
        rule: "Notifications open in place, two at most",
        values: [["Open one", "has the hover color behind it, so it's clear what belongs to it"], ["A third", "closes the first"]],
      },
    ],
  },
  {
    title: "Loading, empty and error",
    rules: [
      {
        rule: "Say which kind of empty it is, and what to do next",
        values: [["Nothing yet", "say what will show here, and offer to create it"], ["No match", "“No matches for “vegan””, try a shorter search"], ["Filtered out", "offer to clear the filters"], ["Didn't load", "offer to try again"], ["Some data missing", "show what there is, and say what's missing"]],
        code: ["src/components/kit/EmptyState.tsx", "TableEmpty"],
      },
      {
        rule: "Never show an empty state while something is loading",
      },
      {
        rule: "Loading keeps the page's shape",
        values: [["Tables", "rows of placeholder blocks at full height"], ["Charts", "a line that sketches itself"], ["Numbers", "stay calm. No flickering digits"]],
        code: ["src/components/states"],
      },
      {
        rule: "Whole-page states are kind and useful",
        values: [["Which", "data syncing, plan expired, maintenance, page not found"], ["Each has", "what's going on, what to do, and support where it helps"], ["Preferences", "always opens, whatever the state"]],
      },
    ],
  },
  {
    title: "Remembering where people were",
    rules: [
      {
        rule: "Back returns to the same spot",
        values: [["Kept", "scroll position, per page address"], ["Going to a new page", "starts at the top"]],
        code: ["src/hooks/useScrollRestore.ts"],
      },
      {
        rule: "Lists keep their search, filters, sort, tab and page",
        values: [["For how long", "until the browser tab is closed"], ["Key", "one per view: anx:view:…"]],
        code: ["src/hooks/usePersistentState.ts"],
      },
      {
        rule: "Tabs have their own address",
        why: "Refresh and shared links land in the same place.",
      },
      {
        rule: "A layer deeper is a page with a breadcrumb",
        yes: "Campaign, ad group, product. Automation, its history, one run.",
      },
    ],
  },
  {
    title: "Motion in short",
    note: "The Motion section has every animation with its distance, time and curve.",
    figure: <StaggerExample />,
    rules: [
      {
        rule: "One curve, and one time for each kind of movement",
        values: [
          ["Curve", "cubic-bezier(0.65, 0, 0.35, 1) · ease-ui, EASE"],
          ["Press and hover", "160ms, shrinks to 97% · duration-press"],
          ["Menus, tooltips, dialogs, panels over the page", "160ms opening, 120ms closing · duration-press, duration-close"],
          ["Arrows turning", "200ms · duration-turn"],
          ["Lists and strips that open in place", "240ms both ways · duration-unfold"],
          ["Editors, cards and page sections", "320ms both ways · duration-panel"],
          ["Done tick", "stays 900ms · DONE_MS"],
        ],
        why: "Two menus that open at different speeds feel like two apps.",
        no: "A number typed into one component. Pick the name that fits.",
        code: ["src/lib/motion.ts", "transitionDuration in tailwind.config.ts"],
      },
      {
        rule: "Springs only where they were asked for",
        values: [["Allowed", "switch, segmented pill, bell, toasts, hold to delete, upload"]],
      },
      {
        rule: "Lists arrive quickly, then rest",
        values: [["Starts", "0, 60, 110, 150, 180, 200ms"], ["Seventh and later", "with the sixth"], ["Played", "once. Not on scroll, sort or refresh"]],
        code: ["stagger() in src/lib/motion.ts"],
      },
      {
        rule: "Motion explains something, then stops",
        no: "Anything that keeps moving for decoration on a working page.",
      },
      {
        rule: "Never fade one whole page into another",
        why: "Halfway through, both are on screen and neither can be read.",
        yes: "Move the thing that was clicked, and fade only what's around it.",
      },
      {
        rule: "Respect the setting for less motion",
        values: [["How", "prefers-reduced-motion in CSS, useReducedMotion() in components"], ["Then", "a short fade, or no movement"]],
      },
    ],
  },
  {
    title: "Ann",
    rules: [
      {
        rule: "The word “Ann” always wears Ann's font",
        values: [["Component", "<AanWord />"], ["In a string", "withAanWord(text)"]],
        code: ["src/components/aan/AanWord.tsx"],
      },
      {
        rule: "Two marks: the face, and the diamond",
        values: [["Face", "where Ann is talking or being asked"], ["Diamond", "a square turned 45° with soft corners, for things Ann made: forecast, suggestions"], ["Shape", "plain round corners, never squircles"]],
        code: ["AanMascot.tsx", "AanOutlineIcon.tsx"],
      },
      {
        rule: "Two ways to open Ann",
        values: [["Ask Ann", "the side panel, from the action island and every “Ask” button"], ["Ann in the nav", "the full page, also from the panel's expand button"]],
      },
      {
        rule: "Ann's answers are plain text. The person's messages are bubbles",
        values: [["Reports Ann makes", "on a white card"]],
      },
    ],
  },
  {
    title: "Accessibility and display settings",
    rules: [
      {
        rule: "Contrast follows WCAG 2",
        values: [["Text", "4.5 : 1"], ["Large text, outlines, marks", "3 : 1"], ["High contrast", "text 7 : 1, everything else 3 : 1"]],
        code: ["src/test/colourMode.test.ts checks every value"],
      },
      {
        rule: "Interface size scales everything",
        values: [["Steps", "80, 90, 100, 110, 120, 130%"], ["Inline styles with vh or vw", "calc(80vh / var(--ui-scale, 1))"], ["Stylesheets", "vh and vw are handled for you"]],
        code: ["src/lib/uiScale.ts"],
      },
      {
        rule: "Color modes recolor the whole app",
        values: [["Modes", "standard, red-blind, green-blind, blue-blind"], ["With any of them", "High contrast, and Patterns and markers"], ["New status or chart token", "needs a value in every mode"]],
        code: ["src/styles/colour-modes.css"],
      },
      {
        rule: "Dark never flashes white",
        values: [["How", "the theme is set in index.html, before the first paint"]],
      },
      {
        rule: "Every icon-only control has a name",
        values: [["For screen readers", "aria-label"], ["For everyone", "a tooltip with the same words"]],
      },
    ],
  },
  {
    title: "Words",
    rules: [
      {
        rule: "Short, plain and exact",
        yes: "“Select a campaign to continue”",
        no: "Slogans, jokes in working screens, or text that explains the design.",
      },
      {
        rule: "One name for one thing",
        values: [["Automation", "never “rule”"], ["Item ID", "the general name for a product's code"], ["Ann", "never “Aan” or “the assistant”"]],
      },
      {
        rule: "Card and table text doesn't repeat what's around it",
        yes: "“Inventory” on an automation card.",
        no: "“Inventory automation” on every card of the automation page.",
      },
    ],
  },
  {
    title: "Building something new",
    note: "Look here first. If a part does most of the job, add a variant to it rather than making a second one.",
    figure: <PartsTable />,
    rules: [
      {
        rule: "One component per kind, for the whole app",
        why: "A fix or a new look then reaches every page at once.",
        values: [["Includes", "Glance, Signals, Campaign Creator and Notifications"], ["Need something extra", "a variant on the shared part"]],
        no: "A copy of a table, search box or date picker inside one page.",
      },
      {
        rule: "A change to one screen is checked on all of them",
        values: [["Check", "light and dark, pinned and scrolled, open and closed, a narrow window"]],
      },
      {
        rule: "“Same as” means the same in every state",
        yes: "Compare border, height, padding, scrolled look and dark before calling two things the same.",
      },
    ],
  },
  {
    title: "Every number in one place",
    figure: <NumbersTable />,
    rules: [],
  },
  {
    title: "Before calling a screen done",
    figure: <Checklist />,
    rules: [],
  },
];
