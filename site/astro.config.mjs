// @ts-check
import { defineConfig } from "astro/config";

// Served at kinan.maarrawi.com/taqlid/ through a proxy rule on the portfolio's Netlify site.
// The build goes to dist/taqlid/ so the site also works at <taqlid site>/taqlid/ on its own domain.
export default defineConfig({
  site: "https://kinan.maarrawi.com",
  base: "/taqlid",
  trailingSlash: "always",
  outDir: "./dist/taqlid",
  build: { format: "directory" },
  i18n: {
    defaultLocale: "en",
    locales: ["en", "ar"],
    routing: { prefixDefaultLocale: false },
  },
});
