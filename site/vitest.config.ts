import { defineConfig } from "vitest/config";

// Vitest replaces CSS imports with empty strings by default. src/lib/styles.test.ts reads the
// stylesheets as text (?raw), so let those through.
export default defineConfig({
  test: { css: { include: [/src\/styles\/.*\.css/] } },
});
