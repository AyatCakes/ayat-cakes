module.exports = {
  testDir: "tests",
  timeout: 25000,
  workers: 2,
  use: { baseURL: "http://127.0.0.1:8743/", reducedMotion: "reduce" },
  webServer: {
    command: "npm start",
    url: "http://127.0.0.1:8743/",
    stdout: "ignore",
    stderr: "ignore",
  },
};
