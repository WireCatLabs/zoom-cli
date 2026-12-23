import { createHash } from "node:crypto"
import { join, resolve } from "node:path"
import { CliError } from "@wirecat/cli-base"
import {
  type RecordingSyncCheckpointStore,
  RecordingSyncError,
  recordingWindows,
  syncRecordingArchive as syncArchive,
} from "@wirecat/cli-core"
import { checkCancelled } from "./errors.js"
import { ArchiveChanged, validateDownloadOptions } from "./recording-archive.js"
import { fileRecordingSyncCheckpointStore } from "./recording-sync-store.js"
import type { ArchiveReport, DownloadOptions, RecordingMeeting, ZoomRecordings } from "./recordings.js"
import { operationSignal } from "./remote-http.js"

export interface ArchiveSyncOptions extends Omit<DownloadOptions, "fileIds"> {
  from: string
  to: string
  checkpointPath?: string
  checkpointStore?: RecordingSyncCheckpointStore
  recheckFrom?: string
  maxPages?: number
  maxEntries?: number
  now?: () => number
}
export interface ArchiveSyncReceipt {
  window: { from: string; to: string }
  meeting: Pick<RecordingMeeting, "id" | "uuid" | "title">
  archive: ArchiveReport
  availability?: "unknown"
  checkpointRevision?: number | null
}
export async function* syncRecordingArchive(
  recordings: Pick<ZoomRecordings, "download" | "catalog">,
  input: ArchiveSyncOptions,
): AsyncGenerator<ArchiveSyncReceipt, void, void> {
  const options = { ...input }
  let signal: AbortSignal | undefined
  try {
    recordingWindows(options.from, options.to)
    const maxBytes = validateDownloadOptions(options)
    const resume = options.resume === true
    if (!resume && (options.checkpointPath !== undefined || options.checkpointStore !== undefined))
      throw new CliError("validation_error", "archive checkpoints require resume mode")
    if (
      options.checkpointPath !== undefined &&
      (typeof options.checkpointPath !== "string" || !options.checkpointPath.trim())
    )
      throw new CliError("validation_error", "archive checkpoint path is required")
    const account = options.account
    signal = operationSignal(options.signal)
    checkCancelled(signal)
    const catalog = recordings.catalog(account)
    const configKey = createHash("sha256")
      .update(JSON.stringify({ version: 1, destination: resolve(options.destination), maxBytes }))
      .digest("hex")
    const checkpointStore = resume
      ? (options.checkpointStore ??
        fileRecordingSyncCheckpointStore(
          options.checkpointPath ?? join(options.destination, ".zoom-archive-sync.json"),
        ))
      : undefined
    const changed: string[] = []
    const receipts = syncArchive(catalog, {
      scope: { provider: "zoom", account },
      from: options.from,
      to: options.to,
      now: options.now ?? Date.now,
      signal,
      ...(options.recheckFrom === undefined ? {} : { recheckFrom: options.recheckFrom }),
      ...(options.maxPages === undefined ? {} : { maxPages: options.maxPages }),
      ...(options.maxEntries === undefined ? {} : { maxEntries: options.maxEntries }),
      ...(checkpointStore === undefined
        ? {}
        : { checkpoint: { store: checkpointStore, jobId: "recording-archive", configKey } }),
      archive: async (occurrence, activeSignal) => {
        const { uuid, ...archive } = await recordings
          .download(occurrence.externalId, {
            destination: options.destination,
            signal: activeSignal,
            ...(options.maxBytes === undefined ? {} : { maxBytes: options.maxBytes }),
            resume,
            account,
          })
          .catch((error) => {
            if (!(error instanceof ArchiveChanged)) throw error
            changed.push(occurrence.externalId)
            return error.report
          })
        return { ...archive, externalId: uuid }
      },
    })
    for await (const receipt of receipts) {
      const { externalId, ...archive } = receipt.archive
      yield {
        window: receipt.window,
        meeting: { id: receipt.occurrence.id, uuid: receipt.occurrence.externalId, title: receipt.occurrence.title },
        archive: { ...archive, uuid: externalId },
        ...(resume ? { availability: receipt.availability, checkpointRevision: receipt.checkpointRevision } : {}),
      }
    }
    if (changed.length > 0)
      throw new CliError(
        "validation_error",
        `${changed.length} archived ${changed.length === 1 ? "meeting has" : "meetings have"} a recording file that ` +
          `changed at Zoom, or was changed or removed here: ${changed.slice(0, 5).join(", ")}` +
          `${changed.length > 5 ? ", …" : ""}. The other recordings are saved; ` +
          "download these meetings to a new archive destination",
        { occurrences: changed },
      )
  } catch (error) {
    if (error instanceof RecordingSyncError && error.code === "cancelled") checkCancelled(signal)
    throw error
  }
}
