import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "HumanSignal — Human conversation, clearer",
    description: "Locally flags repetitive and promotional comment patterns. Decisions stay explainable and reversible.",
    permissions: ["storage"],
    host_permissions: ["https://www.youtube.com/*"],
  },
});
