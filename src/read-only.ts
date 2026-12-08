import { metaOf } from "@wirecat/cli-base/commands"
import { changesAuthorityNow, isLogin, isStoreChange, readOnlyLockOf, readOnlyRefusal } from "@wirecat/cli-core"
import type { Command } from "commander"
import { ZM } from "./identity.js"

export { ZM }

export const pathOf = (command: Command): string => {
  const words: string[] = []
  for (let at: Command | null = command; at?.parent; at = at.parent) words.unshift(at.name())
  return words.join(" ")
}

// Building vectors writes beyond the word index, and search by meaning builds missing ones first; with --base-url it
// sends text to that service, which cli-core's lock refuses too.
const usesEmbeddings = (command: Command, path: string): boolean => {
  const options = command.opts()
  if (path === "meetings embeddings") return true
  return path === "search meetings" && options.model !== undefined
}

export const refusalOf = (command: Command): string | undefined => {
  const effects = metaOf(command).effects
  const path = pathOf(command)
  // The server only offers tools; each call is judged by the lock like the command line.
  if (path === "mcp serve") return undefined
  if (isLogin(command)) return "log in or out"
  if (effects?.remote === "write") return "change Zoom"
  if (usesEmbeddings(command, path)) return "build meeting vectors or send text to an embedding service"
  if (changesAuthorityNow(command)) return "change what a later run may do"
  if (!effects || isStoreChange(command)) return "change the local store or local files"
  return undefined
}

/**
 * `WCZM_READ_ONLY` refuses, before anything connects, every command that changes Zoom, the login, settings or what the
 * owner added; syncs and downloads from Zoom still run.
 */
export const refuseChangeWhenReadOnly = (command: Command, env: NodeJS.ProcessEnv): void => {
  const lock = readOnlyLockOf(ZM, env)
  const refusal = lock && refusalOf(command)
  if (lock && refusal) throw readOnlyRefusal(lock, refusal)
}
