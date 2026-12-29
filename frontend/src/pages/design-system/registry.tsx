import type { ComponentType } from "react";
import Advertising from "./sections/Advertising";
import Ann from "./sections/Ann";
import Automation from "./sections/Automation";
import Catalog from "./sections/Catalog";
import Charts from "./sections/Charts";
import Controls from "./sections/Controls";
import Dates from "./sections/Dates";
import DayParting from "./sections/DayParting";
import Deltas from "./sections/Deltas";
import Feedback from "./sections/Feedback";
import Foundations from "./sections/Foundations";
import Logs from "./sections/Logs";
import Motion from "./sections/Motion";
import Profitability from "./sections/Profitability";
import Rules from "./sections/Rules";
import Shell from "./sections/Shell";
import Tables from "./sections/Tables";
import Uploads from "./sections/Uploads";

/** Every section of the design system, in page order. `id` is its address: /design-system/<id>. */
export interface DesignSection {
  id: string;
  title: string;
  /** One line under the title. */
  note: string;
  Component: ComponentType;
}

export const SECTIONS: DesignSection[] = [
  { id: "foundations", title: "Foundations", note: "Colors in both themes, chart colors, type, shape and icons.", Component: Foundations },
  { id: "rules", title: "UI rules", note: "How the app looks and behaves, rule by rule, with exact values. Refer to a rule by its number.", Component: Rules },
  { id: "controls", title: "Controls", note: "Buttons, dropdowns, tools, tabs, menus, fields and search, in every state.", Component: Controls },
  { id: "dates", title: "Date pickers", note: "One picker for the whole app, in each of its forms.", Component: Dates },
  { id: "deltas", title: "Deltas", note: "How a change against an earlier period is shown.", Component: Deltas },
  { id: "feedback", title: "Status, dialogs and messages", note: "What the app says back: statuses, tooltips, dialogs, toasts, empty states and flow footers.", Component: Feedback },
  { id: "tables", title: "Tables", note: "Three kinds of table, one toolbar, and what every tool in it opens.", Component: Tables },
  { id: "charts", title: "Charts", note: "The one chart card, its kinds, tooltip and menus.", Component: Charts },
  { id: "uploads", title: "Bulk upload", note: "One upload dialog, from the first drop to the last conflict.", Component: Uploads },
  { id: "profitability", title: "Profitability", note: "Dashboard, Profit & Loss, Trends and Geographical.", Component: Profitability },
  { id: "catalog", title: "Catalog", note: "The products table with its cost editor, and Creative Lab.", Component: Catalog },
  { id: "advertising", title: "Advertising", note: "Campaign Manager, Targeting Actions, Impact Analysis and Creation activity.", Component: Advertising },
  { id: "automation", title: "Automation", note: "Automation Agents: the home screen and the templates popup.", Component: Automation },
  { id: "day-parting", title: "Day Parting", note: "The hourly heatmap with its schedule form, and Scheduled Jobs down to a single job.", Component: DayParting },
  { id: "logs", title: "Logs", note: "The change log, its filters, and what each View link opens.", Component: Logs },
  { id: "ann", title: "Ann", note: "Ask Ann in the side panel, Ann's own page, and every kind of answer.", Component: Ann },
  { id: "shell", title: "App shell", note: "What surrounds every page: nav, page bar, action island, notifications, keyboard, and the states a page can be in.", Component: Shell },
  { id: "motion", title: "Motion", note: "Every animation and micro-interaction: what starts it, how far it moves, how long it takes and on which curve. Click a sample to play it.", Component: Motion },
];
