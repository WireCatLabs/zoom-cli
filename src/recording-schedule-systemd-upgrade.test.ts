import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { planRecordingArchiveSchedule } from "@wirecat/cli-core"
import { expect, it, vi } from "vitest"
import { parseRecordingScheduleJob } from "./recording-schedule.js"
import { createSystemdRecordingArchiveScheduler, followRecordingArchiveUnits } from "./recording-schedule-systemd.js"

const succeeded = () => {
  let disabled = false
  return vi.fn(async (_: string, args: readonly string[]) => {
    if (args[1] === "disable") disabled = true
    return { exitCode: !disabled ? 0 : args[1] === "is-active" ? 3 : args[1] === "is-enabled" ? 1 : 0 }
  })
}
// mise keeps `installs/node/24` as a link to the newest 24.x and deletes the old folder on `mise upgrade`.
const miseInstall = async () => {
  const root = await mkdtemp(join(tmpdir(), "zm-test-systemd-upgrade-"))
  const nodes = join(root, ".local", "share", "mise", "installs", "node")
  const prefix = join(nodes, "24.24.0")
  const pkg = join(prefix, "lib", "node_modules", "@wirecat", "zoom-cli")
  await mkdir(join(prefix, "bin"), { recursive: true })
  await mkdir(join(pkg, "dist", "bin"), { recursive: true })
  await writeFile(join(prefix, "bin", "node"), "#!/bin/sh\n", { mode: 0o755 })
  await symlink("24.24.0", join(nodes, "24"))
  await writeFile(
    join(pkg, "package.json"),
    JSON.stringify({ name: "@wirecat/zoom-cli", bin: { zm: "dist/bin/zm.js" } }),
  )
  await writeFile(join(pkg, "dist", "bin", "zm.js"), "// invented CLI")
  const configDir = join(root, "config")
  await mkdir(configDir)
  const env = {
    HOME: root,
    // No node on this PATH, so no installer link is found and the unit names Node and the script.
    PATH: join(root, "empty-bin"),
    npm_config_prefix: prefix,
    WIRECAT_CREDENTIAL_STORAGE: "keyring",
  }
  const capture = {
    profile: "AliceExample",
    clientId: "example-public-client",
    configDir,
    runtime: join(prefix, "bin", "node"),
    cliPath: join(pkg, "dist", "bin", "zm.js"),
  }
  const job = parseRecordingScheduleJob({
    version: 1,
    capture,
    state: "pending",
    schedule: planRecordingArchiveSchedule(
      {
        name: "Alice Example archive",
        scope: { provider: "zoom", account: "zm-profile:AliceExample" },
        destination: join(root, "archive"),
        from: "2026-10-01",
        dailyAt: "03:15",
        timeZone: "UTC",
      },
      { now: Date.parse("2026-10-11T00:00:00Z") },
    ),
  })
  const units = join(root, "units")
  return { root, nodes, env, capture, job, units }
}

it("names Node and zm through mise's major link and carries WIRECAT_CREDENTIAL_STORAGE into the unit", async () => {
  const { nodes, env, job, units } = await miseInstall()
  const execute = succeeded()
  const backend = createSystemdRecordingArchiveScheduler({ unitDirectory: units, env, platform: "linux", execute })

  await backend.install(job, {})

  const service = await readFile(join(units, backend.plan(job).serviceName), "utf8")
  const stable = join(nodes, "24")
  expect(service).toContain(
    `ExecStart="${join(stable, "bin", "node")}" "${join(stable, "lib", "node_modules", "@wirecat", "zoom-cli", "dist", "bin", "zm.js")}" "AliceExample" "recordings"`,
  )
  expect(service).not.toContain("24.24.0")
  expect(service).toContain('Environment="WIRECAT_CREDENTIAL_STORAGE=keyring"')
  expect(service).toContain(`Environment="PATH=${env.PATH}"`)
})

it("repoints a unit left on a removed Node version at the next command, and still disables it", async () => {
  const { nodes, env, capture, job, units } = await miseInstall()
  const execute = succeeded()
  const backend = createSystemdRecordingArchiveScheduler({ unitDirectory: units, env, platform: "linux", execute })
  const planned = backend.plan(job)
  const stable = join(nodes, "24")
  // As an older zm wrote it: the versioned folder `mise upgrade` deleted, and no PATH or credential storage.
  const gone = planned.service
    .replace(/^Environment="(?:PATH|WIRECAT_CREDENTIAL_STORAGE)=.*\n/gm, "")
    .replaceAll(stable, join(nodes, "24.11.0"))
  await mkdir(units, { recursive: true, mode: 0o700 })
  await writeFile(join(units, planned.serviceName), gone)
  await writeFile(join(units, planned.timerName), planned.timer)

  const moved = await followRecordingArchiveUnits({ ...capture, env, unitDirectory: units, platform: "linux", execute })

  expect(moved).toEqual([expect.stringContaining(`${planned.serviceName} started ${join(nodes, "24.11.0")}`)])
  const service = await readFile(join(units, planned.serviceName), "utf8")
  expect(service).not.toContain("24.11.0")
  expect(service).toContain(`ExecStart="${join(stable, "bin", "node")}" "${join(stable, "lib")}`)
  expect(service).toContain(`Environment="PATH=${env.PATH}"\nExecStart=`)
  expect(execute).toHaveBeenCalledWith("/usr/bin/systemctl", ["--user", "daemon-reload"], { shell: false })

  execute.mockClear()
  expect(
    await followRecordingArchiveUnits({ ...capture, env, unitDirectory: units, platform: "linux", execute }),
  ).toEqual([])
  expect(execute).not.toHaveBeenCalled()

  await backend.disable(job, {})
  expect(execute.mock.calls.map(([, args]) => args[1])).toEqual(["disable", "is-enabled", "is-active"])
})

it("leaves units alone off Linux, outside a global install, on another config folder, or not zm's own", async () => {
  const { root, nodes, env, capture, job, units } = await miseInstall()
  const execute = succeeded()
  const planned = createSystemdRecordingArchiveScheduler({ unitDirectory: units, env }).plan(job)
  const gone = planned.service.replaceAll(join(nodes, "24"), join(nodes, "24.11.0"))
  const follow = (options: Partial<Parameters<typeof followRecordingArchiveUnits>[0]> = {}) =>
    followRecordingArchiveUnits({ ...capture, env, unitDirectory: units, platform: "linux", execute, ...options })
  expect(await follow()).toEqual([])
  await mkdir(units, { recursive: true })
  await writeFile(join(units, "zm-archive-other.service"), "# someone else's unit\n")
  await writeFile(join(units, planned.serviceName), gone)

  expect(await follow({ platform: "darwin" })).toEqual([])
  const checkout = join(root, "checkout", "dist", "bin", "zm.js")
  await mkdir(join(root, "checkout", "dist", "bin"), { recursive: true })
  await writeFile(checkout, "// invented checkout")
  expect(await follow({ cliPath: checkout })).toEqual([])
  expect(await follow({ configDir: join(root, "other-config") })).toEqual([])
  expect(await readFile(join(units, planned.serviceName), "utf8")).toBe(gone)
  expect(execute).not.toHaveBeenCalled()

  await rm(join(units, planned.serviceName))
  await writeFile(join(units, planned.serviceName), gone.replace("ExecStart=", "ExecStartPre="))
  expect(await follow()).toEqual([])
})

it("install rewrites its own unit whose program moved, and refuses one edited elsewhere", async () => {
  const { nodes, env, job, units } = await miseInstall()
  const execute = succeeded()
  const backend = createSystemdRecordingArchiveScheduler({ unitDirectory: units, env, platform: "linux", execute })
  const planned = backend.plan(job)
  await mkdir(units, { recursive: true, mode: 0o700 })
  await writeFile(
    join(units, planned.serviceName),
    planned.service.replaceAll(join(nodes, "24"), join(nodes, "24.11.0")),
  )

  await backend.install(job, {})
  expect(await readFile(join(units, planned.serviceName), "utf8")).toBe(planned.service)

  await writeFile(join(units, planned.serviceName), planned.service.replace("UMask=0077", "UMask=0022"))
  await expect(backend.install(job, {})).rejects.toThrow("foreign or was edited")
})
