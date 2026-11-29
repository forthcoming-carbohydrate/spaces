import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  // Generated code: shadcn/ui components and the TanStack route tree.
  ignorePatterns: [
    ...cloudflare.ignorePatterns,
    "src/components/ui/**",
    "src/routeTree.gen.ts",
  ],
  overrides: [
    {
      // three.js (`import * as THREE`) and Rapier are idiomatically namespace-imported.
      files: ["sim/**"],
      rules: { "import/no-namespace": "off" },
    },
  ],
});
