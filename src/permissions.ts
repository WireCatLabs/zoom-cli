import { CliError } from "@wirecat/cli-base"
import {
  CEILING_KEY,
  ceilingRefusal,
  changesSource,
  keyForCommand,
  LEVELS,
  type Level,
  levelFor,
  readOnlyLockOf,
  DEFAULT_PERMISSIONS as SHARED_DEFAULT_PERMISSIONS,
  setupCeilingSource,
  setupPermissionCeiling,
} from "@wirecat/cli-core"
import type { Command } from "commander"
import { PROFILE_FREE } from "./commands.js"
import type { ZoomConfig } from "./config.js"
import { refusalOf, refuseChangeWhenReadOnly, ZM } from "./read-only.js"

/** A change to Zoom asks first (`meetings.create`…, shared). A default only tightens what the owner set (WC-PERM-7). */
export const DEFAULT_PERMISSIONS: Readonly<Record<string, Level>> = SHARED_DEFAULT_PERMISSIONS

export const discoveryLevels = (own: Readonly<Record<string, Level>>, env: NodeJS.ProcessEnv) => {
  const ceiling = setupPermissionCeiling(env, ZM.command)
  return {
    ...DEFAULT_PERMISSIONS,
    ...own,
    ...(ceiling ? { [CEILING_KEY]: ceiling } : {}),
    ...(readOnlyLockOf(ZM, env) ? { [CEILING_KEY]: "readonly" as const } : {}),
  }
}

/** Looking after the tool — its settings, its login, its help — is never gated (WC-PERM-5). */
const HOUSEKEEPING = new Set([...PROFILE_FREE, "session", "account", "mcp"])

export const pathOf = (command: Command): string[] => {
  const words: string[] = []
  for (let at: Command | null = command; at?.parent; at = at.parent) words.unshift(at.name())
  return words
}

/** The command's path, dotted — `meetings.cancel` — or null for housekeeping. */
export const permissionKeyForPath = (path: readonly string[]): string | null =>
  path.length === 0 || (HOUSEKEEPING.has(path[0] as string) && keyForCommand(path) === null) ? null : path.join(".")
export const permissionKeyOf = (command: Command): string | null => permissionKeyForPath(pathOf(command))

/** Every key a permission may name: each command's path and every group above it. */
export const permissionKeys = (program: Command): Set<string> => {
  const keys = new Set<string>(["mcp.authority"])
  const walk = (command: Command) => {
    const key = permissionKeyOf(command)
    if (key) {
      const parts = key.split(".")
      for (let size = 1; size <= parts.length; size++) keys.add(parts.slice(0, size).join("."))
    }
    for (const child of command.commands) walk(child)
  }
  walk(program)
  return keys
}

export const parsePermissions = (value: string, known: ReadonlySet<string>): Record<string, Level> => {
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    throw new CliError("validation_error", 'permissions must be a JSON object: {"meetings.create": "allow"}')
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw new CliError("validation_error", 'permissions must be a JSON object: {"meetings.create": "allow"}')
  for (const [key, level] of Object.entries(parsed)) {
    if (!known.has(key))
      throw new CliError("validation_error", `no command is called ${key}; a key is a command path, dotted`, {
        keys: [...known].sort(),
      })
    if (!LEVELS.includes(level as Level))
      throw new CliError("validation_error", `${key}: a level is one of ${LEVELS.join(", ")}`)
  }
  return parsed as Record<string, Level>
}

export interface PermissionContext {
  /** Undefined when no profile is named: only the built-in defaults apply, and a command that needs one says so. */
  profile: () => string | undefined
  config: () => Pick<ZoomConfig, "permissions">
  /** A y/N question at a terminal; absent without one or with --no-input. */
  confirm?: (question: string) => Promise<boolean>
  /** The write switches' cap, which no profile goes above. */
  ceiling?: Level
  /** Which switch set the cap, so its refusal names the one to turn back on. */
  ceilingSource?: string
}

const refuse = (key: string, level: Level, profile: string, what: string) =>
  new CliError(
    "permission_error",
    `${what}: ${key} is ${level} for profile ${profile} — \`zm ${profile} config set permissions …\` changes it`,
    { key, level },
  )

/**
 * Checks a command against its profile's permissions before anything connects. `deny` stops it; `readonly` stops it
 * only when it changes the source (`changesSource`), as cli-core judges it and `zm_read` routes it: a transcription,
 * an import or a saved search changes only this computer. `WCZM_READ_ONLY` stays stricter (`refusalOf`). A change to
 * Zoom asks later, in `askBeforeWrite`.
 */
export const checkPermission = (command: Command, context: PermissionContext): Promise<void> | undefined => {
  const key = permissionKeyOf(command)
  if (!key) return
  const named = context.profile()
  const profile = named ?? "<profile>"
  const own = named === undefined ? {} : (context.config().permissions[named] ?? {})
  const levels = context.ceiling ? { ...own, [CEILING_KEY]: context.ceiling } : own
  const { level, key: by } = levelFor(levels, key, DEFAULT_PERMISSIONS)
  const at = by ?? key
  if (level === "deny") throw refuse(at, level, profile, "refused")
  if (level !== "readonly" || !changesSource(command)) return
  if (by === CEILING_KEY) throw ceilingRefusal(key, ZM.command, context.ceilingSource)
  throw refuse(at, level, profile, `refused to ${refusalOf(command) ?? "change Zoom or another service"}`)
}

const askOwner = async (command: Command, at: string, profile: string, confirm: PermissionContext["confirm"]) => {
  if (!confirm)
    throw new CliError(
      "confirmation_required",
      `${at} asks first for profile ${profile}: add --yes to apply, or --dry-run to preview`,
      { key: at },
    )
  if (!(await confirm(`zm: ${pathOf(command).join(" ")} changes Zoom for profile ${profile}. Apply?`)))
    throw new CliError("cancelled", "not applied")
}

/**
 * cli-core's meeting writes ask through this after they validate the change, so a change Zoom cannot take asks
 * nothing. `deny` and `readonly` were refused before the command ran (`guardCommand`); `--yes` answers `ask`.
 */
export const askBeforeWrite = async (command: Command, context: PermissionContext): Promise<void> => {
  const key = permissionKeyOf(command)
  if (!key) return
  const named = context.profile()
  const own = named === undefined ? {} : (context.config().permissions[named] ?? {})
  const { level, key: by } = levelFor(own, key, DEFAULT_PERMISSIONS)
  if (level !== "ask" || command.optsWithGlobals<{ yes?: boolean }>().yes) return
  await askOwner(command, by ?? key, named ?? "<profile>", context.confirm)
}

/** `WCZM_READ_ONLY` first, then the profile's permissions; a promise only while a y/N question is open. */
export const guardCommand = (
  command: Command,
  env: NodeJS.ProcessEnv,
  context: Omit<PermissionContext, "confirm">,
  confirm?: PermissionContext["confirm"],
): Promise<void> | undefined => {
  refuseChangeWhenReadOnly(command, env)
  const ceiling = setupPermissionCeiling(env, ZM.command)
  return checkPermission(command, {
    ...context,
    ...(confirm ? { confirm } : {}),
    ...(ceiling ? { ceiling, ceilingSource: setupCeilingSource(env, ZM.command) } : {}),
  })
}
