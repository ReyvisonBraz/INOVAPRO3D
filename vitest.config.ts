import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Funções puras: ambiente node basta (sem jsdom nesta etapa).
    environment: "node",
    globals: true,
    env: {
      VITE_FIREBASE_API_KEY: "test-api-key",
      VITE_FIREBASE_AUTH_DOMAIN: "test-project.firebaseapp.com",
      VITE_FIREBASE_PROJECT_ID: "test-project",
      VITE_FIREBASE_STORAGE_BUCKET: "test-project.appspot.com",
      VITE_FIREBASE_MESSAGING_SENDER_ID: "000000000000",
      VITE_FIREBASE_APP_ID: "1:000000000000:web:test000000000000",
    },
    include: ["src/**/*.test.ts", "api/**/*.test.ts", "server/**/*.test.ts", "shared/**/*.test.ts"],
  },
});
