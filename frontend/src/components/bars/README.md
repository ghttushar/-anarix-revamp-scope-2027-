# Bars

The app has three bars: the page level metric bar, the table toolbar and the chart bar. Every page is built from them,
and each one has **fixed zones**:

- **Constant controls sit at fixed ends and never move.**
- **Only the middle slot changes** from page to page, and every setting there is a dropdown chip.

A new feature never decides where a control goes. It fills a slot.

The live reference, captured from the running app, is `public/design-inventory/bars-inventory.html`.

## 1. Page level metric bar

`AppTaskbar` (also exported as `PageBar`) in `components/layout/AppTaskbar.tsx`.

```
[breadcrumb] | [date range] [settings… (chips)] [Run]  ·····  [account · synced] [island-off utilities]
 fixed 1      variable                        fixed                                    fixed, always last
```

- **Placement:** one row, always directly under the page heading.
- **Breadcrumb:** only on pages that are a level inside another (`breadcrumbs`, two or more crumbs, such as
  Campaign Manager › campaign › ad group). It comes first; top-level pages have none. Long names truncate (full name on
  hover) so the bar stays one row.
- **Date range:** `showDateRange` puts it first. Use `dateRangeOverride` for a page-local range.
- **Settings:**
  - `showAdType` and `showFrequency` are the built-in settings.
  - `filters` takes this page's settings as `BarFilter[]` (`BarChip` props plus a `key`).
- **Search:** `search={{ value, onChange, placeholder }}` puts a page-wide search field (`BarSearch`) at the right end of
  the settings zone, before the account. Use it when the search belongs to the page (Campaign Manager: it filters
  whichever tab is showing), and pass `hideSearch` to that page's `DataTableToolbar`.
- **Escape hatch:** `children` is for a control that is not a select, such as the product picker.
  Build it on `BarChipTrigger`.
- **Run:** `showRunButton` with `onRun`. It always sits right after the last setting (it applies them), before the
  account and sync status.

## 2. Table toolbar

`DataTableToolbar` in `components/advertising/DataTableToolbar.tsx`. Rendered directly before a table frame
(`data-table-frame`), it becomes that card's top band: toolbar and table share one card (CSS adjacency, no props).

```
[Primary] [view] [🔍 Search]   or   [Primary] [n selected · Clear · actions]   ·····   [ ✎ Edit | Δ Delta  ⇅ Group  ⏷ Filter  ▥ Columns | ⤒ Upload  ⤓ Export ]
```

**Search** is a magnifier that opens into a field (Esc or leaving it empty closes it; a query keeps it open). The
page's long description goes in `searchPlaceholder` and shows as the tooltip; the field itself says "Search…".

**The primary action** (Create / Add / Save) sits at the far left, away from the table tools. **The actions** sit on the right in one grouped strip as icons only, in a magnify dock (`components/motion/MagnifyDock`): the tool under the pointer swells and the glide tooltip names it
(`.k-group`), each an icon with a short visible name (`BarIconButton name=`) and a tooltip, using the Anarix icons
(`components/icons`). They always come in this order (`TABLE_TOOLBAR_ORDER`):

| Group | Actions, in order | Props |
|---|---|---|
| Mode | Edit | `showViewToggle` + `onViewModeChange` |
| View tools | Delta, Group by, Filter, Columns | `onShowDeltasChange`, `sortableFields`, `filterFields`, `columns` |
| Data I/O | Upload, Export | `showUpload` / `onUploadClick`, `onDownload` |

**Columns** opens `ColumnList`: click a row to show or hide a column, drag it to move the column (the row floats, a
primary line marks the gap). A page uses `useTableColumns(key, defs)`: spread its `toolbar` on the toolbar and give its
`visible` ids to the table, whose head, body and totals rows take them as `<TableRow columns={…}>` with `data-col` on
each cell. Campaign Manager gets the same from `useAdTableToolbar`.

A table only switches an action on or off. It never reorders them or adds its own.

**Applied filters** have one designated place: a second line inside the toolbar, under the tools, shown only while
something narrows the table (it slides open and closed):

```
[⏷ FILTERED BY +] [Search contains “x” ×] [Status is Live ×] …   ·····   [Clear all]
```

Each applied filter is a chip (field · operator · value); clicking it opens the Filter editor and × removes it; the + after the label adds another. The
search query shows as its own chip. Pages get this for free from `activeFilters` and `searchValue`; they never draw
their own filter row.

**Slots:**

- `view` is a segmented switch before the search, such as Products | Orders.
- `primaryAction` is the first thing on the left side (before the view and search): Create campaign, Add keyword and so on. It stays there in edit and selection modes.
- `selection` takes over the left zone while rows are selected: the count, Clear and actions on the selection. Those
  actions are `BarIconButton`s.

## 3. Chart bar

`ChartCard` in `components/charts/ChartCard.tsx`. Use `ChartBar` alone only outside a card, as in a modal.

```
Title · context ⓘ                         [settings…] [chart type ▾] [action]  ⤢
                          (plot)
                     ● series  ● series  ● series        (legend, centred)
```

- **Title:** `title`, with `context` for the period or "Showing N items", and an optional `info`.
- **Right side:** everything after the title is right-aligned, at the same control size as the other bars.
  - `controls`: this chart's settings as `BarChip`s (metrics, multi, max 4; frequency; compare).
  - `chartTypes`: the chart type as a dropdown chip (line, bar, area, scatter).
  - `action`: the card's one page action, if it has one (the heatmap's Create schedule). What it opens goes in `panel`,
    which unfolds inside the card under the plot.
  - Expand: always last.
- **No ⋯ menu** and no downloads.
- **Under the plot:** `legend` (centred), or `footer` for a scale such as a gradient.
- **Height:** `height` is `sm` (240) / `md` (300) / `lg` (400), `"fill"` or `"auto"`.
- **Drawing:** use the shared theme in `components/charts/theme.tsx`:
  - `AXIS` / `VALUE_AXIS` / `GRID` for axes and grid
  - `lineSeries` / `areaSeries` + `seriesGradients` / `barSeries` for series (stacked areas use a soft solid fill)
  - `CURSOR_LINE` / `CURSOR_BAND` for the hover guide
  - `ChartTooltip` for the tooltip card
  - `compactCurrency` / `compactNumber` for axis labels
- **Colours:** from `lib/constants/metrics.ts`.

## Where does my new option go?

| The option… | Put it in |
|---|---|
| scopes the whole page (date, account-level filter, ad type) | a page bar chip (`filters`) |
| refreshes or applies the page's settings | Run, which already exists |
| acts on the table's rows or view (sort, filter, columns, export) | a toolbar icon, in its group |
| switches what the table lists (Products / Orders) | the toolbar `view` |
| creates something new from the table | the toolbar `primaryAction`, one per table |
| acts on selected rows | the toolbar `selection.actions` |
| changes one chart (metric, frequency, compare) | a chart bar chip (`controls`) |
| changes how one chart draws (line / bar) | `chartTypes` (the type dropdown) |

## Parts

These are in `components/bars`. Every control in a bar is `h-8` (2rem).

- **`BarChip`:** the only way a bar shows a setting. It is single select, or `multiple` with `max` and `min`.
- **`BarChipTrigger`:** the chip face, for custom panels.
- **`BarIconButton`:** an icon action with its name in a tooltip, `active`, and `badge` (a count or a dot).
- **`BarSegmented`:** a segmented switch, labelled or `iconOnly`.
- **`BarDivider`:** the line between groups.
- **Buttons:** `Button size="xs"` (h-8) and `size="icon-sm"` (h-8 square).

## Grouping, headers, icons

- **Grouped controls:** the table toolbar's actions sit in one inset strip (`k-group`). The page bar's settings stay
  separate chips (inset wells), not one merged strip.
- **Breadcrumb (level pages):** a small faint caption line above the page bar's controls, not a control.
- **Column headers:** sort hugs the label on its free side, pin sits at the cell's far edge; both appear on hover and
  take no width; an active one stays visible.
- **Deltas:** `DeltaBadge` is a small tinted pill (11px).
- **Icons:** draw new icons into `components/icons` (16px grid, 1.3 stroke, round joins) instead of mixing libraries.
