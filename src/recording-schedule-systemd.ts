import { execFile } from "node:child_process"
import { existsSync, realpathSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { homedir } from "node:os"
import { isAbsolute, join } from "node:path"
import { CliError, isCliError } from "@wirecat/cli-base"
import {
  globalRoots,
  isGlobalInstall,
  openOrdinaryFile,
  programEntry,
  syncDirectory,
  unitCredentialStorage,
  unitSearchPath,
  writeFileAtomic,
} from "@wirecat/cli-core"
import { checkCancelled } from "./errors.js"
import { sameConfigFolder } from "./folders.js"
import {
  parseRecordingScheduleJob,
  type RecordingScheduleBackend,
  type RecordingScheduleJob,
  type RecordingScheduleUnits,
} from "./recording-schedule.js"
import { recordingScheduleDirectory } from "./recording-schedule-store.js"

export type RecordingScheduleExecutor = (
  executable: string,
  args: readonly string[],
  options: { shell: false; signal?: AbortSignal },
) => Promise<{ exitCode: number }>
const execute: RecordingScheduleExecutor = (executable, args, options) =>
  new Promise((resolve, reject) => {
    execFile(
      executable,
      [...args],
      {
        shell: false,
        signal: options.signal,
        timeout: 30000,
        maxBuffer: 65536,
        encoding: "utf8",
        windowsHide: true,
      },
      (error) => {
        if (!error) return resolve({ exitCode: 0 })
        if (typeof error.code === "number") return resolve({ exitCode: error.code })
        if (error.code === "ENOENT") return reject(new CliError("configuration_error", "systemctl is unavailable"))
        reject(
          new CliError(
            "outcome_unknown",
            "archive timer command was interrupted; inspect its saved pending job and systemctl status",
          ),
        )
      },
    )
  })
const missing = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT"
const quote = (value: string, expandDollar: boolean) =>
  `"${value
    .replaceAll("\\", "\\\\")
    .replaceAll('"', '\\"')
    .replaceAll("%", "%%")
    .replaceAll("$", () => (expandDollar ? "$$" : "$"))
    .replaceAll("\t", "\\t")}"`
export const recordingArchiveUnitDirectory = (env: NodeJS.ProcessEnv): string =>
  join(env.XDG_CONFIG_HOME ?? join(env.HOME ?? homedir(), ".config"), "systemd", "user")
const OWNER = "# WireCat Zoom archive "
const environment = (name: string, value: string) => `Environment=${quote(`${name}=${value}`, false)}\n`
const unitPlan = (value: RecordingScheduleJob, env: NodeJS.ProcessEnv): RecordingScheduleUnits => {
  const job = parseRecordingScheduleJob(value)
  const name = `zm-archive-${job.schedule.id}`
  const serviceName = `${name}.service`
  const timerName = `${name}.timer`
  const owner = `${OWNER}${job.schedule.id}`
  // The installer's link survives a Node or package upgrade; Node and the script are the fallback.
  const args = [
    ...programEntry(job.capture.cliPath, env, job.capture.runtime),
    job.capture.profile,
    "recordings",
    "schedule",
    "run",
    job.schedule.id,
    "--jsonl",
    "--timeout",
    "6h",
    "--no-input",
  ]
  const timeZone = new Intl.DateTimeFormat("en", { timeZone: job.schedule.timeZone }).resolvedOptions().timeZone
  return {
    serviceName,
    timerName,
    service: `${owner}\n[Unit]\nDescription=WireCat Zoom recording archive\n\n[Service]\nType=oneshot\nUMask=0077\nTimeoutStartSec=6h\n${Object.entries(
      { WCZM_CONFIG_DIR: job.capture.configDir, ...unitSearchPath(env), ...unitCredentialStorage(env) },
    )
      .map(([key, value]) => environment(key, value))
      .join("")}ExecStart=${args.map((value) => quote(value, true)).join(" ")}\n`,
    timer: `${owner}\n[Unit]\nDescription=WireCat Zoom recording archive timer\n\n[Timer]\nOnCalendar=*-*-* ${job.schedule.dailyAt}:00 ${timeZone}\nPersistent=true\nUnit=${serviceName}\n\n[Install]\nWantedBy=timers.target\n`,
  }
}
const maximumUnitBytes = 64 * 1024
const existingUnit = async (path: string): Promise<string | null> => {
  let handle: Awaited<ReturnType<typeof openOrdinaryFile>>
  try {
    handle = await openOrdinaryFile(path)
  } catch (error) {
    if (missing(error)) return null
    throw error
  }
  try {
    const bytes = Buffer.alloc(maximumUnitBytes + 1)
    const size = (await handle.read(bytes, 0, bytes.length, 0)).bytesRead
    if (size > maximumUnitBytes) throw new CliError("validation_error", "archive timer unit exceeds its byte limit")
    return bytes.subarray(0, size).toString("utf8")
  } finally {
    await handle.close()
  }
}
const execTokens = (line: string) => [...line.matchAll(/"(?:[^"\\]|\\.)*"/g)].map(([token]) => token)
const unquote = (token: string) =>
  token
    .slice(1, -1)
    .replaceAll("%%", "%")
    .replaceAll("$$", "$")
    .replace(/\\(.)/g, (_, char: string) => (char === "t" ? "\t" : char))
const programLength = (tokens: string[]) => {
  const first = tokens.findIndex((token) => !unquote(token).startsWith("/"))
  return first === -1 ? tokens.length : first
}
/**
 * A service with its program words, PATH and credential storage left out. Those follow the shell that wrote the unit
 * and move when an upgrade repoints it, so a unit that differs only there is still zm's own. Units installed before
 * the WCZM_ rename set ZM_CONFIG_DIR; they are zm's own too.
 */
const serviceShape = (text: string) =>
  text
    .replace(/^Environment="ZM_CONFIG_DIR=/m, 'Environment="WCZM_CONFIG_DIR=')
    .replace(/^Environment="(?:PATH|WIRECAT_CREDENTIAL_STORAGE)=.*\n/gm, "")
    .replace(/^ExecStart=.*$/m, (line) => {
      const tokens = execTokens(line)
      return `ExecStart=${tokens.slice(programLength(tokens)).join(" ")}`
    })
const writeUnit = async (
  directory: string,
  name: string,
  content: string,
  signal?: AbortSignal,
  owned: (current: string) => boolean = () => false,
) => {
  if (Buffer.byteLength(content) > maximumUnitBytes)
    throw new CliError("validation_error", "archive timer unit exceeds its byte limit")
  const path = join(directory, name)
  const current = await existingUnit(path)
  if (current === content) {
    await syncDirectory(directory)
    return
  }
  if (current !== null && !owned(current))
    throw new CliError("validation_error", "archive timer unit is foreign or was edited; it was preserved")
  checkCancelled(signal)
  await writeFileAtomic(path, content, { overwrite: current !== null, beforePublish: () => checkCancelled(signal) })
}
export const createSystemdRecordingArchiveScheduler = (options: {
  unitDirectory: string
  env?: NodeJS.ProcessEnv
  platform?: NodeJS.Platform
  execute?: RecordingScheduleExecutor
  systemctl?: string
}): RecordingScheduleBackend => {
  const directory = options.unitDirectory
  const env = options.env ?? process.env
  const executable = options.systemctl ?? "/usr/bin/systemctl"
  const platform = options.platform ?? process.platform
  const executor = options.execute ?? execute
  if (!isAbsolute(directory) || !isAbsolute(executable) || /[\0\r\n]/.test(directory + executable))
    throw new CliError("validation_error", "systemd archive paths must be absolute")
  const assertSupported = () => {
    if (platform !== "linux")
      throw new CliError(
        "configuration_error",
        "automatic archive scheduling currently supports Linux user systemd only",
      )
  }
  const checked = async (args: string[], expected: number, signal?: AbortSignal) => {
    checkCancelled(signal)
    let result: Awaited<ReturnType<RecordingScheduleExecutor>>
    try {
      result = await executor(executable, ["--user", ...args], { shell: false, signal })
    } catch (error) {
      if (isCliError(error)) throw error
      throw new CliError(
        "outcome_unknown",
        "archive timer command did not acknowledge completion; inspect its saved job and systemctl status",
      )
    }
    if (result.exitCode !== expected)
      throw new CliError(
        "outcome_unknown",
        "archive timer state was not verified; inspect its saved job and systemctl status",
      )
  }
  return {
    backend: "systemd-user",
    plan: (job) => unitPlan(job, env),
    assertSupported,
    async install(value, active) {
      assertSupported()
      const job = parseRecordingScheduleJob(value)
      const units = unitPlan(job, env)
      checkCancelled(active.signal)
      for (const path of [job.capture.runtime, job.capture.cliPath]) {
        const handle = await openOrdinaryFile(path)
        try {
          const stat = await handle.stat()
          if (path === job.capture.runtime && (stat.mode & 0o111) === 0)
            throw new CliError("validation_error", "scheduled runtime must be executable")
        } finally {
          await handle.close()
        }
      }
      await recordingScheduleDirectory(directory, true)
      await writeUnit(
        directory,
        units.serviceName,
        units.service,
        active.signal,
        (current) => serviceShape(current) === serviceShape(units.service),
      )
      await writeUnit(directory, units.timerName, units.timer, active.signal)
      await checked(["daemon-reload"], 0, active.signal)
      await checked(["enable", "--now", units.timerName], 0, active.signal)
      await checked(["is-enabled", "--quiet", units.timerName], 0, active.signal)
      await checked(["is-active", "--quiet", units.timerName], 0, active.signal)
    },
    async disable(value, active) {
      assertSupported()
      const units = unitPlan(value, env)
      checkCancelled(active.signal)
      if (!(await recordingScheduleDirectory(directory, false)))
        throw new CliError("not_found", "archive timer units were not found")
      const service = await existingUnit(join(directory, units.serviceName))
      if (
        service === null ||
        serviceShape(service) !== serviceShape(units.service) ||
        (await existingUnit(join(directory, units.timerName))) !== units.timer
      )
        throw new CliError("validation_error", "archive timer units are foreign or were edited; they were preserved")
      await checked(["disable", "--now", units.timerName], 0, active.signal)
      await checked(["is-enabled", "--quiet", units.timerName], 1, active.signal)
      await checked(["is-active", "--quiet", units.timerName], 3, active.signal)
    },
  }
}

const realPath = (path: string) => {
  try {
    return realpathSync(path)
  } catch {
    return undefined
  }
}
/**
 * Points each archive unit whose program is gone at the install running now, as cli-core's `followServeUnits` does
 * for serve units: a Node or package upgrade deletes the versioned folder a unit named, and the timer then fails
 * before any zm code runs. Only from a global install, and only units on this run's config folder: a checkout's unit
 * names other folders. It rewrites the program words, adds PATH where missing, reloads systemd and starts nothing.
 */
export const followRecordingArchiveUnits = async (options: {
  env: NodeJS.ProcessEnv
  runtime: string
  cliPath: string
  configDir: string
  unitDirectory?: string
  platform?: NodeJS.Platform
  execute?: RecordingScheduleExecutor
  systemctl?: string
}): Promise<string[]> => {
  if ((options.platform ?? process.platform) !== "linux") return []
  const { env } = options
  const directory = options.unitDirectory ?? recordingArchiveUnitDirectory(env)
  let names: string[]
  try {
    names = (await readdir(directory)).filter((name) => name.startsWith("zm-archive-") && name.endsWith(".service"))
  } catch {
    return []
  }
  if (names.length === 0) return []
  const [runtime, script] = [realPath(options.runtime), realPath(options.cliPath)]
  if (!runtime || !script || !isGlobalInstall(script, globalRoots(env, runtime))) return []
  const entry = programEntry(options.cliPath, env, options.runtime)
  const searchPath = unitSearchPath(env).PATH
  const moved: string[] = []
  for (const name of names) {
    const file = join(directory, name)
    const text = await existingUnit(file)
    const config = text && /^Environment=("(?:WC)?ZM_CONFIG_DIR=(?:[^"\\]|\\.)*")$/m.exec(text)?.[1]
    const line = text && /^ExecStart=.*$/m.exec(text)?.[0]
    if (!text?.startsWith(OWNER) || !config || !line) continue
    if (!sameConfigFolder(options.configDir, unquote(config).replace(/^(?:WC)?ZM_CONFIG_DIR=/, ""), { env })) continue
    const tokens = execTokens(line)
    const program = tokens.slice(0, programLength(tokens)).map(unquote)
    if (program.length === 0 || program.every((word) => existsSync(word))) continue
    const execStart = `ExecStart=${[...entry.map((word) => quote(word, true)), ...tokens.slice(program.length)].join(" ")}`
    const withPath =
      /^Environment="PATH=/m.test(text) || !searchPath ? execStart : `${environment("PATH", searchPath)}${execStart}`
    await writeFileAtomic(
      file,
      text.replace(line, () => withPath),
    )
    moved.push(`zm: archive unit ${name} started ${program.join(" ")}, which is gone; it now starts ${entry.join(" ")}`)
  }
  if (moved.length)
    await (options.execute ?? execute)(options.systemctl ?? "/usr/bin/systemctl", ["--user", "daemon-reload"], {
      shell: false,
    })
  return moved
}
