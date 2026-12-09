import type { ErrorReason } from "@wirecat/cli-base/standards"
import type { ManifestIdentity } from "@wirecat/cli-base/wcat/manifest"
import type { AppIdentity } from "@wirecat/cli-core/start"
import { VERSION } from "./version.js"

export const CLIENT_ID_MISSING = "zoom.client-id-missing"

/** WireCat Desktop asks for the Client ID when it reads this reason, so the wording of the message can change. */
const ZOOM_REASONS: readonly ErrorReason[] = [
  {
    reason: CLIENT_ID_MISSING,
    code: "configuration_error",
    message: "no Zoom app is set: zoom.client_id and WCZM_ZOOM_CLIENT_ID are empty",
    details: [],
  },
]

/** Apart from the read-only rules, so the bin can start without loading cli-core's command tree. */
export const ZM: AppIdentity = {
  command: "zm",
  appName: "zoom-cli",
  envPrefix: "WCZM",
  description: "Zoom meeting transcripts and summaries",
  version: VERSION,
  messenger: false,
  errors: { reasons: ZOOM_REASONS },
}

/** Zoom's sign-in, API and MCP hosts, and the hosts its recording and transcript downloads redirect to. */
export const ZOOM_HOSTS: readonly string[] = ["zoom.us", "*.zoom.us", "zoom.com", "*.zoom.com"]

/** What `contracts/wirecat.json` tells WireCat Desktop; src/wcat.ts adds the permission keys. */
export const DESKTOP: ManifestIdentity = {
  ...ZM,
  docs: "https://wirecat.dev/en/docs/zm",
  // api.openai.com only with transcribe_engine openai (the profile's or wcat's shared one), through cli-core's speech.
  hosts: [...ZOOM_HOSTS, "api.openai.com"],
  userHosts: "the transcription service you chose, when transcribe_engine is openai",
  // One port per WireCat tool, so two servers never collide (wirecat-desktop docs/dev/cli-registry.md).
  mcpPort: 8752,
  tagline: "Zoom transcripts and recordings, searchable",
  syncs: "meetings and transcripts",
  meetingsProvider: "zoom",
  signIn: {
    gives:
      "Lets your agent find your Zoom meetings, read their transcripts and summaries, and create, change or cancel meetings.",
    asks: "Your browser opens Zoom to approve access. Zoom first needs an app of your own, made once in the Zoom App Marketplace.",
    methods: [
      { id: "browser", label: "Browser", words: ["{profile}", "session", "start", "--json", "--answer-stdin"] },
    ],
  },
}
