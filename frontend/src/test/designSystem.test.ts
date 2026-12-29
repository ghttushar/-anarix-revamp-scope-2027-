import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import path from "path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/*
  The design system page must show every component the app's pages use. This follows the imports of each included page and
  of the design system's sections, and compares the components they reach. When it fails, either add a sample to a section
  in src/pages/design-system/sections, or say below why the component isn't shown.
*/

const SRC = path.resolve(__dirname, "..");

/** Pages whose components belong on the design system page. */
const PAGES = [
  "pages/profitability/Dashboard.tsx", "pages/profitability/Trends.tsx", "pages/profitability/ProfitLoss.tsx", "pages/profitability/Geographical.tsx",
  "pages/catalog/Products.tsx", "pages/catalog/CreativeLab.tsx",
  "pages/advertising/CampaignManager.tsx", "pages/advertising/ImpactAnalysis.tsx", "pages/advertising/TargetingActions.tsx", "pages/advertising/RuleAgents.tsx",
  "pages/dayparting/HourlyData.tsx", "pages/dayparting/ScheduledJobs.tsx", "pages/dayparting/ScheduleJobs.tsx",
  "pages/aan/Workspace.tsx", "pages/settings/Logs.tsx", "pages/NotFound.tsx",
  "components/layout/AppLayout.tsx", "features/creative/CreativeFeatures.tsx",
  "legacy/app/components/pages/advertising-page/campaign-creator/steps/creation-activity.tsx",
];

/** Not shown, and why. A path covers the whole file; "path#Name" covers one component in it. */
const NOT_SHOWN: Record<string, string> = {
  // the same look, shown under another name
  "components/advertising/ImpactDateRangePair.tsx": "The comparison date picker with Impact's labels; the picker is in Date pickers.",
  "components/kit/AnimatedList.tsx#MotionTableRow": "A table row that fades out; its timing is in Motion.",
  "features/creative/AmbientBackground.tsx": "The drifting background dots; their timing is in Motion.",
  // nothing to look at
  "features/creative/KeyboardNavigation.tsx": "Only adds keyboard shortcuts.",
  "legacy/app/components/signals/common/split-page.tsx": "Only places the list beside the page.",
  "legacy/app/components/signals/common/resizable-column.tsx": "An invisible strip you drag to resize the list.",
  // the levels inside Campaign Manager are left out; their own parts are in Advertising
  "hooks/useAdTableToolbar.tsx": "Picks the table for a campaign level.",
  "components/tables/AdEntityTable.tsx#AdEntityTable": "Campaign level.",
  "components/tables/AdGroupsTable.tsx": "Campaign level.",
  "components/tables/KeywordTargetingTable.tsx": "Campaign level.",
  "components/tables/NegativeTargetingTable.tsx": "Campaign level.",
  "components/tables/PageTypeTable.tsx": "Campaign level.",
  "components/tables/PlacementsTable.tsx": "Campaign level.",
  "components/tables/PlatformTable.tsx": "Campaign level.",
  "components/tables/ProductAdsTable.tsx": "Campaign level.",
  "components/tables/ProductTargetingTable.tsx": "Campaign level.",
  "components/tables/SearchTermsTable.tsx": "Campaign level.",
  // in the code, but nothing in the app opens them
  "components/advertising/CreateCampaignModal.tsx": "Never opened: New campaign goes to Campaign Creator.",
  "components/panels/CreateCampaignPanel.tsx": "Never opened: New campaign goes to Campaign Creator.",
  "components/profitability/PeriodBreakdownPanel.tsx": "Never opened: the KPI cards unfold instead.",
  "features/creative/DataStoryMode.tsx": "Never started.",
};

type Use = { file: string; name: string };
interface Module { uses: Use[]; exports: Map<string, Use | null>; stars: string[]; components: Set<string> }

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? path.join(SRC, spec.slice(2)) : spec.startsWith("@legacy/") ? path.join(SRC, "legacy", spec.slice(8)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  const hit = ["", ".tsx", ".ts", "/index.tsx", "/index.ts"].map((ext) => base + ext).find((p) => existsSync(p) && statSync(p).isFile());
  return hit && /\.tsx?$/.test(hit) ? hit : null;
}

const cache = new Map<string, Module>();
/** What one file imports, and which components it exports. */
function read(file: string): Module {
  const known = cache.get(file);
  if (known) return known;
  const mod: Module = { uses: [], exports: new Map(), stars: [], components: new Set() };
  cache.set(file, mod);
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.ES2020, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const isExported = (n: ts.Node) => ts.canHaveModifiers(n) && !!ts.getModifiers(n)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  const isDefault = (n: ts.Node) => ts.canHaveModifiers(n) && !!ts.getModifiers(n)?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
  const add = (name: string) => { if (/^[A-Z][a-z]/.test(name) && file.endsWith(".tsx")) mod.components.add(name); };

  for (const node of source.statements) {
    if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) {
      const target = resolveImport(file, (node.moduleSpecifier as ts.StringLiteral).text);
      if (!target || !node.importClause) continue;
      if (node.importClause.name) mod.uses.push({ file: target, name: "default" });
      const named = node.importClause.namedBindings;
      if (named && ts.isNamespaceImport(named)) mod.uses.push({ file: target, name: "*" });
      if (named && ts.isNamedImports(named)) named.elements.filter((e) => !e.isTypeOnly).forEach((e) => mod.uses.push({ file: target, name: (e.propertyName ?? e.name).text }));
    } else if (ts.isExportDeclaration(node) && !node.isTypeOnly) {
      const target = node.moduleSpecifier ? resolveImport(file, (node.moduleSpecifier as ts.StringLiteral).text) : null;
      if (!node.exportClause && target) mod.stars.push(target);
      if (node.exportClause && ts.isNamedExports(node.exportClause))
        node.exportClause.elements.filter((e) => !e.isTypeOnly).forEach((e) => {
          const inner = (e.propertyName ?? e.name).text;
          mod.exports.set(e.name.text, target ? { file: target, name: inner } : null);
          if (!target) add(e.name.text);
        });
    } else if (isExported(node)) {
      if (ts.isVariableStatement(node)) node.declarationList.declarations.forEach((d) => { if (ts.isIdentifier(d.name)) { mod.exports.set(d.name.text, null); add(d.name.text); } });
      else if (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) {
        const name = node.name?.text ?? "Default";
        mod.exports.set(isDefault(node) ? "default" : name, null);
        if (isDefault(node)) mod.components.add("default"); else add(name);
      }
    } else if (ts.isExportAssignment(node)) {
      mod.exports.set("default", null);
      mod.components.add("default");
    }
  }
  // lazy(() => import("…"))
  const visit = (n: ts.Node) => {
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteral(n.arguments[0])) {
      const target = resolveImport(file, n.arguments[0].text);
      if (target) mod.uses.push({ file: target, name: "default" });
    }
    ts.forEachChild(n, visit);
  };
  visit(source);
  return mod;
}

/** Follows "export { X } from" to the file that really holds the component. */
function origin(use: Use, depth = 0): Use {
  if (depth > 8) return use;
  const mod = read(use.file);
  const via = mod.exports.get(use.name);
  if (via) return origin(via, depth + 1);
  if (!mod.exports.has(use.name)) for (const star of mod.stars) if (origin({ file: star, name: use.name }, depth + 1) && read(star).exports.has(use.name)) return origin({ file: star, name: use.name }, depth + 1);
  return use;
}

const short = (file: string) => path.relative(SRC, file).replace(/\\/g, "/");

/**
 * Every component reached from these files, as "path#Name". A page that a section shows whole counts with everything on
 * it; one that only lends a part (a named import) counts for that part alone.
 */
function reach(entries: string[], partsOnly: boolean): Set<string> {
  const found = new Set<string>();
  const seen = new Set<string>();
  const queue = [...entries];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const raw of read(file).uses) {
      const use = origin(raw);
      if (short(use.file).startsWith("components/design-system/")) continue;
      if (read(use.file).components.has(use.name)) found.add(`${short(use.file)}#${use.name}`);
      const lentPart = partsOnly && short(use.file).startsWith("pages/") && !short(use.file).startsWith("pages/design-system/") && use.name !== "default";
      if (!lentPart) queue.push(use.file);
    }
  }
  return found;
}

const SECTIONS = path.join(SRC, "pages/design-system/sections");

describe("design system page", () => {
  const needed = reach(PAGES.map((p) => path.join(SRC, p)), false);
  const shown = reach(readdirSync(SECTIONS).map((f) => path.join(SECTIONS, f)), true);
  const isListed = (id: string) => id in NOT_SHOWN || id.split("#")[0] in NOT_SHOWN;

  it("starts from pages that exist", () => {
    expect(PAGES.filter((p) => !existsSync(path.join(SRC, p)))).toEqual([]);
    expect(needed.size).toBeGreaterThan(150);
  });

  it("shows every component the pages use", () => {
    expect([...needed].filter((id) => !shown.has(id) && !isListed(id)).sort()).toEqual([]);
  });

  it("keeps the not-shown list current", () => {
    const stale = Object.keys(NOT_SHOWN).filter((id) => ![...needed].some((n) => (n === id || n.split("#")[0] === id) && !shown.has(n)));
    expect(stale).toEqual([]);
  });
});
