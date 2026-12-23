<p align="center">
  <img src="https://raw.githubusercontent.com/WireCatLabs/zoom-cli/main/docs/images/social-preview.png" alt="Zoom meetings and transcripts for your AI agent" width="100%">
</p>

# zoom-cli

**Zoom meetings and transcripts for your AI agent.** Know the context before the call. Remember the
commitments after it.

`zm` keeps your Zoom meetings, transcripts and AI summaries in a local database and gives them to
Claude Code, Codex, Gemini CLI or any MCP client. Ask what you discussed with someone last time, or
what you promised in yesterday's call, and get the answer with a reference to the exact passage.

[Docs](https://wirecat.dev/en/docs/zm) ·
[Install](https://github.com/WireCatLabs/zoom-cli/blob/main/docs/installation.md) ·
[Usage](https://github.com/WireCatLabs/zoom-cli/blob/main/docs/usage.md) ·
[Discord](https://discord.gg/DebENqbRrJ)

[![npm](https://img.shields.io/npm/v/@wirecat/zoom-cli)](https://www.npmjs.com/package/@wirecat/zoom-cli)
[![Node](https://img.shields.io/node/v/@wirecat/zoom-cli)](https://nodejs.org/)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache--2.0-blue)](https://github.com/WireCatLabs/zoom-cli/blob/main/LICENSE)

<!-- Demo slot: a 30–45 s recording of the exchange below goes here, as an absolute
     raw.githubusercontent.com URL so it also renders on npmjs.com. -->

**Example:**

> **You:** I have a call with Bob Sample at three. What did we agree last time, and what do I owe him?

```sh
zm personal meetings scheduled --json                        # your scheduled series
zm personal meetings people "Bob Sample" --json              # him among past participants
zm personal search meetings "quote" --since-time 2026-09-01 --json
zm personal meetings passage meeting:1/42/57/118 --format markdown  # the line and its context
```

> **Agent:** You last spoke on 2 October in "Pricing review". You promised Bob a revised quote by
> Friday (`meeting:1/42/57/118`), and he asked whether the annual plan includes onboarding
> (`meeting:1/42/57/131`). I found no later update in the stored meetings I searched, but missing
> history may change that.

## Quick start

In [WireCat Desktop](https://wirecat.dev/en/download), add Zoom from the tool list and approve access on the Zoom page
it opens with one button. Zoom first needs an app of your own, made once in the Zoom App Marketplace. Or in a terminal:

You need **a configured user-managed Zoom app**, and a system keyring is best. Reuse one you already created or one
your team has made available to your user. Otherwise [create your own][docs/zoom-app.md]. Use its Public
Client ID, not its regular Client ID or secret. The [installation guide][docs/installation.md]
walks through app settings, browser approval and callback completion.

```sh
pnpm add -g @wirecat/zoom-cli   # or: npm install -g @wirecat/zoom-cli
zm skill install                            # the agent skill, for Claude Code, Codex and Gemini CLI
zm config set zoom.client_id AbCdEf123456   # your app's Public Client ID
zm personal session start                   # "personal" is the profile, approve in your browser
zm personal meetings sync --lookback-days 7
zm personal meetings list
```

You need Node.js 22.16 or a later 22.x, or Node.js 24 or later.

Check Zoom's transcript generation and retention settings first: the API reads available hosted
meeting text, and permission does not create a transcript. For an attended meeting, obtain a VTT
file from the host or download one if allowed, then run `zm personal meetings import <folder>`. Full guide:
[installation][docs/installation.md].

More: [installation][docs/installation.md] · [your Zoom app][docs/zoom-app.md] ·
[Zoom on wirecat.dev][wirecat/en/docs/zoom]

## What you can do

**Prepare for a call.** *"I meet Bob Sample tomorrow. What did we talk about last time?"*
`meetings scheduled` finds candidate series, and `meetings prepare <series-id>` checks the selected
series’ next occurrence and gathers cited context. `meetings people`, `search meetings` (word
search that also matches English, Spanish and Russian word forms) and `meetings context person:<id>`
bring back past meetings with the same people. Inventory date hints alone do not prove the next call.
Participant discovery accepts `--limit`, `--scan-limit`, `--max-read-bytes` and `--cursor`.
Follow `item.page.next_cursor` even after an empty scan page. It returns observed `identity_id` candidates,
never inferred person links. Stored meeting lists accept metadata queries, for example
`zm personal meetings list 'started_at:[2026-09-01 TO 2026-10-01]' --json`.

**Find the project behind a call.** *"Which of my saved projects might this meeting concern?"*
`meetings projects scan <ref>` compares one bounded page of local meeting evidence with existing
project names, keys and aliases. It returns cited suggestions and ambiguity for review, saving no
project link. The agent can check proposed labels against `wcat`'s existing vocabulary too.

**Follow up after it.** *"What did I promise in today's call?"* The agent reads
`meetings transcript` and `meetings summary`, cites passages with `meetings evidence`, and
`meetings task-proposal --type promise` previews a follow-up task tied to that passage.

**Keep the whole history.** *"Back up every recording since January."*
`recordings download --since-time 2026-01-01 --until-time 2026-10-10 --output-dir ./zoom-archive --jsonl` downloads
video, audio, transcripts and chat with SHA-256 manifests, and `recordings schedule` runs it daily.

More: [the local archive][docs/archive.md] · [search and evidence][docs/search.md] ·
[Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Built for AI agents

- **Command line + skill.** `zm skill install` adds the packaged guide for Claude Code, Codex and
  Gemini CLI. Every command speaks `--json` or `--jsonl`, and `zm commands --json` describes them all.
- **MCP.** `zm personal mcp serve` serves zm's commands to Claude Desktop, Cursor and other MCP clients, as
  far as the profile's permissions allow. `zm mcp serve --profiles all` serves every profile from one server, and `--http` serves browser apps behind your tunnel.
  [Connecting a client][docs/mcp.md].

Your agent. Your meetings. Your rules.

More: [MCP and skills][docs/mcp.md] · [connect your AI agent][wirecat/en/docs/agents]

## Why zm

- **Context across meetings.** Search available hosted meetings and imported transcripts in the shared
  store. Read archived transcripts separately or import them before searching them together.
- **Local-first.** Meetings live in a SQLite database on your machine. Archived transcripts can be read
  and searched offline, without login.
- **Every answer has a source.** References such as `meeting:1/42/57/118` point to one passage of one
  transcript revision, and corrected transcripts keep their history.
- **Made for agents.** JSON output, bounded reads with explicit completeness, a skill and an MCP server.
- **Safe by default.** Your own Zoom app, tokens only in the keyring, permissions per profile, and every
  change to Zoom asks first at the terminal. Over MCP there is no terminal, so `ask` runs without a question.
  Use `deny` or `readonly` to stop a change.

More: [security][docs/security.md] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

## What works today, and what does not yet

`zm` is at version 0.x, so commands may still change. Today it reads hosted meetings, participants,
transcripts and AI summaries available to the account through Zoom's official API, imports downloaded
WebVTT files, archives cloud recordings, transcribes local audio with an installed speech model,
links meetings to events and people, and creates, changes or cancels simple meetings.

- **It does not find commitments on its own.** Your agent finds them in transcripts, and
  `task-proposal` only previews a task and creates nothing.
- **People are linked by hand.** `zm` never guesses a person from a speaker name. Person context
  covers participants already linked to a person, for example with `meetings link`.
- **Local transcription needs `ffmpeg` for anything but a ready WAV**, and a model you download with
  `zm models download`. Speakers stay unknown.
- **Attended meetings need a manual download** from your Zoom portal, then `zm personal meetings import`.
- **A company-managed Zoom account** may need an admin to approve your app.
- **Daily archive jobs install only on Linux.** Other platforms can preview them.
- **Zoom only, for now.** Google Meet and Microsoft Teams are
  [on the roadmap][gh/zoom-cli/blob/main/docs/roadmap.md].

More: [what is planned][gh/zoom-cli/blob/main/docs/roadmap.md] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

More: [compared with other tools](https://github.com/WireCatLabs/zoom-cli/blob/main/docs/compare.md) · [on wirecat.dev](https://wirecat.dev/en/docs/zm/compare)

## Commands by task

| Task | Commands |
|---|---|
| Set up and log in | `config show`, `config set <key> <value>`, `config unset <key>`, `session start [--no-browser] [--client-id <id>] [--answer-stdin]`, `session status [--check]`, `session end`, `account remove --keep-data|--delete-data`, `doctor` |
| Bring meetings in | `meetings sync [--since-time <time>] [--lookback-days <days>]`, `meetings import <folder>`, `watch [api\|files] [folder] --jsonl` |
| Read stored meetings | `meetings list`, `meetings show <meeting>`, `meetings transcript <meeting>`, `meetings summary <meeting>`, `meetings export <meeting> --format markdown\|vtt`, `events list` |
| Search | `search meetings <query>`, `meetings people <query>`, `search all <query>` |
| Evidence and people | `meetings passage <reference>`, `meetings evidence <reference>`, `meetings context <person>`, `meetings link <reference>`, `meetings task-proposal <reference> --type <type>` |
| Several reads at once | `batch <file>` runs bounded `search meetings` and `meetings passage` requests from a JSON file |
| Search by meaning | `search meetings <query> --model <model>`, `meetings embeddings --model <model>` |
| Local transcription | `meetings transcribe <meeting> <file> --model <model>`, or your own service with `transcribe_engine openai` |
| Cloud recordings | `recordings list`, `recordings show <meeting>`, `recordings download <meeting> --output-dir <dir>`, `recordings download --since-time <date> --until-time <date> --output-dir <dir> --jsonl`, `recordings schedule create\|list\|show\|run\|disable` |
| Local archive | `recordings archive show\|check\|locks\|recover <directory>`, `recordings archive transcript\|import <directory>`, `search recordings <directory> <query>` |
| Zoom meetings | `meetings invitation <meeting>`, `meetings create\|update\|cancel` |
| Zoom contacts | `contacts list [name:… email:… type:company\|external]`, `contacts show <member id\|email>` |
| What zm did | `runs list [query]`, `runs show <run-id> [--problems]`, `runs path <run-id>`, and `--record` keeps a successful run too |
| Zoom's own search | `zoom search`: chat, docs and meetings zm does not archive, read live |
| Agents | `mcp serve [--profiles <names\|all>] [--http] [--permission <key=level>]`, `mcp add`, `mcp check`, `mcp config`, `mcp revoke`, `mcp server start\|stop\|status`, `skill show`, `skill install [--for claude\|agents\|all]`, `commands --json`, `complete -- <words...>` |

Zoom meeting changes, links, transcription, schedules, explicit `meetings embeddings` generation and
lock recovery preview by default and run once with `--yes`. `--dry-run` keeps the preview. Word search
updates its index automatically. Search with `--model` generates missing vectors before ranking, and an
explicitly selected remote embedding endpoint receives those transcript passages and the query.

More: [usage][docs/usage.md] · [every command and option][docs/commands.md] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Your Zoom app and login

`zm` reads your meetings through Zoom's official API using a **configured user-managed Zoom app**
with Public Client OAuth. Reuse an existing app available to your user or create one. Enable Public
Client OAuth, copy its Public Client ID, configure the redirect and add the required scopes manually:
the ones to read meetings and the ones to create, change and cancel them. To keep `zm` read only, run
`zm config set writes off` or leave the three meeting change scopes out. The optional starter manifest supplies
neither scopes nor Public Client OAuth. Zoom may show a Client Secret, but `zm` does not use it. Recording archives
need additional scopes.
Follow the [app setup guide][docs/zoom-app.md]. No credentials file is downloaded.

`zm personal session start` opens Zoom's consent page. Zoom redirects to the static page
`https://wirecat.dev/zoom-callback`, which passes the answer to a listener on your machine. If it
cannot, paste the `code=…&state=…` parameters it shows. Login checks the state and PKCE verifier and
stores tokens in the system keyring. Where the keyring fails, it stores them in a private file, without asking
(`--credential-storage file` chooses the file, not recommended). Without a terminal, as in an agent's shell, login prints the URL
on stderr for the agent to pass on and waits for the callback. `--no-input` and CI refuse it. `zm personal session status` reads the cached state without refreshing it,
and `--check` asks Zoom.

More: [your Zoom app][docs/zoom-app.md] · [login and sessions][docs/sessions.md] ·
[Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Profiles and the local store

The first word is the profile: `zm personal meetings list`. A profile is one Zoom login and its own
meetings in the store. `zm work session start` makes a second one. `WCZM_PROFILE` names it for a shell
session, and `WCZM_PROFILE_LOCK` pins a process to one profile. Nothing picks a profile for you: without
one, a command that uses an account stops and lists the profiles on this computer. Names have 1 to 64
letters, digits, dots, underscores or hyphens. Login makes a profile, and so does the first import on a computer with
none. An import or sync naming an unknown profile beside others is refused, so a typo stores nothing.

Meetings live in the shared WireCat database `wirecat.db`, next to data from other WireCat tools.
`MESSAGING_STORE` selects another path. Store opens preserve legacy `messages.db` files and their
sidecars, so manage their retention separately. Metadata, help, configuration and login never open the database.

More: [profiles][docs/sessions.md#select-a-local-profile] ·
[where meetings are stored][docs/archive.md#where-meetings-are-stored] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Sync, import and watch

```sh
zm personal meetings sync --lookback-days 7                       # hosted meetings, revisiting late transcripts
zm personal meetings import ./downloaded-transcripts              # .vtt or zoom-searcher .txt files
zm personal watch api --lookback-days 7 --jsonl                   # keep syncing in the foreground
```

Each sync also reads the two days before its cursor again. For transcripts that appear later than that, use
`--lookback-days` or an older `--since-time`. A failed occurrence leaves the cursor unchanged for the next sync. Imported files follow
Zoom's own names (`GMT20250314-101500_Recording.transcript.vtt`, whose stamp is the start in UTC, or a `.vtt` in a
desktop folder `2025-03-14 10.15.00 Topic`), the exporter's `YYYY-MM-DD_HHMM_topic-slug.vtt` names, or `.txt` with a
zoom-searcher header, in the folder or the folders directly in it. Every time but the GMT stamp is read in
this computer's zone unless `files.timezone` names another, and the import says which. A `.txt`'s speakers become
participants of that meeting only, and speaker names never become identities across meetings.

More: [the local archive][docs/archive.md] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Archive cloud recordings

```sh
zm personal recordings download --since-time 2026-01-01 --until-time 2026-10-10 --output-dir ./zoom-archive --jsonl
zm personal recordings archive check ./zoom-archive --offline --json
zm personal search recordings ./zoom-archive "example plan" --offline --json
```

Sync covers up to ten years in monthly requests and downloads serially, streaming to disk. Each
occurrence gets a manifest with sizes and SHA-256 checksums, never signed URLs or tokens. Existing
files are never overwritten, and repeated runs skip verified files. With a profile, interrupted downloads
resume safely. `recordings archive transcript` and `search recordings` read verified WebVTT offline
without a database. `recordings archive import` appends them to your stored meetings. `recordings schedule
create --yes` installs a daily systemd user timer (Linux only).

What you can download depends on Zoom permissions, retention and your plan. Recordings of meetings
you only attended are not necessarily available through your API.

More: [archive cloud recordings][docs/archive.md#archive-cloud-recordings] ·
[daily backups][docs/archive.md#daily-backups] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Search and evidence

```sh
zm personal search meetings "example plan" --limit 20 --json       # word search with continuation
zm personal meetings evidence meeting:3/15/20/0 --cues 100 --json  # the exact passage
zm personal meetings context person:7 --meetings 10 --json         # meetings linked to a person
```

`search meetings` reads the store without writing to it, matches every word by prefix or by stored English, Spanish
and Russian word forms, and pages with an opaque `--cursor`. References have the form
`meeting:<account>/<meeting>[/<transcript>[/<cue-position>]]`, stay inside the selected account and
keep pointing at the same revision after a correction. Bounded reads report their
coverage and limits, but archive completeness can remain unknown. `search all --only meetings,notes` adds store-wide notes. `search meetings
--model` searches by meaning with a model you name, and nothing is downloaded for you.

More: [search and evidence][docs/search.md] · [topic search][docs/topic-search.md] ·
[Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Local transcription

No Zoom transcript? `zm personal meetings transcribe 1 ./call.m4a --model <model> --yes` recognizes a recording
with a local speech model from `zm models download <model>`. It reads Zoom's MP4 or M4A through an installed
`ffmpeg`, and a 16 or 48 kHz PCM16 WAV as it is. It appends it as a separate transcript. The preview checks the file without loading the model. Timestamps cover windows
of up to 30 seconds and speakers stay unknown.

More: [transcribe local audio][docs/archive.md#transcribe-local-audio] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

## MCP and agent setup

`zm skill install` writes the packaged guide to `~/.claude/skills/zoom-cli/` (Claude Code) and
`~/.agents/skills/zoom-cli/` (Codex, Gemini CLI), and `--for` picks one. MCP clients start the server
with the profile it speaks for:

```json
{ "mcpServers": { "zoom": { "command": "zm", "args": ["personal", "mcp", "serve"] } } }
```

The server offers zm's commands as the three tools every WireCat CLI serves (`zm_tools_search`, `zm_read`,
`zm_write`) and runs each call as the command line would. The profile's [permissions][docs/configuration.md]
decide what it offers: `{"meetings.create": "readonly", "meetings.update": "readonly", "meetings.cancel": "readonly"}` keeps an agent
from changing Zoom meetings. A desktop app
may need the full path from `command -v zm` (Linux/macOS) or `where.exe zm` (Windows), and the same `WCZM_CONFIG_DIR`
or `MESSAGING_STORE` in the entry's `env`.

More: [MCP and skills][docs/mcp.md] · [MCP and skills on wirecat.dev][wirecat/en/docs/mcp] ·
[connect your AI agent][wirecat/en/docs/agents]

## Manage Zoom meetings

```sh
zm personal meetings create --title "Example planning" --start-time 2026-10-20T10:00:00Z --duration-minutes 30 --dry-run --json
zm personal meetings cancel 123456789 --dry-run --json
```

Creation, updates and cancellation preview until you add `--yes`, and are never retried
automatically. An uncertain outcome exits with code 14: check Zoom before repeating. These take Zoom's meeting
number.

More: [managing Zoom meetings][docs/meeting-management.md] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Output, limits and deadlines

`--json` prints one answer envelope. `--jsonl` prints typed item records and a final end record. Piped output defaults to JSON and errors
go to stderr. `--json=id,title` keeps only those fields, `--offline` refuses the network, and output is
capped at 4 MiB unless `--max-output-bytes` says otherwise. Default deadlines are 30 seconds for
reads, five minutes for login and one hour for downloads, sync and verification, and `--timeout 5m`
changes them. Watching and MCP serving run until stopped. Times are UTC in every format, and text
output that shows one ends with `times in UTC`.

More: [usage][docs/usage.md] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Configuration

| Setting | Meaning |
|---|---|
| `zoom.client_id` | your Zoom app's Public Client ID. `WCZM_ZOOM_CLIENT_ID` or `session start --client-id` win over it ([which app][docs/configuration.md#which-zoom-app-zm-uses]) |
| `source` | `api` or `files` for `meetings sync` and `watch` |
| `files.folder`, `files.timezone` | the transcript folder and the zone of its filenames |
| `WCZM_CONFIG_DIR` | another configuration directory (also changes the keyring entry) |
| `WCZM_STATE_DIR`, `WCZM_CACHE_DIR` | another state (recorded runs) or cache directory |
| `WCZM_READ_ONLY` | `1` allows reads and syncs only, other changes exit 5 ([security][docs/security.md]) |
| `WIRECAT_STATE_DIR` | another WireCat folder. The default database is `~/.local/share/WireCat/wirecat.db` |
| `MESSAGING_STORE` | another shared database path |
| `OPENAI_API_KEY` | only for an OpenAI embedding endpoint you select |

More: [configuration][docs/configuration.md] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Security model

- A configured Zoom public-client app with PKCE. No client secret is used.
- Tokens in the system keyring, never in a config file. Where the keyring fails, an owner-only file, said once on stderr.
- Network: Zoom's API, plus an embedding endpoint only when you name one. `--offline` refuses both.
- Manifests and saved jobs never hold signed URLs, tokens or credentials, and diagnostics omit raw
  provider error text.
- The MCP server offers reads and writes for the profile it serves (or each profile `--profiles` names), limited by its permissions. `ask` writes run without a terminal question.
- `WCZM_READ_ONLY=1` refuses changes to Zoom, the login, settings and anything you added (imports, links,
  transcripts, exports, jobs), with exit 5, before any network call. Reads and the syncs that copy Zoom into
  the store or an archive still run. Give it to an agent that should only read.

More: [security][docs/security.md] · [security on wirecat.dev][wirecat/en/docs/security]

## Troubleshooting

- **"Invalid redirect" from Zoom:** the manifest import left the redirect URL or Public Client OAuth
  unset. Fill them in by hand.
- **No transcripts:** check generation, retention and permissions in the [app guide][docs/zoom-app.md].
  Enabling a setting does not restore deleted text, and attended meetings may need `zm personal meetings import`.
- **Missing-scope error:** add the named scope in your app, then `zm personal session start` again.
- **Browser does not start:** open the URL `zm personal session start` prints, or use `--answer-stdin` and paste the callback address.
- **Lock left after a crash:** `zm personal recordings archive locks`, then `recover` with `--yes`.

More: [troubleshooting][docs/troubleshooting.md] · [Zoom on wirecat.dev][wirecat/en/docs/zoom]

## Part of WireCat

`zm` is part of [WireCat](https://wirecat.dev), an open-source, local-first context layer for AI
agents. Meetings land in the same local store as your Telegram, MAX and `wcat` data, and
`zm personal search all "<query>" --only meetings,notes` searches them together with your notes.
Start with Zoom. Add more context when you need it. Your context. Any agent.

More: [wirecat.dev](https://wirecat.dev) · [connect your AI agent][wirecat/en/docs/agents]

Questions and setup help: join the [WireCat Discord](https://discord.gg/DebENqbRrJ). Bugs go to this
repository's issues.

## Technical docs

| Page | What it covers |
|---|---|
| [Overview][docs/index.md] | what `zm` is and the one-minute start |
| [Installation][docs/installation.md] | requirements, first run, where files go, completion |
| [Your Zoom app][docs/zoom-app.md] | creating the app, scopes, company accounts |
| [Login, sessions and profiles][docs/sessions.md] | OAuth login, keyring, local profiles |
| [Usage][docs/usage.md] | every command group, output, deadlines |
| [The local archive][docs/archive.md] | sync, import, watch, recordings, backups, transcription |
| [Search and evidence][docs/search.md] | word search, evidence, people, links, `wcat` |
| [Topic search][docs/topic-search.md] | search by meaning with a model you choose |
| [MCP and skills][docs/mcp.md] | the skill, the MCP server, optional tools |
| [Managing Zoom meetings][docs/meeting-management.md] | invitation, create, update, cancel |
| [Commands][docs/commands.md] | every command, option and exit code (generated) |
| [Configuration][docs/configuration.md] | settings and environment variables |
| [Troubleshooting][docs/troubleshooting.md] | by symptom |
| [Security][docs/security.md] | what reaches the disk and the network |
| [Architecture][docs/dev/architecture.md] · [Testing][docs/dev/testing.md] · [Releasing][docs/dev/releasing.md] | for contributors |

The [Zoom guides on wirecat.dev][wirecat/en/docs/zoom] include setup, search and archive instructions.

## Development

Node 22.16 or newer within 22.x, or Node 24 or newer:

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm docs:check
pnpm build && pnpm smoke:bun
```

Fixtures use invented people and meetings. Tests use an injected keyring, scripted HTTP responses,
temporary config folders and the memory meeting store. `pnpm generate:check` checks the generated
command reference, and `pnpm test:matrix` measures command and option coverage.

More: [development setup][docs/dev/development.md] · [test matrix][docs/dev/test-matrix.md]

## Licence

[Apache License 2.0][license].

[docs/archive.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/archive.md
[docs/archive.md#archive-cloud-recordings]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/archive.md#archive-cloud-recordings
[docs/archive.md#daily-backups]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/archive.md#daily-backups
[docs/archive.md#transcribe-local-audio]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/archive.md#transcribe-local-audio
[docs/archive.md#where-meetings-are-stored]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/archive.md#where-meetings-are-stored
[docs/commands.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/commands.md
[docs/configuration.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/configuration.md
[docs/configuration.md#which-zoom-app-zm-uses]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/configuration.md#which-zoom-app-zm-uses
[docs/dev/architecture.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/dev/ARCHITECTURE.md
[docs/dev/development.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/dev/DEVELOPMENT.md
[docs/dev/releasing.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/dev/RELEASING.md
[docs/dev/test-matrix.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/dev/test-matrix.md
[docs/dev/testing.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/dev/TESTING.md
[docs/index.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/index.md
[docs/installation.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/installation.md
[docs/mcp.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/mcp.md
[docs/meeting-management.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/meeting-management.md
[docs/search.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/search.md
[docs/security.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/security.md
[docs/sessions.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/sessions.md
[docs/sessions.md#select-a-local-profile]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/sessions.md#select-a-local-profile
[docs/topic-search.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/topic-search.md
[docs/troubleshooting.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/troubleshooting.md
[docs/usage.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/usage.md
[docs/zoom-app.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/zoom-app.md
[gh/zoom-cli/blob/main/docs/roadmap.md]: https://github.com/WireCatLabs/zoom-cli/blob/main/docs/roadmap.md
[license]: https://github.com/WireCatLabs/zoom-cli/blob/main/LICENSE
[wirecat/en/docs/agents]: https://wirecat.dev/en/docs/agents
[wirecat/en/docs/mcp]: https://wirecat.dev/en/docs/mcp
[wirecat/en/docs/security]: https://wirecat.dev/en/docs/security
[wirecat/en/docs/zoom]: https://wirecat.dev/en/docs/zm
