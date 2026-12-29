// Rebuilds src/pages/design-system/lucideInApp.ts: the Lucide icons the design system's screens import.
//   node scripts/design-system/icons.mjs
import fs from "node:fs";
import path from "node:path";

// Screens the design system leaves out, and the design system itself.
const SKIP = /signals|glance|onboarding|pages[\\/]settings|components[\\/]settings|billing|integrations|pages[\\/]lab|[\\/]bi[\\/]|[\\/]amc[\\/]|[\\/]auth[\\/]|[\\/]logs[\\/]|design-system|[\\/]test[\\/]|[\\/]legacy[\\/]/i;
const names = new Set();
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (SKIP.test(p)) continue;
    if (e.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(e.name))
      for (const m of fs.readFileSync(p, "utf8").matchAll(/import\s*\{([^}]*)\}\s*from\s*["']lucide-react["']/g))
        for (const part of m[1].split(",")) {
          const name = part.trim().split(/\s+as\s+/)[0].trim();
          if (/^[A-Z]\w+$/.test(name) && !/^Lucide(Icon|Props)$/.test(name)) names.add(name);
        }
  }
})("src");

const lines = [];
let line = " ";
for (const n of [...names].sort()) {
  if (line.length + n.length > 140) { lines.push(line); line = " "; }
  line += ` ${n},`;
}
lines.push(line);
const body = lines.join("\n");
fs.writeFileSync(
  "src/pages/design-system/lucideInApp.ts",
  `/** The Lucide icons the design system's screens use. Written by scripts/design-system/icons.mjs. */\nimport {\n${body}\n} from "lucide-react";\n\nexport const LUCIDE_IN_APP = {\n${body}\n};\n`,
);
console.log(`${names.size} icons`);
