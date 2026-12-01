import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/supabase/vite";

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
  plugins: [react(), mcpPlugin(), mode === "development" && componentTagger()].filter(Boolean),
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
      "@": path.resolve(__dirname, "./src"),
      // Pages ported from anarix-ui (Campaign Creator, Dashboard, Signals) keep their own import tree.
      "@legacy": path.resolve(__dirname, "./src/legacy"),
      // One toast system: any "sonner" import resolves to the liquid toaster's API (src/lib/toast).
      sonner: path.resolve(__dirname, "./src/lib/toast/index.ts"),
    },
  },
}));
