const SHARED_MCP =
  "cli-core's appMcpCommand; its own tests drive it, and src/mcp.test.ts runs zm's server, config, revoke, status and " +
  "refusals"
const SHARED_REPORTS = "cli-core's appDoctorCommand; its app-mcp-command test creates and shows a report"
const LONG_RUNNING = `starts an HTTP server or a background process that runs until stopped; ${SHARED_MCP}`
const WRITES_CLIENT = `writes an agent client's own configuration or starts a child server; ${SHARED_MCP}`

export const UNTESTED: { command: string; option?: string; reason: string }[] = [
  {
    command: "store migrate",
    option: "--no-backup",
    reason: "cli-core's storeMigrateCommand; its store-maintenance tests migrate without a rollback copy",
  },
  ...["meetings list", "meetings show"].map((command) => ({
    command,
    option: "--backend",
    reason:
      "cli-core 0.660.0 src/store/meetings-read-through.test.ts drives archive, server and both on a shared source",
  })),
  ...["--query", "--meeting"].map((option) => ({
    command: "meetings sync",
    option,
    reason:
      "cli-core 3.4.1 src/store/meetings-read-through.test.ts drives it on a shared source; zm mounts it unchanged",
  })),
  {
    command: "session start",
    option: "--no-browser",
    reason: "cli-core's oauthSessionCommand; its oauth-session test drives start without a browser",
  },
  { command: "doctor reports show", reason: SHARED_REPORTS },
  { command: "doctor reports create", reason: SHARED_REPORTS },
  { command: "doctor reports create", option: "--run", reason: SHARED_REPORTS },
  { command: "doctor reports create", option: "--output", reason: SHARED_REPORTS },
  {
    command: "doctor",
    option: "--online",
    reason: "connects to Zoom and npm; cli-core's appDoctorCommand, whose app-mcp-command tests drive --online",
  },
  ...[undefined, "--port", "--public-url", "--permission", "--profiles"].map((option) => ({
    command: "mcp server start",
    ...(option ? { option } : {}),
    reason: LONG_RUNNING,
  })),
  { command: "mcp server stop", reason: LONG_RUNNING },
  { command: "mcp server stop", option: "--profiles", reason: LONG_RUNNING },
  ...["--port", "--public-url"].map((option) => ({ command: "mcp serve", option, reason: LONG_RUNNING })),
  ...[undefined, "--allow-writes", "--permission"].map((option) => ({
    command: "mcp add",
    ...(option ? { option } : {}),
    reason: WRITES_CLIENT,
  })),
  ...[undefined, "--permission"].map((option) => ({
    command: "mcp check",
    ...(option ? { option } : {}),
    reason: WRITES_CLIENT,
  })),
  {
    command: "doctor",
    option: "--online",
    reason: "reaches the npm registry; cli-core's own tests drive the check, and this CLI only names its package",
  },
  {
    command: "",
    option: "--version",
    reason: "Installed-package acceptance checks the actual bin version; Commander exits before preAction tracing.",
  },
  {
    command: "",
    option: "--help-all",
    reason:
      "first-screen.test.ts and the installed-package acceptance check it; Commander exits before preAction tracing.",
  },
  {
    command: "",
    option: "--compact",
    reason: "cli-core 0.550.0 src/cli/compact.test.ts covers the shared switch; zm adds no compact rows of its own.",
  },
]
