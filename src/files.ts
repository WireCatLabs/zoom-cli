import { createHash } from "node:crypto"
import { readdir, readFile, stat } from "node:fs/promises"
import { basename, join } from "node:path"
import { CliError } from "@wirecat/cli-base"
import {
  type ImportFile,
  type MeetingSource,
  type ParticipantInput,
  parseTranscriptText,
  parseVtt,
  type SourceMeeting,
} from "@wirecat/cli-core"
import { OVERLAP_MS, TRANSCRIPT_MAX_BYTES } from "./api.js"
import { filesZone, type ZoomConfig } from "./config.js"

export interface DownloadedFile {
  name: string
  content: string
  /** The folder the file sits in, when that folder tells the meeting: one level down, or a Zoom desktop folder. */
  folder?: string
}
const localTimestamp = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timezone: string,
): number => {
  const target = Date.UTC(year, month - 1, day, hour, minute)
  const date = new Date(target)
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59
  )
    throw new CliError("validation_error", "transcript filename contains an invalid date or time")
  let formatter: Intl.DateTimeFormat
  try {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
  } catch {
    throw new CliError("validation_error", "expected a valid IANA timezone")
  }
  const wallTime = (instant: number) => {
    const parts = Object.fromEntries(formatter.formatToParts(instant).map((part) => [part.type, part.value]))
    return Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    )
  }
  const possibilities = new Set<number>()
  for (const delta of [-86400000, 0, 86400000]) {
    const probe = target + delta
    const candidate = target - (wallTime(probe) - probe)
    if (wallTime(candidate) === target) possibilities.add(candidate)
  }
  if (possibilities.size !== 1)
    throw new CliError(
      "validation_error",
      "transcript filename time is ambiguous or nonexistent in the selected timezone",
    )
  return [...possibilities][0] ?? target
}
const FILE_NAME = /^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})_(.+)\.(vtt|txt)$/i
/**
 * Zoom's own names. Zoom's help pages name no pattern, so these are as downloads show them: a cloud recording's
 * transcript is `GMT20250314-101500_Recording.transcript.vtt` and its captions `….cc.vtt`, with the recording's start
 * in UTC; older downloads hold a cut topic where `Recording` is now. The desktop app saves a meeting into a folder
 * `2025-03-14 10.15.00 Topic`, its start on this computer's clock.
 */
const ZOOM_CLOUD = /^GMT(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})_(.+?)(\.transcript|\.cc)?\.vtt$/i
const ZOOM_FOLDER = /^(\d{4})-(\d{2})-(\d{2}) (\d{2})\.(\d{2})\.(\d{2}) (.+)$/
const isText = (name: string): boolean => /\.txt$/i.test(name)
const isTranscript = (name: string): boolean => /\.vtt$/i.test(name) || (isText(name) && FILE_NAME.test(name))
/** Which of two copies of one meeting to read: a .txt has a header, a Zoom transcript has speakers, captions none. */
const rank = (name: string): number =>
  isText(name) ? 3 : /\.transcript\.vtt$/i.test(name) ? 2 : /\.cc\.vtt$/i.test(name) ? 0 : 1
const NAMES =
  "YYYY-MM-DD_HHMM_topic.vtt or .txt, Zoom's GMT20250314-101500_Recording.transcript.vtt, " +
  "or a .vtt in a Zoom folder named 2025-03-14 10.15.00 Topic"
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** `Mar 4, 2026 10:30 AM`, as the Zoom web portal shows a recording: the wall clock of the zone the files were made in. */
const headerTime = (date: string | null, timezone: string): number | null => {
  const match = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4}) (\d{1,2}):(\d{2}) ([AP]M)$/.exec(date ?? "")
  const month = MONTHS.indexOf(match?.[1] ?? "") + 1
  if (!match || month === 0) return null
  const [, , day, year, hour, minute, half] = match
  return localTimestamp(
    Number(year),
    month,
    Number(day),
    (Number(hour) % 12) + (half === "PM" ? 12 : 0),
    Number(minute),
    timezone,
  )
}

const zoomMeeting = (name: string, timezone: string, folder?: string): SourceMeeting => {
  const cloud = ZOOM_CLOUD.exec(name)
  const desktop = folder === undefined ? null : ZOOM_FOLDER.exec(folder)
  if (!cloud && !(desktop && /\.vtt$/i.test(name)))
    throw new CliError("validation_error", `expected a transcript named ${NAMES}`)
  const label = cloud?.[7]
  const named = label && !/^recording$/i.test(label) ? label.replace(/-/g, " ") : (desktop?.[7] ?? folder)
  const title = named?.normalize("NFC").trim() || "Zoom recording"
  let startedAt: number
  let key: string
  if (cloud) {
    const [, year, month, day, hour, minute, second] = cloud.map(Number)
    startedAt = Date.UTC(year ?? 0, (month ?? 0) - 1, day, hour, minute, second)
    const date = new Date(startedAt)
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== (month ?? 0) - 1 ||
      date.getUTCDate() !== day ||
      date.getUTCHours() !== hour ||
      date.getUTCMinutes() !== minute ||
      date.getUTCSeconds() !== second
    )
      throw new CliError("validation_error", "transcript filename contains an invalid date or time")
    // The stamp alone: a recording's transcript and captions, wherever they sit, are one meeting.
    key = `zoom:${name.slice(0, 18).toUpperCase()}`
  } else {
    const [, year, month, day, hour, minute, second] = (desktop ?? []).map(Number)
    if ((second ?? 60) > 59) throw new CliError("validation_error", "folder name contains an invalid time")
    startedAt = localTimestamp(year ?? 0, month ?? 0, day ?? 0, hour ?? 0, minute ?? 0, timezone) + (second ?? 0) * 1000
    key = `zoom-folder:${folder?.normalize("NFC")}`
  }
  const id = `file:${createHash("sha256").update(key).digest("hex")}`
  const seriesId = `file:${title}`
  return {
    series: { id: seriesId, provider: "zoom", title },
    occurrence: { id, seriesId, title, startedAt: new Date(startedAt).toISOString(), endedAt: null },
    timezone: cloud ? "UTC" : timezone,
  }
}

export const fileMeeting = (name: string, timezone = "UTC", folder?: string): SourceMeeting => {
  const match = FILE_NAME.exec(basename(name))
  if (!match) return zoomMeeting(basename(name), timezone, folder)
  const [, year, month, day, hour, minute, topic = ""] = match
  const startedAt = localTimestamp(Number(year), Number(month), Number(day), Number(hour), Number(minute), timezone)
  const slug = topic.normalize("NFC")
  const id = `file:${createHash("sha256").update(`${year}-${month}-${day}_${hour}${minute}_${slug}`).digest("hex")}`
  const seriesId = `file:${slug}`
  const title = slug.replace(/-/g, " ")
  return {
    series: { id: seriesId, provider: "zoom", title },
    occurrence: { id, seriesId, title, startedAt: new Date(startedAt).toISOString(), endedAt: null },
    timezone,
  }
}
/**
 * A `.txt` header names the meeting, when its recording was made, its Zoom meeting id and who spoke. zoom-searcher
 * took that time, and the one in the file name, from the portal's "created" column: the end of the recording, not
 * the start — on seven meetings the API also holds, it was the API's start plus the transcript's length, to the
 * minute. So the start is that time less the last line's offset. The id is the series key the API uses, so the
 * file's copy and the API's copy of one occurrence become one record. A speaker is a participant of this meeting
 * only, keyed by name: a name alone never stands for the same person in another meeting.
 */
const textHeader = (
  file: DownloadedFile,
  accountId: number,
  occurrenceId: string,
  timezone: string,
  nameTime: number,
) => {
  if (!isText(file.name)) return undefined
  const { header, lines } = parseTranscriptText(file.content)
  const participants = header.speakers.map(
    (name, position): ParticipantInput => ({
      identity: {
        provider: "zoom",
        externalId: `name:${name}@${accountId}/${occurrenceId}:${position}`,
        name,
        metadata: null,
        associatePerson: false,
      },
      displayName: name,
      email: null,
      role: null,
      joinedAt: null,
      leftAt: null,
      durationMs: null,
      sessions: null,
      externalId: null,
      metadata: null,
    }),
  )
  const meetingId = header.meetingId?.replace(/\s/g, "")
  const endedAt = headerTime(header.date, timezone) ?? nameTime
  const durationMs = lines.at(-1)?.startMs ?? 0
  return {
    title: header.title,
    startedAt: endedAt - durationMs,
    endedAt,
    durationMs,
    seriesId: meetingId && /^\d+$/.test(meetingId) ? meetingId : null,
    participants,
  }
}

export const importFile = (file: DownloadedFile, accountId: number, timezone = "UTC"): ImportFile => {
  const source = fileMeeting(file.name, timezone, file.folder)
  const header = textHeader(file, accountId, source.occurrence.id, timezone, Date.parse(source.occurrence.startedAt))
  const title = header?.title ?? source.occurrence.title
  return {
    content: file.content,
    source: "file",
    ...(header ? { format: "text" as const, participants: header.participants } : {}),
    meeting: {
      accountId,
      externalId: source.occurrence.id,
      title,
      description: null,
      location: null,
      joinUrl: null,
      startedAt: header?.startedAt ?? Date.parse(source.occurrence.startedAt),
      endedAt: header?.endedAt ?? null,
      durationMs: header?.durationMs ?? null,
      timezone: source.timezone ?? timezone,
      hostIdentityId: null,
      participantsCount: null,
      metadata: null,
      deletedAt: null,
      series: {
        externalId: header?.seriesId ?? source.occurrence.seriesId,
        title: header?.title ?? source.series?.title ?? null,
        description: null,
        kind: null,
        recurrence: null,
        hostIdentityId: null,
        joinUrl: null,
        metadata: null,
        deletedAt: null,
      },
    },
  }
}
const indexDownloadedFiles = (
  files: DownloadedFile[],
  timezone: string,
): Map<string, { meeting: SourceMeeting; file: DownloadedFile }> => {
  const result = new Map<string, { meeting: SourceMeeting; file: DownloadedFile }>()
  const path = (file: DownloadedFile) => `${file.folder ?? ""}/${file.name}`
  for (const file of [...files].sort((a, b) => path(a).localeCompare(path(b)))) {
    const meeting = fileMeeting(file.name, timezone, file.folder)
    const existing = result.get(meeting.occurrence.id)
    if (existing && rank(existing.file.name) !== rank(file.name)) {
      if (rank(file.name) > rank(existing.file.name)) result.set(meeting.occurrence.id, { meeting, file })
      continue
    }
    if (existing && existing.file.content !== file.content)
      throw new CliError("validation_error", "conflicting transcript files have the same occurrence key")
    if (!existing) result.set(meeting.occurrence.id, { meeting, file })
  }
  return result
}
export const validateDownloadedFiles = (files: DownloadedFile[], timezone = "UTC"): DownloadedFile[] =>
  [...indexDownloadedFiles(files, timezone).values()].map(({ file }) => file)
/** Every file is held in memory until the import ends. */
export const FOLDER_MAX_FILES = 10_000

const listFolder = (folder: string) =>
  readdir(folder, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") throw new CliError("not_found", `folder not found: ${folder}`)
    if (error.code === "ENOTDIR") throw new CliError("validation_error", `not a folder: ${folder}`)
    if (error.code === "EACCES" || error.code === "EPERM")
      throw new CliError("permission_error", `cannot read folder: ${folder}`)
    throw error
  })

/**
 * The folder and the folders directly in it: Zoom's desktop app keeps one folder per meeting, and a cloud download
 * often lands in a folder named for its meeting. In the folder itself any .vtt is a transcript and a misnamed one is
 * an error; one level down only a name zm can date counts, so a zm archive or other files beside it are left alone.
 */
export const readDownloadedFiles = async (folder: string): Promise<DownloadedFile[]> => {
  const top = await listFolder(folder)
  const own = basename(folder)
  const entries: { path: string; name: string; folder?: string }[] = []
  const take = (dir: string, list: typeof top, named: string | undefined, strict: boolean) => {
    for (const entry of list.filter((one) => one.isFile() && isTranscript(one.name))) {
      const dated =
        FILE_NAME.test(entry.name) ||
        ZOOM_CLOUD.test(entry.name) ||
        (named !== undefined && ZOOM_FOLDER.test(named) && /\.vtt$/i.test(entry.name))
      if (!strict && !dated) continue
      entries.push({ path: join(dir, entry.name), name: entry.name, ...(named === undefined ? {} : { folder: named }) })
    }
  }
  take(folder, top, ZOOM_FOLDER.test(own) ? own : undefined, true)
  for (const sub of top.filter((one) => one.isDirectory() && !one.name.startsWith("."))) {
    const dir = join(folder, sub.name)
    take(dir, await listFolder(dir), sub.name, false)
  }
  entries.sort((a, b) => a.path.localeCompare(b.path))
  if (entries.length > FOLDER_MAX_FILES)
    throw new CliError(
      "validation_error",
      `the folder holds ${entries.length} transcript files and zm reads at most ${FOLDER_MAX_FILES} — move some into another folder`,
    )
  const files: DownloadedFile[] = []
  for (const { path, ...entry } of entries) {
    if ((await stat(path)).size > TRANSCRIPT_MAX_BYTES)
      throw new CliError(
        "validation_error",
        `${path} is larger than ${TRANSCRIPT_MAX_BYTES / 1024 ** 2} MiB, the most zm reads from one transcript`,
      )
    files.push({ ...entry, content: await readFile(path, "utf8") })
  }
  return validateDownloadedFiles(files)
}
export class FilesSource implements MeetingSource {
  readonly provider = "zoom"
  readonly transcriptFormat = "vtt"
  readonly name = "file"
  readonly overlapMs = OVERLAP_MS
  constructor(
    private readonly filesData: DownloadedFile[],
    private readonly timezone = "UTC",
  ) {}
  private indexed: Map<string, { meeting: SourceMeeting; file: DownloadedFile }> | undefined
  private index(): Map<string, { meeting: SourceMeeting; file: DownloadedFile }> {
    if (this.indexed) return this.indexed
    this.indexed = indexDownloadedFiles(this.filesData, this.timezone)
    return this.indexed
  }
  async meetings(since: string): Promise<SourceMeeting[]> {
    const lower = Date.parse(since)
    if (!Number.isFinite(lower)) throw new CliError("validation_error", "expected an ISO since timestamp")
    return [...this.index().values()]
      .map(({ meeting }) => meeting)
      .filter((m) => Date.parse(m.occurrence.startedAt) >= lower)
  }
  async transcript(id: string) {
    const file = this.index().get(id)?.file
    if (!file) return null
    return isText(file.name) ? parseTranscriptText(file.content).lines : parseVtt(file.content)
  }
  async participants() {
    return null
  }
  async chat() {
    return null
  }
  async summary() {
    return null
  }
  async files() {
    return null
  }
}

/** What `meetings import --help` adds: the names zm reads and the zone it reads their time in. */
export const fileNamesHelp = (config: () => Pick<ZoomConfig, "filesTimezone">): string => {
  let zone: string
  try {
    zone = config().filesTimezone
      ? `files.timezone, now ${filesZone(config())}`
      : `this computer's zone, now ${filesZone(config())}`
  } catch {
    zone = "files.timezone, else this computer's zone"
  }
  return `Files: YYYY-MM-DD_HHMM_topic.vtt, and YYYY-MM-DD_HHMM_topic.txt with a header (Встреча:, Дата:, Zoom ID:, Говорят:).
Zoom's own names too: a cloud download's GMT20250314-101500_Recording.transcript.vtt (its start in UTC; .cc.vtt
captions are read only without a transcript), and a .vtt in a desktop folder named 2025-03-14 10.15.00 Topic. The
folder and the folders directly in it are read; a folder's name gives the topic a Zoom file name lacks.
The time in a file name, a Zoom folder name and Дата: is read in ${zone}; set another with
zm config set files.timezone <IANA zone>. Times are stored in UTC, and the import names the zone it used.`
}
