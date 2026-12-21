import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import fs from "fs";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/supabase/vite";

/**
 * Writes 404.html as a copy of index.html. Vercel serves 404.html for any path it has no file for, so a refresh on a
 * deep link (/settings/accounts) still boots the app and the router takes over, whichever vercel.json Vercel reads.
 */
const spaFallback = () => ({
  name: "spa-404-fallback",
  apply: "build" as const,
  writeBundle(opts: { dir?: string }) {
    const dir = opts.dir ?? path.resolve(__dirname, "../dist");
    fs.copyFileSync(path.join(dir, "index.html"), path.join(dir, "404.html"));
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    allowedHosts: true,
    hmr: {
      overlay: false,
    },
  },
  // jsxImportSource: the app's JSX runtime (src/lib/annJsx), React's own plus "Ann" in Ann's face in every sentence.
  plugins: [react({ jsxImportSource: "@ann-jsx" }), mcpPlugin(), spaFallback()],
  build: {
    outDir: path.resolve(__dirname, "../dist"),
    emptyOutDir: true,
  },

  resolve: {
    // Critical: ensure a single React instance across all deps.
    // Without this, some libraries can end up calling hooks on a different
    // React copy, which manifests as: "Cannot read properties of null (reading 'useEffect')".
    dedupe: ["react", "react-dom", "react/jsx-runtime"],
    alias: {
      "@ann-jsx/jsx-runtime": path.resolve(__dirname, "./src/lib/annJsx/jsx-runtime.ts"),
      "@ann-jsx/jsx-dev-runtime": path.resolve(__dirname, "./src/lib/annJsx/jsx-dev-runtime.ts"),
      "@": path.resolve(__dirname, "./src"),
      // Pages ported from anarix-ui (Campaign Creator, Dashboard, Signals) keep their own import tree.
      "@legacy": path.resolve(__dirname, "./src/legacy"),
      // One toast system: any "sonner" import resolves to the liquid toaster's API (src/lib/toast).
      sonner: path.resolve(__dirname, "./src/lib/toast/index.ts"),
    },
  },
}));
