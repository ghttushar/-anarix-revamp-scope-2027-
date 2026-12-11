# Colours & type inventory

Builds `public/design-inventory/colors-type-inventory.html`. It lists every colour and type style in `src/`, with its light and dark value and where it is used (page, popup, toast, panel, file and line).

To regenerate, run these from `frontend/` with the dev server running on :8080:

1. `node scripts/design-inventory/scan.cjs` scans the code and writes `out/scan.json` plus `public/__inventory/resolve-list.json`.
2. `node scripts/design-inventory/receive.cjs` starts a one-shot receiver on :5199. Leave it running.
3. Open any app page (e.g. `/advertising/campaign-creator`, which also loads the ported page's CSS). Paste `resolve.browser.js` into the console. It resolves every class and variable in light and dark mode and posts the result to `out/resolved.json`.
4. `node scripts/design-inventory/build.cjs` writes the HTML and removes `public/__inventory`.
