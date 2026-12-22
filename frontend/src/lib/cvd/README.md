# Colour vision and contrast

What people choose is in Preferences › General: `lib/colourMode.ts` (Standard, Protanopia, Deuteranopia or Tritanopia, with **High contrast** and **Patterns and markers** as switches that work with each). The colours are blocks in `styles/colour-modes.css`. This folder is the maths behind them, and the Developer tool that shows the app the way a colour-blind person sees it.

A colour mode **adapts** the colours so they stay apart for that person. The Developer tool **simulates** the condition, which only helps someone who doesn't have it.

## Models

| Profile | Model | Where the numbers come from |
|---|---|---|
| Protanopia, Deuteranopia | Machado, Oliveira & Fernandes 2009, severity 1.0 | The authors' table: inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation |
| Tritanopia | Brettel, Viénot & Mollon 1997, two half-planes | libDaltonLens (linear-RGB form) |

Machado's model shifts cone sensitivities, which its authors don't claim works for tritanopia, so tritanopia uses Brettel.

- `matrices.ts` holds the numbers. `install.ts` builds the SVG filters from them and `simulate.ts` runs them in JS, so the screen and the tests agree.
- The maths runs in linear RGB.
- The filter sits on `<html>`. On any other element it would become the containing block of `position: fixed` children and move the docks, dialogs and island.
- A filter can't branch, so Brettel's two planes are both drawn and a thresholded alpha mask picks between them.

## What the modes must meet

`test/colourMode.test.ts` reads the stylesheets and checks every pair in `pairs.ts`, light and dark:

- **Contrast** (`contrast.ts`, WCAG 2.2): High contrast 7:1 for text and 3:1 for outlines and marks. The colour vision modes 4.5:1 and 3:1 for the colours they change. With both on, status text is 7:1 on a card and on its own tint, and 4.5:1 in a selected row, which leaves room to keep the colours apart.
- **Telling apart** (`distance.ts`, OKLab distance × 100 after simulation): 8 or more. With both on, statuses that also have a text label may go down to 4 (gains and losses, and chart series, never do). WCAG sets no such number; it is a guideline.

A new component that puts two colours together adds its pair to `pairs.ts`. A new status or chart token needs a value in every mode.

## Patterns and markers

`components/charts/cues.tsx`: pass `cue(i)` to `lineSeries`, `areaSeries` and `barSeries`. Charts whose dashes already mean "previous" or "impact" use `useSeriesCues(true)` (markers only). Statuses use `components/status/ToneShape.tsx`.

## Limits

- Full dichromacy for an average observer on a calibrated sRGB screen. Real vision and screens vary.
- Colours written straight into a component don't change with the mode.
