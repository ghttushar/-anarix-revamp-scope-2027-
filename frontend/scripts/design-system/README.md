# Design system

One place for every component in the app, with its variants and states, plus the rules behind them.

| What | Where |
|---|---|
| The page (public, sample data only) | `/design-system` |
| One section | `/design-system/<section>`, for example `/design-system/tables` or `/design-system/rules` |
| Dark | add `?theme=dark` (it doesn't change your saved theme) |
| In the app | Preferences › Design system, `/settings/appearance?tab=design-system` |
| One standalone file | `public/design-inventory/design-system.html` |

The page draws the app's real components, so it changes with them. The standalone file is a snapshot. Rebuild it after a change.

## Rebuild the file

The dev server must be running, and Chrome or Edge must be installed. It takes about 3 minutes.

```
npm run dev
node scripts/design-system/build.mjs
```

| Option | What it does |
|---|---|
| `--only=tables,charts` | only these sections |
| `--out=path.html` | writes somewhere else |
| `--base=http://localhost:5173` | a dev server on another port |

It prints a warning for anything it couldn't read.

## Add a component

1. Find its section in `src/pages/design-system/sections/`.
2. Put it in a `<Group>` as a `<Specimen name="…">`. Use the real component. If it lives inside a page file, export it from there.
3. To show a menu, popup or tooltip open, give the specimen `open` steps: a selector or `text=Label` to click, `{ hover }`, `{ type, value }` and so on. They're listed in `src/components/design-system/Specimen.tsx`.
4. For hover and focus, use the steps `{ hover: "selector" }` and `{ focus: "selector" }`. They turn on the app's own styles for that state, so there's nothing to restyle. `<StateRow>` lays the states out side by side.
5. Run `npx vitest run src/test/designSystem.test.ts`. It fails when a component used on an included page isn't on the design system page.

A new section goes in `src/pages/design-system/registry.tsx`. The page, the Preferences tab, the test and the file all read that list.

## Change a rule or a motion entry

- UI rules: `src/pages/design-system/rules/` (`look`, `layout`, `parts`, `behavior`). Rules are numbered by their order, so add new ones at the end of their group.
- Motion: `src/pages/design-system/motion/`.

## Icons

After adding a new icon from `lucide-react`, run `node scripts/design-system/icons.mjs` to refresh the icon list.

## Files here

- `build.mjs` builds the standalone file.
- `capture.mjs` runs inside the page and reads one section and the styles it uses.
- `browser.mjs` opens a headless browser with an empty profile.
- `icons.mjs` lists the lucide icons the app uses.
