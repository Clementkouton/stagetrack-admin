import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Les pages et Server Actions de la console sont des Server Components :
      // lire l'horloge (new Date(), Date.now()) pendant le rendu serveur est
      // légitime (fenêtres de filtrage, périodes de logs). Cette règle vise
      // les Client Components interactifs uniquement.
      "react-hooks/purity": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Dossiers hors application (outils locaux du sandbox) :
    "skills/**",
    "download/**",
    "upload/**",
    "db/**",
    "scripts/render/**",
  ]),
]);

export default eslintConfig;
