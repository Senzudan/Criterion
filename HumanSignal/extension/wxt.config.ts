import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "Criterion — Clearer comment reading",
    description: "Explainable, local-first comment pattern review with reversible controls.",
    permissions: ["storage"],
    host_permissions: ["https://www.youtube.com/*"],
  },
});
