const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./test",
  timeout: 90000,
  expect: { timeout: 15000 },
  fullyParallel: false,
  use: {
    baseURL: "http://127.0.0.1:8765",
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: "python3 -m http.server 8765 --bind 127.0.0.1",
    url: "http://127.0.0.1:8765",
    reuseExistingServer: true,
  },
});
