import { createReadStream } from "node:fs"
import { join } from "node:path"
import { addAbortSignal } from "node:stream"
import { fileURLToPath } from "node:url"
import {
  CliError,
  errorObjectOf,
  exitCodeOfError,
  isCliError,
  readBatchInput,
  renderError,
  systemKeyring,
} from "@wirecat/cli-base"
import { hostFetch } from "@wirecat/cli-base/http"
import { startCli } from "@wirecat/cli-core/start"
import { dropOwnFolderOverrides } from "../folders.js"
import { ZM, ZOOM_HOSTS } from "../identity.js"
import { VERSION } from "../version.js"

let answerPolicy: typeof import("../answer-policy.js") | undefined
dropOwnFolderOverrides()
await startCli({
  app: ZM,
  run: async (entry) => {
    // These load cli-core's command tree, which a bare --version never needs.
    answerPolicy = await import("../answer-policy.js")
    const [
      { runsDirFor },
      { readConfig },
      { isMovedZmRun, legacyLoginService, moveLegacyFolders, zmPaths },
      { writeExportFile },
      { run },
      { lazyRunLog },
      { followRecordingArchiveUnits },
      { createStoreConnector },
      { writeStream },
      { TOKEN_LOG_ALLOW },
      { TokenManager },
      { zoomClientId },
    ] = await Promise.all([
      import("@wirecat/cli-core"),
      import("../config.js"),
      import("../folders.js"),
      import("../output-file.js"),
      import("../program.js"),
      import("../run-log.js"),
      import("../recording-schedule-systemd.js"),
      import("../store-connection.js"),
      import("../streaming.js"),
      import("@wirecat/cli-core"),
      import("../tokens.js"),
      import("../zoom-app.js"),
    ])
    moveLegacyFolders()
    const paths = zmPaths()
    const configPath = join(paths.config, "config.json")
    // The bin, not this file: the installer's link on PATH leads to it, and that link outlives an upgrade.
    const recordingScheduleTarget = {
      runtime: process.execPath,
      cliPath: fileURLToPath(new URL("zm.js", import.meta.url)),
    }
    for (const line of await followRecordingArchiveUnits({
      ...recordingScheduleTarget,
      env: entry.env,
      configDir: paths.config,
    }).catch(() => []))
      process.stderr.write(`${line}\n`)
    const tokenRun = lazyRunLog({
      runsDir: runsDirFor(ZM, entry.env),
      command: "oauth token",
      version: VERSION,
      allow: TOKEN_LOG_ALLOW,
    })
    // A recording download streams for as long as the archive timer allows (TimeoutStartSec=6h).
    const zoomFetch = hostFetch({ hosts: ZOOM_HOSTS, timeoutMs: 6 * 3600_000 })
    let failed = true
    try {
      const tokens = new TokenManager({
        get clientId() {
          return zoomClientId(readConfig(configPath), entry.env) ?? ""
        },
        keyring: systemKeyring,
        service: ZM.appName,
        configDir: paths.config,
        isolated: isMovedZmRun(),
        legacyService: legacyLoginService(),
        fetch: zoomFetch,
        log: tokenRun.log,
      })
      const code = await run(entry.args, {
        configPath,
        recordingScheduleTarget,
        tokens,
        connectStore: createStoreConnector({ env: entry.env }),
        fetch: zoomFetch,
        outputIsTTY: entry.tty,
        env: entry.env,
        signal: entry.signal,
        writeFile: writeExportFile,
        readBatchInput: async (path, signal) => {
          signal?.throwIfAborted()
          const input = path === "-" ? process.stdin : createReadStream(path, { signal })
          if (signal && path === "-") addAbortSignal(signal, input)
          try {
            return await readBatchInput(input, { signal })
          } catch (error) {
            signal?.throwIfAborted()
            if (isCliError(error)) throw error
            throw new CliError("configuration_error", "could not read the batch input file or stdin")
          }
        },
        streamData: (text, signal) => writeStream(process.stdout, text, signal),
        data: (text) => process.stdout.write(text),
        diagnostic: (text) => {
          if (!entry.outputClosed()) process.stderr.write(text)
        },
        openBrowser: entry.openBrowser,
        // entry.ask answers no without asking when stdout is not a terminal; leaving confirm out then says to add --yes.
        confirm:
          entry.tty && process.stdin.isTTY && process.stderr.isTTY ? (question) => entry.ask(question) : undefined,
        atStart: entry.atStart,
      })
      failed = code !== 0
      return code
    } finally {
      await tokenRun.finish(failed ? "failed" : "success").catch(() => {
        // The run's own result is already decided; a lost log line must not change it.
      })
    }
  },
  fail: (error, entry) => {
    const diagnostic = (text: string) => process.stderr.write(text)
    if (answerPolicy) return answerPolicy.reportFailure(error, entry.args, { diagnostic, outputIsTTY: entry.tty })
    // Only when answer-policy.js itself could not load.
    const object = errorObjectOf(error)
    diagnostic(`${renderError(object, { cli: ZM.command, interactive: entry.tty })}\n`)
    return exitCodeOfError(object)
  },
})
