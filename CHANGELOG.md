# Changelog

## 0.93.0 — 23.12.2026

### Changed — may break callers

- **`meetings import` exits 13, not 0, when a file could not be saved.** The answer is still printed on stdout, with
  `failed`, `meta.complete: false` and the reason in `warnings`, and the other files are saved. Watch for: a script that
  runs on after an import with a failed file now stops there. `meetings sync` still exits 0 and says it in `meta`.

### Fixed

- **One changed recording no longer stops a date-range archive.** When a recording file changed at Zoom, or the archived
  file was changed or removed here, `recordings download --since-time … --until-time …` and `recordings schedule run`
  stopped at that meeting on every run, and newer recordings were never saved. They now save everything else and end
  with an error that names the meetings; download those to a new archive destination.
- **The chat of a meeting recorded in parts is stored whole.** Zoom makes a chat file for each part of the recording, and
  only the first was read.
- **A chat Zoom is still preparing is read by a later sync.** It counted as "no chat" and was never asked for again.
- **A meeting that runs while `zm meetings sync` or `zm watch api` works is no longer missed.** Zoom lists a meeting only
  after it has ended, under the time it started. A sync during the call moved its start point past that time, so every
  later plain sync skipped the meeting and still said it was complete; a default `zm watch api` missed almost every
  meeting. Each sync now also reads the two days before its start point again; `--lookback-days` makes that longer.
  To get meetings missed before, run `zm <profile> meetings sync --lookback-days 31` once, or
  `--since-time <date>` for older ones.
- **`meetings sync` with `source: files` reads a transcript file added after the last sync.** A meeting from before that
  sync was skipped and the answer said it was complete. The two days before the start point are read again here too.
- **A `meetings sync` that stopped at its deadline says so.** It failed with `invalid_response` after it had saved
  meetings. The answer now has `stopped`, `remaining` and `meta.complete: false`, and names the next step.
- **`meetings sync`, `meetings import` and `watch` are not complete when a meeting could not be saved whole.** The
  meeting was named in `warnings` only, beside `meta.complete: true`. It is now counted in `failed`, with
  `meta.complete: false` and an entry in `meta.issues`.
- **`meetings status` no longer says complete after a sync that stopped at its deadline.** It now says `partial` until
  a sync reaches every meeting.
- **`meetings sync --since-time` older than six months says what is missing.** Zoom lists scheduled meetings of the last
  six months only, and the answer said it was complete. It now has `meta.complete: false` and names the gap under
  `missing`. The docs say that instant meetings are not in Zoom's list either.
- **A Zoom change answered with a server error is an unknown outcome.** `meetings create`, `update` and `cancel` that
  Zoom answered with HTTP 500 or higher ended as `provider_unavailable`, which reads as "nothing happened, try again",
  though Zoom may have made the change. They now end with `outcome_unknown` (exit 14): check Zoom before you repeat.
- **`zm <profile> session start` refuses another Zoom user than the profile's own.** Nothing stopped a second user from
  signing in under the same profile, and their meetings then went in among the first one's. zm now remembers who signed
  in and answers `profile.wrong-account`; the saved sign-in stays as it was. A profile signed in before this version is
  remembered at its next `session start`. Without the optional `user:read:user` scope Zoom does not say who signed in,
  and nothing is refused.
- **A repeated `recordings download` of the same dates finds what appeared since** (cli-core 3.23.0). A range whose last
  day was still going on counted as read whole.
- **`meetings sync --since-time` later than the last sync skips nothing for the next plain sync**, and a meeting that
  failed in the first sync is tried again (cli-core 3.23.0).
- **A connection that breaks in the middle of an answer is `network_error` or `timeout`** (cli-base 3.9.0), not "the
  command failed; this is a bug".

## 0.92.1 — 15.12.2026

### Fixed

- **The recording archive timer survives a Node or package-manager upgrade** (cli-core 3.22.2). Its unit named the
  versioned Node and package folders (`mise/installs/node/24.24.0/…`), which the next upgrade removes, so the timer
  failed with `MODULE_NOT_FOUND` before any zm code ran. It now starts the installer's own `zm` link on PATH where
  that link finds the Node running now, else Node and `zm` through mise's major-version link (`installs/node/24`).
  Any zm command from a global install points an archive unit whose program is gone at that install, adds PATH and
  reloads systemd; it starts nothing. Under mise, global npm packages live inside each Node version, so after a Node
  upgrade reinstall zm; the timer then follows without a further command.
- **The archive timer keeps `WIRECAT_CREDENTIAL_STORAGE`.** Set at `zm recordings schedule create`, it is written
  into the unit, so a keyring-only computer's timer does not fall back to the file.

## 0.92.0 — 13.12.2026

### Changed — may break callers

- **A locked or unreachable keyring is its own error, never "not signed in"** (cli-core 3.22.1, cli-base 3.8.0). The
  command fails with `provider_unavailable` and reason `credentials.unreachable` (exit 12) and asks to unlock the
  keyring. It was `configuration_error` with `keyring.unreachable` (exit 3). Watch for: a script that matched the old
  reason or exit 3 must match the new ones.

## 0.91.0 — 13.12.2026

### Added

- **`--credential-storage` works on every command** (cli-core 3.21.6, cli-base 3.7.1), before or after the
  profile. `file` keeps sign-ins in the private file only, for a computer with no keyring such as a headless board
  reached over SSH. `keyring` keeps them in the keyring only: a locked keyring stops the command with an error that
  asks to unlock it, and nothing is written to the file. Left out, the keyring is tried first with the file behind
  it, as before. `WIRECAT_CREDENTIAL_STORAGE=file` or `=keyring` says the same for every WireCat CLI on the
  computer, and the option wins over the variable.
- **`search all` shows 20 hits in rank order** (cli-core 3.21.4), finds a sentence with no question word, and finds
  a word written in the other alphabet.

### Changed — may break callers

- **`search all` names only the coverage that can change its answer** (cli-core 3.21.0). A `missing` entry beside
  hits is given only for an account the hits come from or one `--source` names, and a chat synced only in part gets
  the gap `part`, not `before`. A script that read every `missing` entry sees fewer; `meta.accounts` still names every
  account searched.

### Fixed

- **A browser sign-in with keyring-only storage and a locked keyring stops before the browser opens** (cli-core
  3.21.6), with the error that asks to unlock the keyring, instead of failing to save after the sign-in.
- **Search by meaning reads about a quarter of the bytes** (cli-core 3.21.1, store version 95). The store's
  migration is one way: on the first writable open the new index fills a few seconds per run while search keeps
  working. Other WireCat CLIs that open the same store need a version that knows store version 95 (`<cli> upgrade`).

## 0.90.0 — 09.12.2026

### Changed — may break callers

- **`mcp add` installs a profile that may write without `--allow-writes`** (cli-core 3.20). It says on stderr how many
  tools may write and how to turn writes off. `--allow-writes` is still accepted and does nothing.
- **The Zoom app's main scopes now include the three that change meetings.** zm reads and writes by default, so
  `zm app`, its `--json` answer and the [app guide](docs/zoom-app.md#permissions-to-change-meetings) list
  `meeting:write:meeting`, `meeting:update:meeting` and `meeting:delete:meeting` with the scopes to sync meetings
  (`required: true`), not among the optional ones. Before, an app made from the guide could not create, change or
  cancel a meeting even when zm allowed it. To keep zm read only, run `zm config set writes off`, or leave the three
  scopes out of the app. An app made before keeps working for reads, and a change it lacks a scope for still fails
  with the missing scope's name.

### Fixed

- **Fewer "database is locked" waits in a store shared with other WireCat tools** (cli-core 3.20.3 and 3.20.4). Store
  writes hold the write lock for less time, and on a slow disk the write-ahead log is synced outside the lock.
- **`serve` no longer keeps one CPU core busy** (cli-core 3.19.2).
- Built on @wirecat/cli-core 3.20.4 and @wirecat/cli-base 3.5.0 (were 3.19.0 and 3.4.0).

## 0.89.0 — 08.12.2026

### Changed — may break callers

- **Rename `ZM_*` to `WCZM_*`.** From this release zm reads only the `WCZM_` names (`WCZM_PROFILE`,
  `WCZM_PROFILE_LOCK`, `WCZM_CONFIG_DIR`, `WCZM_STATE_DIR`, `WCZM_CACHE_DIR`, `WCZM_READ_ONLY`, `WCZM_ZOOM_CLIENT_ID`,
  `WCZM_NO_UPDATE_CHECK`); the old `ZM_*` names do nothing. Rename them in your shell profile, scripts, cron jobs and
  systemd units, and in the `env` of an MCP entry that starts `zm mcp serve`. Schedules saved before keep running, and
  `recordings schedule disable` still removes an archive timer installed by an older zm. Restart a running
  `mcp serve` or `mcp server`.

## 0.88.0 — 08.12.2026

### Changed — may break callers

- **`readonly` stops only a change at Zoom (built on @wirecat/cli-core 3.18.0).** `recordings download`,
  `recordings schedule run`, `meetings transcribe` (by your own transcription service too), `meetings import`,
  `meetings link`, `meetings repair` and `searches create` run under `readonly` and through `zm_read` over MCP;
  `zm_write` refuses them and names `zm_read`. `store migrate` stays a write, since it replaces the local store.
  `ZM_READ_ONLY` still refuses every local change ([configuration](docs/configuration.md#permissions)).

## 0.87.1 — 08.12.2026

### Fixed

- **Built on @wirecat/cli-core 3.17.5 (was 3.17.1).** Search by meaning uses `embeddinggemma-gpu` by default: the
  same EmbeddingGemma model through llama.cpp, 3-5x faster where a GPU answers, and a store moves to it a part per
  sync. Every WireCat tool that shares the store must be on this core, or it embeds the old vectors again. A
  recording rule with `deliver: crm` writes on the call's own CRM record, or skips a call whose record is unclear, and
  the note starts with the call's date and time. A rule that writes to Notion, Attio or HubSpot uses the profile in
  the rule.

## 0.87.0 — 08.12.2026

### Added

- **Write switches.** `zm config set writes off` stops zm's changes, `zm config set writes.all off` stops every
  WireCat tool's. Both cap every profile, for the owner, scripts and agents alike, and need no profile. Turning one on
  works only at a terminal or from WireCat Desktop. `config show` lists both under `store_settings`.

### Changed — may break callers

- **A change the write switches stop names the line that turns them back on.** It was "the WireCat setup answer keeps
  every tool read-only — `tg setup`, `max setup` or `wa setup` at a terminal changes it". Now it says which switch is
  off and ends with `to turn them on: zm config set writes on` (or `writes.all`), with the reason
  `permission.ceiling`, and says an agent shows that line and does not run it. A caller that matched the old text
  sees new words.

### Fixed

- **The agent skill's batch notes no longer promise an index pass.** Since 0.86.0 `batch` reads the meetings index
  as it is; a pending index makes that answer incomplete, and `zm <profile> store migrate` builds it.
- **No console window flashes on Windows.** zm's own starts of ffmpeg and systemctl now ask Windows to hide their
  window, and @wirecat/cli-core 3.16.5 does the same for every program it starts and starts Task Scheduler tasks
  through a hidden launcher. Before, under WireCat Desktop each start flashed a black window.
- **Built on @wirecat/cli-core 3.17.1 (was 3.12.8) and @wirecat/cli-base 3.3.1 (was 3.2.9).** `zm mcp add hermes`
  adds the profile's MCP server to Hermes Agent, as `mcp add codex` and `mcp add claude-code` do.

## 0.86.10 — 05.12.2026

### Fixed

- **`meetings embeddings --yes` keeps its work when it runs out of time.** It embedded the whole `--limit` in one
  batch and saved it at the end. A local model holds the process while it embeds, so the 30 s deadline fired minutes
  late, the batch was dropped and every rerun started from nothing. It now saves every 32 passages, stops on its own
  between batches before the deadline with `stopped: "deadline"` and `has_more`, and the next run continues. The
  command now has 5 minutes in a terminal instead of 30 s.

## 0.86.9 — 05.12.2026

### Fixed

- **Built on @wirecat/cli-base 3.2.9 (was 3.2.5)**, which takes `cross-spawn` 7.1.1: 7.1.0 has a high advisory
  ([GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f)).
- **`zm <profile> meetings import` reads Zoom's own file names.** A transcript downloaded from Zoom's cloud recordings,
  `GMT20250314-101500_Recording.transcript.vtt`, was refused. Now its stamp is the start, in UTC and to the second,
  and the folder it sits in gives its title (`Zoom recording` at the top of the import folder). Its `.cc.vtt`
  captions are the same meeting and are read only when there is no transcript. A `.vtt` in a folder Zoom's desktop
  app names `2025-03-14 10.15.00 Topic` takes that folder's start, in `files.timezone`, and topic. The import also
  reads the folders directly inside the one you give; there only a name it can date counts. Zoom's chat files are
  left alone.

## 0.86.8 — 04.12.2026

### Fixed

- **`zm <profile> meetings import` reads an English text transcript.** A `.txt` transcript's header was read only
  with Russian labels (`Встреча:`, `Дата:`, `Говорят:`), and an English file was refused. `Meeting:`, `Date:`,
  `Meeting ID:` and `Speakers:` now work as well, and a label it does not know is read by its value: the meeting id,
  the date, the speakers and the title. Built on @wirecat/cli-core 3.12.8 (was 3.12.0).

## 0.86.7 — 03.12.2026

### Added

- **`transcribe_url` names your own transcription service for a profile.** `zm <profile> config set transcribe_url
  https://speech.example.com/v1` sends that profile's audio there with `transcribe_engine openai`, without touching
  WireCat's shared AI model; https, or plain http only on this computer. Unset, the address is the one
  `wcat models speech set` chose, else the shared AI model's as before, else OpenAI's. See [Your own transcription service](docs/archive.md#your-own-transcription-service).
- **WireCat's shared speech setting applies to Zoom.** `wcat models speech set openai …` chooses the transcription
  service for every WireCat tool; each of `transcribe_engine`, `transcribe_model` and `transcribe_url` a profile leaves
  unset comes from it. A failure says whether the value came from the shared setting or the profile, and its fix works
  at that level.

### Fixed

- **A missing or refused transcription key names a command that changes nothing else**:
  `wcat models ai keys set <address>`, in place of `wcat models ai set openai …`, which also switched the shared AI
  model.
- **An agent in a terminal cannot change where recordings go.** For the transcription settings, `config set` and
  `config unset` refused only an agent over `zm mcp`; Claude Code, Codex and the other terminal agents are now refused
  too.

## 0.86.6 — 03.12.2026

### Fixed

- **Uses `@wirecat/cli-core` 3.12.0 and `@wirecat/cli-base` 3.2.5.** The store moves to version 89, which adds
  notifications, so `zm` keeps reading a store that another WireCat tool on 3.12.0 has already moved. A sync run by
  WireCat Desktop prints its progress, which Desktop shows.
- **A refused transcription key names a command that changes nothing else**: `wcat models ai keys set <address>`
  stores the key for that address and leaves WireCat's shared AI model as it is. It used to name
  `wcat models ai set openai …`, which also switched the shared AI model.

## 0.86.5 — 03.12.2026

### Added

- **`meetings transcribe` can use your own transcription service.** `zm <profile> config set transcribe_engine openai`
  sends a recording's audio, one 30-second window per request, to OpenAI or to the OpenAI-compatible address of
  WireCat's shared AI model, with `transcribe_model` for its speech model; `--model` is then not needed. `local`, the
  default, keeps everything on this computer. The key is the one `wcat models ai set` keeps in the system keyring. It
  is the same setting Asterisk and Beeline have; see
  [Your own transcription service](docs/archive.md#your-own-transcription-service).
- **A failed transcription by your own service says what to do**: the meeting, the service, the cause (key refused,
  no credit left, unknown model, piece too large, service out of reach) and the exact command that fixes it.
  `transcribe_engine` and `transcribe_model` are the owner's: an agent over `zm mcp` that changes them is refused, and `--offline`
  refuses the service.

## 0.86.4 — 02.12.2026

### Fixed

- **The skill sends "what was said in a meeting" to `wcat` first.** An agent picks one skill by its description, and
  the old one claimed every question that Zoom calls could answer for `zm`. The description now keeps `zm` for
  syncing meetings, preparing a briefing and changing meetings in Zoom, and sends finding what was said or decided to
  `wcat search all`. The usual flow starts there too; `zm`'s own search stays the fallback without wcat.

## 0.86.3 — 02.12.2026

### Fixed

- **Times show in your own time zone, with the offset.** Text output printed stored times in UTC with no mark; it now
  prints the computer's zone, such as `2026-10-10 17:30 +02:00`, and `--compact` rows give the whole date with its
  year. A `--json` or `--jsonl` answer keeps every UTC field and adds `<field>_local` beside it, such as
  `started_at_local`, in the zone `--timezone` names, else the computer's, with that zone in `meta.timezone`.
- **`zm commands` prints an index of its groups** with each group's command count; `zm commands <group>` lists one
  group's commands by section.
- **Uses `@wirecat/cli-core` 3.9.0 and `@wirecat/cli-base` 3.2.1**, which bring both changes above.
- **The agent skill is shorter and starts with `wcat search all`.** `SKILL.md` keeps the typical flow, the
  boundaries and the common mistakes; a hit's fields, the store and Zoom, and the JSON output moved to
  `zm skill show search`. Agents search with wcat first and use `zm`'s own search when wcat is not installed.
- **`zm search meetings --help` names `meetings passage` first** under "Next usually": the lines around a hit, not
  the whole transcript.
- **`zm --help` lists eight tasks**, with `meetings passage` and `meetings list --offline` in place of the MCP and
  `ZM_READ_ONLY` lines.

## 0.86.2 — 01.12.2026

### Added

- **zm reads and writes store version 85** (cli-core 3.8.10, was 3.8.2; cli-base 3.1.7, was 2.1.0). Version 83 adds
  the code domain's tables, version 84 an index for tracker keys and version 85 a column for tracker items taken out
  of scope. A read cannot skip any of them, so on a store at version 84 or older the first command, a read too,
  brings it up to 85 before it answers. This undoes, for these three versions, 0.86.1's "a read reads an older store
  as it is".

### Fixed

- **`zm watch` builds the search indexes to the end after each cycle.** Before, a cycle closed the store, and a
  close indexes for one second only, so meetings that watch saved could stay out of search for a while. Now each
  cycle indexes everything it saved before it closes the store, as `meetings sync` and `meetings import` already do.

## 0.86.1 — 01.12.2026

### Fixed

- **Every read command opens the store read-only** (cli-core 3.8.2, was 3.6.1). `search meetings` (without `--model`),
  `search all`, `meetings list|show|transcript|summary|people|passage|status`, `events list`, `stats meetings`,
  `mentions list`, `searches list`, `review` and the other commands marked as local reads opened it writable. On a
  store behind this build that first migrated it, so a version 81 store got version 82's six index builds inside a
  read. Now a read reads an older store as it is; `zm store migrate`, a sync or an import brings it up to date. A
  read with no store file yet still creates it.

## 0.86.0 — 30.11.2026

### Added

- **`search meetings` finds a meeting by its title and by a participant's name** (cli-core 3.6.0, was 3.4.1), after
  every hit in the transcripts. Such a hit has `scope: "title"`.
- **`zm store migrate`** brings the shared store up to this build and builds every search index it is behind on.
  `search meetings` and `search all` name it as the step for meetings saved since the index was last built, in place
  of "search again" (cli-core 3.6.1, was 3.6.0).

### Fixed

- **`search meetings` and `batch` no longer build the meetings index**: they read it as it is. A meeting not indexed
  yet is reported as `indexing: "pending"`, with `zm store migrate` as the step that indexes it.
- **`meetings sync`, `meetings import`, `meetings transcribe` and `recordings archive import` build the search indexes
  to the end** before the store closes, so a search right after a big sync finds every meeting it saved. Before, the
  close indexed for 1 s, and the rest waited for a later command. Ctrl+C stops the indexing; what is left waits for
  `zm store migrate`.

## 0.85.0 — 29.11.2026

### Added

- **`zm <profile> meetings sync --query <query>` and `meetings sync --meeting <id>`** store what `meetings list
  <query>` and `meetings show <id>` read from Zoom, the way those commands stored it before. Neither moves the position
  a plain `meetings sync` reads on from. Built on @wirecat/cli-core 3.4.1 (was 3.4.0).

### Changed — may break callers

- **`meetings list` and `meetings show` no longer write to the store.** A meeting the store lacks is shown from Zoom's
  answer with `found_in: server`, and its `ref` and `id` are `null`. The answer names the `meetings sync` that stores
  it. A script that read `id` from such a meeting gets `null` now: run `meetings sync --query` first.

## 0.84.3 — 29.11.2026

### Security

- **Search by meaning no longer lets ONNX Runtime report to Microsoft.** Built on @wirecat/cli-core 3.4.0 (was 3.3.0).
  Microsoft's ONNX Runtime runs the meaning models once `zm models download` placed it. Its usage telemetry is on by
  default: on Linux and macOS it kept a device id and an event queue in
  `~/.cache/Microsoft/DeveloperTools/.onnxruntime/` (macOS: `~/Library/Application
  Support/Microsoft/DeveloperTools/.onnxruntime/`) and sent usage events to Microsoft. zm now turns it off before the
  runtime loads. A folder written before this release stays until you delete it. Measured before and after in
  [cli-testing](https://github.com/WireCatLabs/cli-testing/blob/main/performance/search/onnx-telemetry/README.md).

## 0.84.2 — 29.11.2026

### Fixed

- **`search all` over meetings is a little faster.** Built on @wirecat/cli-core 3.3.0 (was 3.2.0). A search with
  garbled spelling read the whole meeting word list for every meeting account; one open store now reads it once, and
  again only after the store changes. Results are the same.
- **The help of `meetings show`, `meetings transcript` and `search all` no longer sends an agent to wcat.** It
  ended with "record it with `wcat facts add` or `wcat memories add`". zm answers only about its own meetings.

## 0.84.1 — 29.11.2026

### Fixed

- **An AI agent's MCP search of zm commands answers shorter.** Built on @wirecat/cli-core 3.2.0 (was 3.0.0).
  `zm_tools_search` gives at most 5 matches with the arguments of the first 2, says a command's availability only
  when it is refused or asks first, and lists upkeep commands such as `guide` and `session status` under one
  `service` group. A read of meetings over MCP leaves out empty fields. The command line, `--json` and `--full` answer
  as before.

## 0.84.0 — 28.11.2026

### Added

- **WireCat Desktop can run this tool's MCP server.** The manifest names the server's port, 8752, so Desktop starts
  and stops the server from the tool page, like the other WireCat tools. Before, Desktop had no port for it and offered
  no server. It needs a Desktop that reads the port from the manifest.
- **The manifest says how Desktop signs in and opens a call.** One sign-in method, `Browser`:
  `{profile} session start --json --answer-stdin`. Desktop opens a Zoom meeting it links to with `meetings show` and
  `meetings transcript`, found by the provider name `zoom`. Desktop keeps its own list only as a fallback.
- **Built on cli-base 1.2.0** (was 1.0.0), which writes the port and the sign-in methods into the manifest.

### Fixed

- zoom-cli's package is smaller: it no longer carries its own copy of cli-core. Built on @wirecat/cli-core 3.0.0 and
  @wirecat/cli-base 2.1.0. Needed for the WireCat store version 79 (memo became wcat).

## 0.83.0 — 27.11.2026

### Changed — may break callers

- **`zm session` is cli-core's shared session command now** (`oauthSessionCommand`, cli-core 2.0.0, was 1.0.0). zm
  reads the sign-ins it kept before, so nobody signs in again: the entry `oauth:zoom:<profile>` and the older
  `<client id>:<profile>` entry under the config folder's own service, which the first read copies. The answers
  take the shape every WireCat CLI with a browser sign-in gives. Watch for these fields:
  - `session start` answers `signed_in` (was `logged_in`), with `user_id`, `email` and `display_name` from Zoom.
    `credential_storage` is gone. `--browser <program>` is gone: `--no-browser` prints the URL instead.
  - `session start` checks the account at Zoom's `/users/me` before it keeps the sign-in. An app without the
    optional `user:read:user` scope still signs in. A network failure there fails the sign-in.
  - A browser that does not start no longer ends `session start`: it prints `Open Zoom sign-in: <url>` and waits.
    `--no-input` and CI open no browser and wait the same way. To paste the address the browser ends on, start with
    `--answer-stdin`. The paste prompt at a terminal without it is gone.
  - `session status` gives `expires_at` as an ISO time (was `expiresAt` in milliseconds) and `state` `saved` or
    `missing`. `configured`, `zoom_user` and the states `expired`, `verified` and `not_configured` are gone. With
    `--check` the Zoom user is in `user_id`, `email` and `display_name`.
  - `session list` rows are `profile`, `signed_in` and `state` (`saved`, `missing` or `unknown`). `expires_at`,
    `scopes` and the states `expired` and `not_configured` are gone.
  - `session end` answers `removed`, and `why` when the sign-in stays (was `meetings: "retained"`).
  - A run with moved folders (`ZM_CONFIG_DIR`, a throwaway `HOME`) no longer refreshes an expired access token:
    Zoom replaces the refresh token on every refresh, and the owner's own sign-in would keep a dead one. It fails
    with `authentication_error` (`oauth.moved-rotating`). Run the command in the normal run.
  - The run log records a token refresh as cli-core's `oauth.token` (was `zoom.token.exchange`).
- **`zm complete` is cli-core's shared completion.** `zm complete zsh` prints the script to source, and a shell asks
  with `zm complete -- <words>`. The JSON answer is gone.
- **The package no longer exports `login` and `LoginOptions`.** `TokenManager` reads a profile's sign-in only, after
  `forProfile`. `storedIn`, `storageOf` and `exchange` are gone.
- **zm runs on cli-core 2.0, which moves the shared store to version 78** the first time zm opens it. After that,
  only tools on cli-core 2.0 open it. Agents are `agent` and sender bots `bot:` in the store. Watch for: upgrade every
  installed WireCat CLI to its cli-core 2.0 release, and stop `serve`, `mcp` and every sync while the store migrates.
  See [cli-core's changelog](https://github.com/WireCatLabs/cli-core/blob/main/CHANGELOG.md).

### Fixed

- **A transcript is read up to 100 MiB, not 10 MiB**, from Zoom and from a downloaded folder. The owner's ruling of
  27.11.2026 raised such caps about ten times. The cap still stops a login page sent instead of a transcript from
  being saved as one.

## 0.82.0 — 25.11.2026

### Changed — may break callers

- **zm runs on cli-core 1.0 and cli-base 1.0** (cli-core 1.0.0, was 0.707.0; cli-base 1.0.0, was 0.124.0).
  cli-core 1.0 moves the message store to version 74 the first time it opens it: an id is never handed out twice,
  and a JSON column holds valid JSON. After that, only tools on cli-core 1.0 open the store. Watch for: upgrade every
  installed WireCat CLI to its 1.0 release first, and stop `serve`, `mcp` and every sync while the store migrates;
  the migration writes a rollback copy first and refuses to run without one. See
  [cli-core's changelog](https://github.com/WireCatLabs/cli-core/blob/main/CHANGELOG.md).

### Security

- **An MCP call cannot name a credential folder, a WireCat tool's folder or the message store.** Every option and
  argument that takes a local file or folder (`zm recordings download --output-dir`, `zm meetings import <folder>`,
  the archive folder of `zm recordings archive` and the rest) is checked by its real path before the call runs, so
  neither a link nor `..` gets past. A refused call answers `permission_error` (`access.denied`) with the option in
  `param`. A run in a terminal is unchanged.

## 0.81.0 — 24.11.2026

### Added

- **`zm session list` lists the profiles on this computer** and the state of each one's saved Zoom login, with no
  profile named and without contacting Zoom. Each item says `signed_in`, as other CLIs' `session list` does. zm now
  has all four session commands ([WC-ACCT-12](https://github.com/WireCatLabs/cli-base/blob/main/docs/standards/accounts.md#wc-acct-12--sign-in-is-session-start-status-and-end-and-session-list-names-the-profiles)).

### Changed — may break callers

- **The MCP Registry entry asks which profiles to serve.** It started `mcp serve --profiles all`, so a client that
  installed the server from the registry reached every account on the computer without the owner choosing. Now
  `--profiles` is a required argument with the example `personal`: the client asks for one profile, a
  comma-separated list or `all`. Why: a CLI never picks an account for the owner
  ([WC-MCP-9](https://github.com/WireCatLabs/cli-base/blob/main/docs/standards/mcp.md#wc-mcp-9--a-server-serves-the-profiles-it-is-told-with-one-connection-for-each)). Watch for: a client set up from the old entry keeps `--profiles all` until it is set up again; a
  server added by hand or with `mcp config` does not change.

### Fixed

- **WireCat Desktop runs zm's sync, check and sign-in for the profile it means.** zm's manifest listed no profiles,
  so it left the profile word out of `doctor`, `session start` and `meetings sync`. It now lists them with
  `session list` and puts `{profile}` first in each, and it describes `account remove` for Desktop too.
- **`zm mcp serve --profiles all` starts on a computer with no profile yet** (cli-core 0.707.0, was 0.691.0;
  cli-base 0.124.0, was 0.109.0). It answers the handshake and lists its tools, and each tool call says how to set up
  the first profile. Directories such as Glama start a server in an empty container only to read its tools, and
  marked zm as one that cannot be deployed.

## 0.80.0 — 17.11.2026

### Changed — may break callers

- **`meetings people` puts its next step at the top of the answer.** `next` (the `page.next` step with the cursor),
  `missing` and `meta` were inside `item`, where an agent that reads the answer's own `next` did not find them. The
  shared meetings commands now answer through cli-core's `meetingAnswerBody`.
- **Built on cli-core 0.691.0** (was 0.687.0); cli-base stays 0.109.0. The store moves to schema 69: other WireCat
  CLIs that use it need a version that speaks it. See the
  [cli-core changelog](https://github.com/WireCatLabs/cli-core/blob/main/CHANGELOG.md).

## 0.79.0 — 17.11.2026

### Changed — may break callers

- **A keyring that does not answer is named, not taken for "not signed in".** When the OS keyring fails (on Linux a
  restarted session bus is a known cause) and the sign-in file holds no entry, `session status`, `session end` and
  `account remove` answer `keyring.unreachable` with the fix: log out and back in, or set
  `DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus`. Before, `session end` said there was nothing to end while
  the sign-in stayed in the keyring.
- **Built on cli-core 0.687.0 and cli-base 0.109.0** (were 0.681.0 and 0.106.0). See the
  [cli-core changelog](https://github.com/WireCatLabs/cli-core/blob/main/CHANGELOG.md) and the
  [cli-base changelog](https://github.com/WireCatLabs/cli-base/blob/main/CHANGELOG.md).

### Fixed

- **`meetings passage` marks transcript text in a scheduled agent's run.** Under the read-only lock with an untrusted
  mark set, the text and Markdown output wrap each cue's speaker and words in untrusted marks, as JSON already did.

## 0.78.0 — 16.11.2026

### Changed — may break callers

- **The agent skill is shorter.** `SKILL.md` keeps what an agent needs on every turn (the profile rule, answering
  from stored meetings, the limits on changes, output) in about 8 KB instead of 20 KB, and links the rest in
  `skills/zoom-cli/references/`: search, people and projects, preparation, the archive, meetings in Zoom and setup.
  No rule was dropped. Names gone in 0.77.0 are corrected: `meetings link --event-id`, and
  `meetings create|update|cancel|invitation` instead of `remote-meetings`, and what `--dry-run` shows. The skill
  now tells agents that `meetings show` and `meetings list` ask Zoom by default and that `--offline` reads only the
  store. An agent that reads the skill pays about 3,000 fewer tokens on every turn.

### Fixed

- **`zm skill install` installs the skill's `references/` beside `SKILL.md`,** in `~/.claude/skills/zoom-cli/` and
  `~/.agents/skills/zoom-cli/`, and `zm skill show <name>` prints one of them (`zm skill show search`). Before,
  only `SKILL.md` was installed, and its links to the references led nowhere. zm builds on cli-core 0.681.0 and
  cli-base 0.106.0.

## 0.77.0 — 15.11.2026

### Added

- **`meetings show` reads a meeting that ran again from Zoom,** with its people and transcript, by the instance uuid
  that `meetings sync` stores or by its meeting number (then its latest instance). It needs the optional
  `meeting:read:past_meeting` scope: add it to the Zoom app and run `zm <profile> session start` again. Without it,
  `meetings show` says the scope is missing.
- **`meetings list` finds meetings that ran in Zoom and are not stored yet.** It asks Zoom one month of the
  `started_at` window at a time, newest first, and reads the runs of at most 20 meetings a request, so one list sends
  at most 126 requests. Without `started_at` it starts at today and reaches back as far as Zoom lists past meetings,
  6 months. When it stops before the end, the answer says it is not complete (`meetings.server-capped`) and asks for a
  narrower `started_at`. Meetings that have not run yet are not in it: `meetings scheduled` lists those.
- **`meetings create|update|cancel|invitation`** change a Zoom meeting or read its invitation, through cli-core's
  shared meeting management. A create needs `--start-time`; zm does not start an instant meeting. A change zm cannot
  send is refused before the question.

### Changed — may break callers

- **`remote-meetings` is gone.** Use `meetings create`, `meetings update`, `meetings cancel` and
  `meetings invitation`. `remote-meetings list` and `remote-meetings show` for an upcoming meeting have no
  replacement: `meetings scheduled` lists scheduled series, and `meetings show` answers for meetings that ran.
- **`--dry-run` on `meetings create|update|cancel` shows the command and its permission,** not the request zm would
  send to Zoom, and does not check the change. A change Zoom cannot take is refused when it runs, before the question.
- **A saved `remote-meetings` permission key stops every command** until it is removed with
  `zm <profile> config unset permissions.remote-meetings`. Set `meetings.create`, `meetings.update` or
  `meetings.cancel` instead. These ask first by default.
- **`meetings update <reference> --event-id` is now `meetings link <reference> --event-id`.** `meetings update`
  changes a meeting in Zoom.
- **Built on cli-core 0.667.0 and cli-base 0.102.1** (was 0.663.0 and 0.100.0). `--json <fields>` keeps the
  untrusted marks of other people's text. See the
  [cli-core changelog](https://github.com/WireCatLabs/cli-core/blob/main/CHANGELOG.md).

## 0.76.0 — 14.11.2026

### Changed — may break callers

- **`search meetings` without `--limit` shows 20 hits, not 100,** and a search by meaning keeps the same 20
  (cli-core's shared page size). zm has no configured page size yet, so `--limit` is the only way to change it.
- **`meetings` commands take the program's `--json [fields]` and `--jsonl`** instead of their own on/off flags, so
  `meetings list --json id,title` keeps only those fields.
- **Needs `@wirecat/cli-core` 0.663.0 and `@wirecat/cli-base` 0.100.0.**

## 0.75.0 — 14.11.2026

### Changed — may break callers

- **A `readonly` level no longer stops a sync** (cli-core 0.662.0, was 0.659.0). A command that only fetches from Zoom
  into the local store, such as `meetings sync`, runs at `readonly`; `deny` still refuses it. Commands that write the
  owner's files or call another service stay blocked by `readonly`. A profile that used `readonly` to stop syncing
  sets the key to `deny`.
- **`meetings list` and `meetings show` take `--backend archive|server|both`** (cli-core 0.660.0, default `both`).
  zm does not search Zoom from these commands yet, so `both` answers from the store with a `missing` line and
  `meta.complete: false`, `--backend server` refuses, and `--backend archive` gives the old store-only answer. Items
  carry `provider_id`, and `meetings show` takes Zoom's id besides the store number. `--since-time` takes `7d` and
  other spans ago.
- **`meetings list` reads dates in the computer's zone** (cli-core 0.660.0), not in UTC.

### Fixed

- **`readonly` keeps stopping `recordings schedule run`.** The run downloads recordings into the job's saved folder,
  which it does not take as an option, so it is marked as writing the owner's files.

## 0.74.0 — 14.11.2026

### Changed — may break callers

- **Built on cli-core 0.659.0** (was 0.656.0). See the
  [cli-core changelog](https://github.com/WireCatLabs/cli-core/blob/main/CHANGELOG.md).

### Fixed

- **A shared config with a small slip is mended when it is read.** `~/.config/WireCat/config.json` with a
  byte-order mark, a comment, a trailing comma or a missing comma between two lines is fixed in place, the old file
  kept beside it as `config.json.bak-<time>`. Other damage names its line, column and the likely fix.

## 0.73.0 — 13.11.2026

### Changed — may break callers

- **Built on cli-core 0.651.0 and cli-base 0.99.0** (were 0.648.0 and 0.98.0). A stale meeting project fingerprint
  answers `conflict` (reason `meeting-project.stale`), not `configuration_error`. cli-core's reasons `oauth.missing`
  and `ai.address-refused` are now `session.missing` and `model.address-refused`. `contracts/wirecat.json` lists the
  hosts the shared packages reach (npm's registry, Hugging Face and GitHub downloads), so WireCat Desktop shows them.
  What else changed is in [cli-core's changelog](https://github.com/WireCatLabs/cli-core/blob/main/CHANGELOG.md).
- **zm keeps its folders under `zoom-cli`, the name `zm doctor` and the run log already used.** Settings move from
  `~/.config/zm` to `~/.config/zoom-cli`, and state from `~/.local/share/zm` to `~/.local/share/zoom-cli`. The first
  run moves them and leaves a link at each old folder it emptied, so an older zm still works; a saved archive
  schedule keeps running ([configuration](docs/configuration.md)).
- **Built on cli-core 0.648.0.** A mistyped profile now answers `not_found` with reason `profile.unknown` and the
  profiles on this computer, not "not signed in". Unknown commands and options carry a `usage.*` reason, and
  `doctor reports create --output` refuses to overwrite a file. What else changed is in
  [cli-core's changelog](https://github.com/WireCatLabs/cli-core/blob/main/CHANGELOG.md).
- **A sign-in no longer depends on the client ID in its keyring name.** After changing `zoom.client_id`, run
  `zm <profile> session start` again.
- **Built on cli-core 0.656.0** (was 0.651.0). See the
  [cli-core changelog](https://github.com/WireCatLabs/cli-core/blob/main/CHANGELOG.md).

### Fixed

- **Zoom requests retry through cli-base's shared retry**, with the same two retries and Zoom's `Retry-After`.
- **The docs say where the login really is:** the keyring, or a private file when the keyring is unavailable, and
  `session end` removes it.
- **Sync runs on a fresh install.** A shared WireCat config (`~/.config/WireCat/config.json`) that could not be
  read (a byte-order mark, broken JSON, a folder in its place, an older `setup` shape) made every WireCat tool
  read-only and refused `sync`. Now only the owner's own "read only" answer limits a tool, and even then a sync runs:
  it only reads the service into the local store (cli-core 0.656.0).

### Security

- **One keyring entry per profile, shared by every run.** A sign-in is kept under the service `zoom-cli`, account
  `oauth:zoom:<profile>`, not under one service per config folder. The first run copies an older entry there and
  leaves the old one until `session end`, which now deletes both. A run with moved folders (`ZM_CONFIG_DIR`, a
  throwaway `HOME`) reads the owner's sign-in but never replaces or deletes it
  ([sessions](docs/sessions.md#remove-access)).
- **One token refresh at a time across processes.** The archive timer, an MCP server and a command in a terminal no
  longer refresh the same sign-in at once. Zoom replaces the refresh token on each refresh, so the loser of that race
  could sign the owner out.
- **zm reaches only Zoom's hosts.** Every request goes through cli-base's `hostFetch`, limited to `zoom.us`,
  `zoom.com` and their subdomains. `contracts/wirecat.json` lists them for WireCat Desktop.

## 0.72.0 — 13.11.2026

### Changed — may break callers

- **Built on cli-core 0.647.0** (was 0.620.0). The store moves to version 66 on first open (people ties, person kinds
  and name order; additive). `doctor reports show` and `doctor reports create` write a problem report to send, and
  `doctor --help` shows its Returns and Example. What changed in between is in
  [cli-core's changelog](https://github.com/WireCatLabs/cli-core/blob/main/CHANGELOG.md).
- **Model calls stay on this computer when you ask.** With the local-only switch on (`memo models local-only set on`),
  every model call cli-core makes for zm refuses an address that is not this computer before anything
  is sent. Plain `http://` is now accepted only to this computer, so meeting text never crosses the network
  unencrypted; use https or run the model locally.
- **`schedule pause <name>` and `schedule resume <name>`** take a schedule off its timer and keep it; `schedule run`
  still runs it. `--at` repeats: `--at 08:30 --at 18:00` runs twice a day.

## 0.71.0 — 09.11.2026

### Added

- **A pull request adds its changelog entries as a fragment, `changes/<branch>.md`.** Open pull requests no longer
  conflict under `## Unreleased`. `pnpm docs:check` checks each fragment, and `bin/release` collects them into the
  version's section. An entry under `## Unreleased` still works during the move.

### Changed — may break callers

- **`zm search all` has no `--max-meetings` any more.** It reads the profile's meetings through their search
  index, ranked with messages, mail and notes, at most 3 hits per meeting, and pages with `--page`; it no longer
  scans the 100 newest meetings. A transcript hit carries `cue_ref` for `meetings passage`. Search all never
  builds the index: when `missing` names the account, `zm <profile> search meetings` builds it.
- **cli-core 0.619.0.** An agent's `meetings link` now opens a proposal for the owner instead of linking the person.

### Fixed

- **The owner's own `meetings link --yes` and `meetings update --yes` apply at once.** zm now tells cli-core who runs
  the command: the owner at a terminal links the person right away, while an agent's terminal or an MCP run only
  proposes it. Without this, cli-core 0.619.0 would treat every link as an agent's.

## 0.70.0 — 08.11.2026

### Added

- **`zm <profile> session end`** deletes the profile's saved Zoom login from the keyring and the private file.
  The stored meetings stay.
- **`zm <profile> account remove --keep-data|--delete-data`** removes a profile from this computer: it deletes
  its login, forgets the profile in the settings and its sync checkpoints and, with `--delete-data`, deletes its
  meetings from the store. `--keep-data` leaves them searchable. Other profiles stay as they are. An archive schedule
  that still runs for the profile stops the removal: turn it off with `recordings schedule disable` first. zm does not
  revoke the login at Zoom; it only forgets it here.

## 0.69.0 — 08.11.2026

### Changed — may break callers

- **`--offline` on a command that needs Zoom may be refused with `offline.refused`, exit code 5**, before the command
  runs (cli-core 0.607.0). Branch on the reason, not on the exit code.
- **The store moves to schema 57.** Other WireCat CLIs that share it need a version that speaks 56 or later.

### Fixed

- **zm opens the store again after another WireCat CLI upgraded it.** A CLI on a newer cli-core moves the shared
  store to version 56 or later, which a zm from before this version refuses. Updated cli-core to 0.608.0.

## 0.68.0 — 08.11.2026

### Added

- **`zm meetings sync` stops before its `--timeout` and goes on next time.** It reads meetings oldest first; a run
  that runs out of time keeps what it saved, answers `stopped` and `remaining`, and the next sync starts at the first
  meeting it did not reach. From cli-core 0.601.0 (was 0.600.0).
- **`zm meetings sync --rescan`** reads the last 30 days again instead of starting where the last sync stopped.
- **`zm meetings export` works under `ZM_READ_ONLY` and over MCP's read tool.** Without `--output` it only prints;
  with it, it only ever adds a new file and refuses one that exists.
- **`zm app` prints what to enter when you make the Zoom app**: the app type (General app, User-managed, Public
  Client OAuth), the redirect URL and allow list, every scope zm asks for and the Marketplace page, as a numbered
  checklist, or as JSON with `--json`.
- **`zm <profile> session start --json --answer-stdin` asks for the Public Client ID when no Zoom app is set**: a
  `needs` line with field `client_id`, answered on stdin. The sign-in goes on with it and, once it succeeds, saves it
  as `zoom.client_id`, like `--client-id`.

### Changed — may break callers

- **Over MCP, `meetings export` no longer takes `--output`**: an agent gets the export in the answer and does not
  choose where on your disk it goes.
- **cli-core's name lookups take ё and е as one letter** (`Алена` finds `Алёна`). A name that matched one exactly
  may now match two; that is refused with both.
- **The store moves to schema 55.** Other WireCat CLIs that share it need a version that speaks it.
- **A sign-in with no Zoom app fails with reason `zoom.client-id-missing`** instead of the general configuration
  reason, so a caller branches on the reason, not on the message.

### Fixed

- Updated cli-core to 0.604.0.

## 0.67.0 — 05.11.2026

### Added

- **`zm personal stats meetings history --by day|week|series`** counts meetings, minutes, mean minutes and meetings
  with a transcript, in total and per day, week or series, over the same filters as `stats meetings show`. It reads
  the meetings alone, so it has no transcript-line limit. A meeting with no end counts as a meeting, not in minutes.
  From cli-core 0.570.0.
- **`zm config migrate` writes each setting the file lacks at its default, and every write zm makes to the file adds
  them too**: `source`, `record`, `record_input`, `keep_runs_for_days`, `keep_successful_runs_for_days` and
  `runs_size_limit_mb`. You then find and edit them in `config.json` without the docs. Your values, their order and
  keys zm does not know stay; `config unset` does not put back what it removed, and a plain read never rewrites the
  file (cli-core 0.563.0).
- **`zm config show` lists each of them under `settings`** with its value, its default, whether the file sets it and
  what it does.
- **`zm <profile> session start --client-id <id>` signs in with that Zoom app** and, once the sign-in succeeds, saves
  it as `zoom.client_id`, so later commands find the login it made.
- **`ZM_ZOOM_CLIENT_ID` names the Zoom app** and wins over `zoom.client_id`; `--client-id` wins over both
  (WC-SECR-25). WireCat still has no Zoom app, so one of the three is needed for API login.

### Changed — may break callers

- **`zm doctor --json` reports `oauth_client` as `{ client, source }`**: `{ "client": "own", "source": "env" }` or
  `"config"`, and with no app `{ "client": null, "source": null, "reason": "WireCat has no Zoom app yet; …" }`. It
  was `{ "client": "own" }`, or `{ "client": null, "error": "zoom.client_id is not set" }`. From cli-core 0.566.0
  (was 0.563.0) and cli-base 0.77.1 (was 0.75.0).
- **The error codes include `conflict`, exit 15** (cli-base 0.76.0), in the commands reference and the MCP tools'
  error list. zm raises none yet.

## 0.66.0 — 03.11.2026

### Added

- **`wcat zm` runs the tool, and `wcat --help` lists it.** The package installs `wcat-zm` beside `zm`, and
  `wcat-zm --wcat-describe` prints the tool's name, version and description for `wcat`.

## 0.65.0 — 02.11.2026

### Added

- **A meeting transcript records its language.** `meetings import` of a downloaded archive, `meetings sync` and
  `meetings transcribe` store `ru`, `en`… instead of nothing: `gigaam-v3` writes Russian, any other transcript is
  read from its letters, and a mixed or short one stays unknown. A meeting that is mostly Russian with a few English
  lines is Russian. `meetings show` lists it per transcript.
- **Meeting search hits say the language and the line**: `language`, `line` and `lines_total` on transcript hits of
  `search meetings` and `search all` ("line 161 of 192").
- **`zm personal meetings repair`** previews the language of stored transcripts that have none; `--yes` stores it.
  From cli-core 0.552.0 (was 0.533.0) and cli-base 0.75.0 (was 0.71.0).

### Changed — may break callers

- **A search that runs out of time fails with `timeout` and reason `query.time-limit`**, in about 2 s, instead of
  `validation_error` / `query.too-large` after running far past the limit. The query was valid; narrow the dates or
  the meeting to search less of the store. (cli-core 0.552.0)

## 0.64.0 — 01.11.2026

### Added

- **A `search all` meeting hit says where it is and who spoke**: a transcript hit gains `cue_ref`, the matched cue,
  and `sender_name`, its speaker. `zm personal meetings passage <cue_ref> --before-n 3 --after-n 3 --json` opens the
  lines around it. `ref` stays the meeting; chat and summary hits have no `cue_ref`. From cli-core 0.533.0 (was
  0.507.0) and cli-base 0.71.0 (was 0.68.1).

## 0.63.0 — 31.10.2026

### Added

- **`zm doctor --online` also says whether a newer `@wirecat/zoom-cli` is published**, from one read of the npm
  registry. Without `--online`, `doctor` connects to nothing.

## 0.62.0 — 31.10.2026

### Added

- **`zm doctor --online`**, from cli-core 0.507.0: also connects once and reads the account, sending nothing.
  Without the flag `doctor` is as before and connects to nothing.

### Fixed

- **The keyring's file fallback now comes from cli-base 0.68.1 and cli-core 0.507.0**, with no glue of zoom's own. A
  login in the private file is read from there and its refreshes stay there; the next `session start` that reaches the
  keyring moves it back and removes the file copy. `session start --credential-storage file` also removes an older
  keyring copy, so it cannot come back. Answers and `credential_storage` are as in 0.61.0, and the keyring warning still
  comes once per run.

## 0.61.0 — 31.10.2026

### Changed — may break callers

- **`mcp` and `doctor` are cli-core's shared commands** (cli-core 0.503.0, was 0.491.0; cli-base 0.67.0, was 0.65.0), as in
  `mail`, `gcal` and `drive`, so `zm` no longer differs from them on those paths.
  - `mcp serve` gains `--http`, `--port`, `--public-url` and `--permission <key=level>`, and `mcp` gains `revoke`,
    `server start|stop|status`, `config`, `add` and `check`. Over HTTP the server follows WC-MCP-12: it listens on
    `127.0.0.1`, a browser app logs in with a one-time code, and writes follow the profile's permissions.
    `--permission` only makes a level stricter; one that would loosen it, or names no command, is refused at start.
  - `zm mcp serve --profiles all` on a computer with no profile exits 3 (configuration error), where it exited 2.
  - Over MCP, `search meetings` is a read: call it with `zm_read`, not `zm_write`. `complete` is now offered as a
    tool. `config unset permissions…` is refused over MCP, as `config set permissions` already was.
  - `doctor --json` now has `paths`, `store`, `oauth_client`, `read_only`, `profile_lock` and `runtime.platform`.
    It no longer has `authentication` or `database`, and no longer tests the keyring; `oauth_client` says
    `own`, or `zoom.client_id is not set`.
  - A refusal by a profile's permissions or by `ZM_READ_ONLY` names the command: `profile work denies meetings.list`,
    `this process is read-only (ZM_READ_ONLY) — it cannot run remote-meetings create`.

## 0.60.1 — 31.10.2026

### Fixed

- **`session start` falls back to a private file when the keyring fails, and never asks** (WC-SECR-4). Login used to
  fail with "could not save login to the system keyring". Now it keeps the tokens in `credentials.json` in zm's
  config folder (mode 600), says so once on stderr and answers `credential_storage: "file"`; every later command
  reads and refreshes them there. `--credential-storage file` chooses the file outright, not recommended; the next
  `session start` that reaches the keyring moves them back. The keyring entry keeps its name, so nobody signs in again.

## 0.60.0 — 31.10.2026

### Changed — may break callers

- **cli-core 0.491.0** (was 0.473.0; cli-base stays 0.65.0). Notes, documents and annotations in the shared store are
  found by any part of a word, in any letter case, and the title is searched too (store version 40). `search all
  --only notes` with a query of one or two characters is refused with "search needs at least three characters". A
  store at version 40 needs every CLI on this cli-core, or new notes are not found by part of a word. `zm --help` lists
  `gcal` under "Works with", and contact and search hits carry more fields (`zm commands info search all`).

## 0.59.1 — 30.10.2026

### Fixed

- **A config file with `profiles` written as a list is a configuration error, not a crash.** Every command refused it
  with "the command failed; this is a bug" (exit 1); now it exits 3 with "setting profiles has to be an object keyed by
  profile name" and the fix `zm config unset profiles`, as a `profiles` of any other wrong type already did.

## 0.59.0 — 29.10.2026

### Changed — may break callers

- **The agent skill is listed on ClawHub as `wirecat-zoom`.** Install it with
  `openclaw skills install @wirecat/wirecat-zoom`. The `zoom-cli` listing is no longer updated.
  `zm skill install` still writes `skills/zoom-cli/`.

## 0.58.0 — 29.10.2026

### Added

- **cli-core 0.473.0** (cli-base stays 0.65.0). `zm runs show` of a failed run has `error.cause_code` when the
  connection failure carried one (`ETIMEDOUT`, a server response code), and `zm --help` lists the `mail` CLI under
  "Works with". zm keeps its own stdio-only `mcp serve`; cli-core's new `--profiles` option on the shared `mcp serve`
  contract is declared as zoom's, unchanged.

## 0.57.0 — 27.10.2026

### Changed — may break callers

- **cli-core 0.469.0 and cli-base 0.65.0.** cli-core 0.469 accepts only cli-base 0.65, so both pins move together.
  cli-base 0.65 knows the verbs `serve` and `revoke`, so their lint baseline entries are gone, and its `cli-dev bundle`
  finds a server started with a flag before `mcp serve`. From cli-core 0.468, an MCP server offers a command that only
  fetches into the store through its read tool.
- **`zm mcp serve` names what it serves (WC-MCP-9).** With no profile it no longer serves every profile:
  it stops with `validation_error` (exit 2) and lists the profiles here. Serve one with `zm <profile> mcp serve`,
  several with `zm mcp serve --profiles work,personal`, or every one with `zm mcp serve --profiles all`; update an
  MCP client entry of `["mcp", "serve"]` to `["mcp", "serve", "--profiles", "all"]`. A profile together with
  `--profiles`, a name that is not a profile here, or `all` inside a list is refused with `validation_error`; under
  `ZM_PROFILE_LOCK`, `--profiles` may name only the locked profile (`permission_error`, exit 5). The server names the
  profiles it serves on stderr when it starts. The MCP Registry entry now starts `zm mcp serve --profiles all`.

### Fixed

- **`zm` starts in about half the time: the package runs from a bundle.** A command loaded about a thousand module
  files before doing any work; it now loads a few dozen that hold the same code, built by cli-base's
  `cli-dev bundle`. Warm `zm meetings list --help` went from 422 to 186 ms, `zm --version` from 38 to 19 ms. Output is
  unchanged. A running `zm mcp serve` loads all of its code soon after it starts, so upgrading `zm` in place does not
  break it. The package is larger: 2.8 MB to download instead of 0.26 MB.

## 0.56.0 — 27.10.2026

### Changed — may break callers

- **cli-core 0.467.0 and cli-base 0.64.0.** cli-core accepts only cli-base 0.64, so both pins move together.
- **Every search hit marks the text someone else wrote (cli-core 0.464.0).** `zm search all`, `search meetings` and
  a project's meeting evidence carry `untrusted` on each hit (`["title", "excerpt"]`, a message or mail hit also
  `sender_name`), so an agent reads that text as data. A caller that checks hits against an older, strict copy of
  their shape refuses the new field.
- **The MCP server is now `zm <profile> mcp serve`; `zm mcp` only shows help (cli-core 0.463.0).** Every WireCat
  CLI now names its server the same way. Update MCP client entries from `["personal", "mcp"]` to
  `["personal", "mcp", "serve"]`, and `claude mcp add zm -- zm personal mcp serve`. With no profile, `zm mcp serve`
  serves every profile, as `zm mcp` did. The MCP Registry entry and the Docker image start `zm mcp serve`. Zoom has
  no HTTP server, so it has no `mcp revoke`.
- **The shared store moves to version 35 (cli-core 0.463.0).** The first `zm` command after the upgrade adds a
  column for calendar series. Other WireCat CLIs that open the same store then need a version that speaks it; `zm`
  says so once and names `<cli> upgrade`.
- **Every run is now kept, successes too (cli-core record-every-run).** Before, only failed runs were kept unless
  `--record` or `record true`. A successful run stays 7 days (`keep_successful_runs_for_days`), a failed one 30
  (`keep_runs_for_days`), and the run log stays under `runs_size_limit_mb` (200 MB; the oldest successes go first).
  `record false` now keeps failed runs (before: nothing); `--no-record` still keeps nothing. `zm watch` and `zm mcp
  serve` keep a success only under `--record`. A kept run holds the words you typed (a meeting id, a search), in a
  local file only you can read; `zm config set record_input failed` keeps them only in a failed run, `false` masks
  them everywhere.
- **Re-run `zm mcp add` or `zm mcp config`** after this upgrade, so your AI app starts `zm mcp serve`.
- **`zm skill show`, `skill status` and `skill install` answer `--json` as `{ item, meta }` (cli-core 0.462.0).**
  What was the whole answer is now under `item`, like every other single-thing answer.
- **Over MCP, `--resume`/`--no-resume` is one boolean (cli-core 0.459.0).** An agent sends `resume: false`;
  `no_resume` is refused as an unknown argument.
- **`zm search all` reads calendar events too (cli-core 0.453.0, 0.460.0)** when gcal stored them in the shared
  store: hits of kind `event` with an `event:<id>` reference and `untrusted: ["title", "excerpt"]`, `--only events`,
  and `events` in `searched`. A store with no calendar answers as before.
- **A run says who asked for it (cli-core).** `run.json` gains `via` (`cli`, `mcp-stdio`, `mcp-http`, `desktop`),
  `mcp` (tool, request and connection ids) and `agent.client` (the AI app's name and version). A reader that checks
  a run against an older copy of its shape refuses the new fields.

### Added

- **Each Zoom request in a run says its attempt and the wait before a retry.** A request line now carries the method,
  the path with every id as `:id`, `transport: "http"`, `attempt` (2 and up for a retry) and `wait_ms`, the
  Retry-After or backoff waited first; a recording download tried again counts its attempts too. A refused answer
  names Zoom's error code (`zoom.429`, `zoom.3001`), read from an error body of 4 KB at most, never its message. A
  429 shows as an error answer, then the retry. Never the URL as sent, its query, or any other part of a body.
- **`zm config set keep_successful_runs_for_days <days>`, `runs_size_limit_mb <MB>` and `record_input
  true|false|failed`.**
- **`zm upgrade` names the MCP sessions still on the old version** (cli-core): after an install it lists this
  install's `zm mcp serve` processes as `stale_sessions` and says to restart them from your AI app.

## 0.55.0 — 27.10.2026

### Added

- **Not signed in, the error and the MCP instructions also offer WireCat Desktop.** A missing, invalid or refused
  login now says: run `zm <profile> session start` in a terminal, or sign in from WireCat Desktop (Tools → Zoom →
  Manage). Over MCP the agent is told never to ask for codes or passwords.

## 0.54.0 — 27.10.2026

### Fixed

- **Meaning search runs on the native ONNX Runtime on Windows too (cli-core 0.451.0).** After `zm models
  download`, text models and the reranker use the native library on Windows x64 and arm64, as they already did on
  Linux and macOS: 2–3× faster than WebAssembly. The download takes `onnxruntime.dll` from the `onnxruntime-node` npm
  package (113.5 MB, once, checked by sha256). Results are the same.

## 0.53.0 — 27.10.2026

### Added

- **`zm mcp` with no profile serves every profile over stdio (cli-core 0.450.0).** An AI app needs one connector for
  Zoom, not one per profile. Each tool takes a required `profile` (every profile here, no default) and the agent is
  told to ask when you did not name the account; the call runs in that profile's own `zm <profile> mcp`, with its own
  permissions. `zm <profile> mcp` is unchanged. The MCP Registry entry starts `zm mcp` with no profile.

### Fixed

- **Every command spends less time getting ready (cli-base 0.62.0, cli-core 0.449.0).** The check of shared commands now
  describes each command once, not again for every group above it. It was about 60% of each command's setup; in tg a
  warm `run(["--version"])` went from 49 to 29 ms. It catches the same changes as before.
- **`bin/release` no longer says a release failed while its run is still going.** `gh run watch` also stops with an
  error when one of its own requests to GitHub fails; the script now watches the run again and decides from the run's
  result.

## 0.52.0 — 26.10.2026

### Fixed

- **Search by meaning runs 2–3× faster on Linux and Apple-silicon Macs after the next `zm models download` (cli-core
  0.448.0).** The download installs a native ONNX Runtime, and the models run on it; without it they run as before.

## 0.51.0 — 26.10.2026

### Added

- **`zm <profile> session start --json --answer-stdin` signs in from WireCat Desktop (cli-core 0.443.0).** The Zoom
  page to approve is an `open_url` line on stderr instead of the plain one, and the fallback paste of the address the
  browser ended on is a `needs` line answered with one line on stdin; when the browser's callback comes first, the
  question is withdrawn. Without `--answer-stdin` nothing changes.
- zm now builds on cli-core 0.443.0 and cli-base 0.59.0, the range cli-core 0.443.0 needs.
- **`contacts list` and `contacts show` read your Zoom contacts** live from Zoom: company colleagues and external
  contacts, with name and email, and phone numbers in `show`. `name:`, `email:` and `type:company|external` narrow
  the list. Each contact is the shared `contact` type, keyed by Zoom's member id. They need the
  `team_chat:read:list_contacts` and `team_chat:read:contact` scopes and a new `session start`.
- The Zoom response checks are generated from Zoom's published Chat API description (`spec/zoom/`, `pnpm zoom:generate`).
- `zoom search` searches your Zoom workspace live through Zoom's own search: chat messages, chats, Canvas docs, meetings and the rest of what your account holds, chosen with `--only`. It needs the `agentic_search:read:search` scope; Zoom's `ask` answers are not offered.

## 0.50.1 — 26.10.2026

### Fixed

- **The `zoom-cli` skill says `zm <profile> mcp` is for clients that cannot run commands**, such as chat apps and remote
  agents, and asks an agent that can run commands to use them. MCP calls keep the profile's permissions, as before.

## 0.50.0 — 26.10.2026

### Added

- **The `zoom-cli` skill tells OpenClaw and ClawHub that it needs `zm`, and how to install it** (`metadata.openclaw`: `requires.bins` and the npm package `@wirecat/zoom-cli`). With `zm` missing from PATH, OpenClaw marks the skill not ready and offers to install the package. Claude Code and Codex ignore the block.

## 0.49.0 — 26.10.2026

### Changed — may break callers

- **cli-core 0.435.0 moves the shared store to version 34**, which keeps an index for search by meaning (sqlite-vec, shipped in `@wirecat/cli-core-sqlite` 1.1.0). Once zm, or any WireCat CLI on cli-core 0.434.0 or later, has opened the store, zm 0.48 and older refuse it and ask to be upgraded, so upgrade every WireCat CLI together.
- **`zm upgrade`'s help shows only `zm upgrade --check` as its example.** Copied and run, the bare `zm upgrade` example upgraded zm.

### Fixed

- **A run with no profile no longer records `"profile": ""`.** A usage error before any command (`zm models`) and the Zoom token log now leave `profile` out of `runs list` and `runs show`, as cli-core's runs do.

## 0.48.0 — 25.10.2026

### Fixed

- **A bare `zm --version` answers before the program loads**: about 50 module files in place of 1,150 (cli-core's `cli/start`). `--version` with anything else on the line goes through the program as before.

## 0.47.0 — 25.10.2026

### Added

- `zm store info --json` describes the shared store: where it is, its schema against the one zm reads (`schema.reason`, and `schema.upgrade` — what zm's next run moves it to), and which tools used it. It opens the store read-only and needs no profile, so WireCat Desktop can tell whether zm can read the store.

### Changed — may break callers

- **Run recording comes from cli-core 0.430.0** (`commandRuns`) in place of zm's own copy. Runs are kept as before — a failed command always, a successful one under `--record` or `record: true`, nothing under `--no-record` — and an answer's `meta.run_id` still names its run. Two small differences in what a run holds: a run with no profile leaves `profile` out of `runs list` and `runs show` instead of `""`, and a Zoom response of 400 or more is logged with `error_code: provider_error`.

## 0.46.0 — 25.10.2026

### Added

- **`zm config unset <key>`** removes a setting, or any part of the file that `doctor` reports a problem in, by the key its `fix` names. `zm config show`, `set` and `unset` run on a file with problems: `show` prints each problem after the settings that still load, and `set` and `unset` leave the rest of the file as written.
- **A run says what was typed and, when it failed, what went wrong** (cli-core 0.425.0). `zm runs list` and `zm runs show` gain `cli_command` (`zm config show`), `argv` with every value that may be content or a secret written `[redacted]`, `agent` when a coding agent ran it, and `error`: its class, code, masked message and a short stack.
- **`zm skill status`** says, for Claude Code and for Codex and Gemini CLI, whether the installed SKILL.md matches this version, and **`zm skill show --for claude|agents`** prints the copy installed there (cli-base 0.56.0).

### Changed — may break callers

- **If you last signed in with zm 0.34 or earlier, sign in again: run `zm <profile> session start`.** zm no longer moves a login saved under the Public Client ID alone to a profile; zm finds no login for that profile until you do.
- **`zm doctor --json` lists every problem in the config file as `config.issues`, in place of `config.error`** (cli-core 0.423.0). Each issue is `{ kind, file, profile?, key?, line?, column?, what, fix? }`, with `kind` one of `invalid_json`, `unknown_setting`, `unknown_permission` or `invalid_value`. `what` says what a value has to be and never shows the saved value; `fix` is a `zm config unset` command that runs exactly as written, left out for invalid JSON, where `line` and `column` say where reading stopped. Doctor exits 0 with no top-level `error` on a file with problems, and still fills `profiles` and `authentication` from what loads. `config.readable` and `config.source` are gone; `config.found` says whether the file exists.
- **Old setting names are no longer read.** `account_profile`, the camelCase keys (`clientId`, `filesFolder`, `filesTimezone`, `accountProfile`) and the `zoom.clientId` selector are unknown like any other key, with no hint about what they became.
- **A saved permission key that names no command stops every command except `config` and `doctor`**, with the `config unset` that removes it. This includes `recordings.sync`.
- Every command except `config` and `doctor` refuses a file with problems by its first problem, how to remove it and how many more `doctor` lists. `client_id`, `source` and `files_folder` may be left out of the file; `zm config set` writes only the setting it changes.
- The hidden `zm serve` command is gone; `zm <profile> mcp` is the MCP server.
- **A `--dry-run` preview says `effects.service_contacted: false` and no longer has `effects.messenger_contacted`**, and its `permission.key` is zm's own key for the command, as help's availability already was: a preview of `watch` names `watch`, not `messages` (cli-core 0.426.0).
- **`zm config set` saves `config.json` owner-only (`0600`)** instead of `0644` (cli-base 0.57.0). Anything that reads the file as another user can no longer read it after the next save.
- **A broken part of a setting is reported as the whole setting.** A bad entry in `context_sources` is one `invalid_value` issue on `context.sources` with the fix `zm config unset context.sources`, and the rest of the file still loads. An `invalid_json` issue always has its `line` and `column` (cli-core 0.425.0).

### Security

- **`zm doctor` reports a `config.json` or config folder other users can read.** `files.problems` in its answer lists each as `{ path, mode, want, fix }` (`0600` for the file, `0700` for the folder), and stderr prints `to make it private: chmod 600 '<path>'` for each; nothing is changed on disk. Windows is not checked.

### Fixed

- **`zm doctor` answers when the config path is a folder or cannot be read**, with one `invalid_value` issue for the whole file and no fix, instead of failing. Other commands refuse such a file with the same words.
- **Help shows `config`, `doctor`, `models` and `runs` without a profile**, since they read none: `Usage: zm doctor [options]` and `zm doctor --json`, not `zm <profile> doctor` and `zm personal doctor --json`. A profile word before them still works.
- The MCP read and write tools say "names, titles, what people wrote" in place of "names, titles, messages", and their example command is `runs list`, which runs as it is, in place of the group `runs`. `zm --help` says drive is "searchable with your other WireCat data".
- MCP no longer offers a command group that only prints its help, such as `config` or `meetings`; their commands are still offered one by one.

## 0.45.0 — 25.10.2026

### Added

- `zm runs list [query]`, `zm runs show <run-id>` and `zm runs path <run-id>` read the run log, with no profile. A failed
  command is kept as a run, `--record` keeps a successful one too, and `--no-record` keeps nothing; the new `record` and
  `keep_runs_for_days` settings change the default and how long runs stay. Each Zoom request is logged with its method,
  masked path, status and duration only, and an answer's `meta.run_id` is now the id `runs show` takes.

### Changed — may break callers

- A Zoom change that asks first (`ask` permission) no longer asks when the output goes to a pipe or a file: it refuses with `confirmation_required` and says to add `--yes`, as it already did without a terminal. At a terminal it still asks.

### Fixed

- Help, `commands`, MCP tool descriptions and the agent skill describe zm, not a messenger (cli-core 0.422.0, `messenger: false`): `--brief` and `--full` speak of found items, `--trace` and `--record` of content, `commands info` shows `zm commands info commands`, and the MCP tools no longer suggest "unread" or "send message". Examples that would reach Zoom or change something now carry `--dry-run` or leave out `--yes`, so each runs offline as written.
- `zm <profile> session start` opens the browser on macOS and Windows; it always tried `xdg-open` before. `--browser` still picks the program.

## 0.44.0 — 25.10.2026

### Changed — may break callers

- **The shared store moves to version 33 (cli-core 0.420.0).** Once this version opens the store, a CLI on an older cli-core refuses it and asks to be upgraded, so upgrade every WireCat CLI that shares the store together.
- A document source in `context.sources` names its notes folder with provider `local` or `obsidian`, as the store says from version 32 on; one saved with provider `folder` still resolves. Before, a folder the store had renamed made preparation refuse the source.
- `mentions list` takes the meeting window as the query field `started_at`, such as `started_at>=30d` or `started_at:[2026-10-01 TO 2026-10-31]`. Its `--since-time` and `--until-time` options are removed, with no alias; `review` and the stats commands keep them.

### Added

- Meeting mentions accept a schema-derived URL query, selected inside the shared link reader before result limits.

## 0.43.0 — 24.10.2026

### Changed — may break callers

- **Shared command contracts and model commands come from Core.** Provider source and transport differences are explicit and discoverable; silent edits fail before execution. Stored meeting topic labels use `--topic-name`; forum `--topic` retains its id meaning.

### Added

- **Meeting links accept native queries.** `mentions list event_id:1`, `project:RES` and `topic:planning` select the underlying meetings before links are read. Stored events accept native id, origin and time queries.

### Fixed

- Guides describe current permission discovery, unified-search paging and already-shipped meeting workflows. Retired command names are removed from the read-only examples.

## 0.42.0 — 24.10.2026

### Changed — may break callers

- `recordings download` handles either one meeting or a date range. `recordings sync` is removed with no alias; use `recordings download --since-time … --until-time …`. Existing archives, checkpoints and scheduled jobs remain compatible.
- Saved `recordings.sync` permissions must be reviewed and renamed to `recordings.download`; stale entries stop permissioned commands instead of losing their restrictions.

### Added

- Date-range downloads support bounded JSON receipt lists, including over MCP. `--jsonl` continues to stream completed receipts so earlier results survive later failures.

### Fixed

- Permission-denied commands remain searchable over MCP with current availability and a reason. Named-profile CLI help shows availability; calls still refuse before execution.

## 0.41.0 — 24.10.2026

### Changed — may break callers

- Durations use the shared CLI syntax: a whole number followed by `ms`, `s`, `m`, `h` or `d`. Bare milliseconds and fractional durations are refused.
- Typed data answers use string IDs and ISO timestamps consistently, including archive and meeting-change receipts.
- Commands run through Core’s lifecycle, deadlines, cancellation, discovery and read-only metadata. SDK callers must use `parseAsync`; synchronous parsing is refused before command work.

### Added

- `meetings status` and `recordings status <directory>` report persisted sync progress without network or database access.
- MCP exposes scheduled inventory, project scans and upgrade under profile permissions; upgrade and timer changes require authority.
- `bin/release --local` validates and publishes one checked tarball with an explicitly exported npm token.

### Fixed

- Model downloads use Core’s checksum verification and repair.
- MCP authority checks use the shared command annotations and catalogue permission rules, including when a grant is revoked.

## 0.40.0 — 24.10.2026

### Changed — may break callers

- **Speech models use the shared command names** (cli-core 0.406.0): `models list` (was `models audio list`) takes
  the `kind:audio`, `id:` and `downloaded:` query terms, and `models download <model>` (was `models audio
  download`). The old paths are gone, with no alias. A model in the answer is the shared `model` type: `size_bytes`
  (was `sizeBytes`) and `default`, always `false`, since `meetings transcribe` takes `--model`.

### Fixed

- Help examples and packaged scenarios include the profile word.
- MCP documentation describes writes and profile permissions, and setup explains that every user needs their own Zoom app or an authorized team app.

### Added

- MCP discovery includes configuration reads, session status, skill reads and meeting embeddings. Settings and skill installation require the explicit `mcp.authority` grant; agents cannot change profile permissions.
- `doctor` reports `authentication.keyring` after testing and removing a temporary entry, without reading saved logins.

## 0.39.0 — 24.10.2026

### Added

- **The first command at a terminal asks three questions once for every WireCat tool** (cli-core 0.404.0): which
  languages you write and speak, which other WireCat tools to install, and whether commands and agents may only read.
  Answered in any tool, they hold in all of them; "read only" stops every `zm` change, whatever a profile allows.
  `tg setup`, `max setup` or `wa setup` asks again. Agents, `--json`, `--no-input`, `CI` and `ZM_READ_ONLY` are never
  asked.

## 0.38.0 — 24.10.2026

### Changed — may break callers

- **`search all` answers as tg's does: a list of hits.** It was one item holding the search's internals. Each
  hit keeps what the old one knew: `ref`, `title`, `timestamp`, `excerpt` (was `text`), `offset_ms` (was
  `start_ms`), and for a meeting its `scope` and stored line `id`. Skipped sources stay in `meta.issues`,
  with the reason on stderr; a meeting scan that stopped says so in `missing`. Continue with `--page`, or
  `--max-meetings all` (new); `--meeting-cursor` is gone, since no answer gives a cursor any more.
- **`meetings evidence` and `meetings context` name each line by `ref` (was `reference`), its start by
  `offset_ms` (was `start_ms`), and ids as strings**, as `meetings prepare` already did. No field is gone.
- **`events list` writes times as ISO 8601 and ids as strings**; they were epoch milliseconds and numbers.

### Added

- **Eleven more commands name their answer type**: `review`, `mentions list`, `stats meetings show` and
  `top`, `meetings people`, `meetings passage`, `meetings task-proposal`, `meetings evidence`, `meetings
  context`, `events list` and `search all`. `commands --json` and the MCP tools now
  describe their fields, and `--json=a,b` checks the names you ask for.

### Fixed

- **`search all` pages meeting matches.** `--page 2` no longer repeats the first page's meetings, and
  `has_more` holds while meeting matches remain.
- **`searches run` names its answer type as `search meetings` does (`meeting_hit`).** It said `hit`, so
  `--json=scope` was refused and the published schema was wrong.

## 0.37.0 — 23.10.2026

### Added

- **`zm <profile> review`: the meetings since a point, with what was decided and who talked.** Newest first, the
  last 7 days by default: each meeting's summary and next steps, projects, transcript size and the three longest
  speakers. It says how many meetings have no summary and how many transcripts are nearly empty.
- **Meeting chat is stored at sync, and `zm <profile> mentions list` lists the links in it.** zm reads the chat file
  Zoom saves with a cloud recording (needs `cloud_recording:read:list_recording_files`); the links come most shared
  first, with who shared them and in which meetings.
- **Saved meeting searches: `zm <profile> searches create|run|list|show|delete`.** A query and its options under a
  name, read again at each run, so `date>=7d` in a saved query is always the last week. `searches run` answers as
  `search meetings` does.
- **`search meetings` takes `date:`, `project:`, `tag:` and `topic:` in the query**, as the options of the same name:
  `zm personal search meetings "launch project:RES date>=30d"`.

### Fixed

- **A transcript Zoom has not finished yet is no longer reported as a broken answer.** Sync said "Zoom response is
  missing a required field"; it now says the transcript is not ready, and a later sync reads it. A meeting whose
  transcript Zoom has no data for, deleted or cannot export is stored without one, with no warning.

## 0.36.0 — 22.10.2026

### Changed — may break callers

- **An import or sync that names an unknown profile is refused when other profiles exist.** It made the profile and,
  at a terminal, said so; a typo — `zm persnal meetings import …` — stored meetings under a new name. Now it fails
  with `validation_error` and `details.profiles`, before anything is stored. A new profile starts with
  `zm <name> session start`; on a computer with no profile, the first import still makes one.

### Fixed

- **`models audio download` says how much it will really download.** It printed the whole model's size when only the
  voice-activity file was missing.

## 0.35.0 — 22.10.2026

### Added

- **`zm <profile> stats meetings show|top`: who talks and how much** (cli-core 0.389.0). Talk time, lines and words
  per speaker (the linked person, else the participant, else the transcript's name) and meetings and talk time per
  week, over a date window, a project, a topic or an event. Numbers only; no transcript text is read.
- **Permissions per profile** (WC-PERM-1..3, 9, 10): `zm <profile> config set permissions '{"recordings": "readonly"}'`.
  A key is a command path, dotted; a level is `deny`, `readonly`, `ask` or `allow`, and the most specific key wins.
  `--yes` answers `ask` and never lifts `deny` or `readonly`. Settings, login, help and the MCP server are never gated.
- **`meetings transcribe` takes Zoom's recordings.** A file that is not already a 16 or 48 kHz PCM16 WAV — MP4, M4A,
  other audio and video — is decoded by the installed `ffmpeg` into a private temporary folder first, bit-exact, so
  transcribing it again is a replay. zm does not install ffmpeg.
- **`zm models audio list|download`.** The speech models transcription runs, in the folder every WireCat CLI shares.
  `download` checks every file's sha256, also the voice-activity model, and fetches again what does not match, so it
  repairs a model left by another version.

### Fixed

- **A speech model of the wrong version no longer crashes transcription with "this is a bug".** The engine throws a
  bare number when it cannot read a file; zm now says to run `zm models audio download <model>`, which repairs it.

### Changed — may break callers

- **The profile is the first word: `zm personal meetings list`.** `ZM_PROFILE` names it for a shell session and
  `ZM_PROFILE_LOCK` pins a process to one (another named profile → `permission_error`). The `account.profile`
  setting no longer picks the profile, and `zm config set account.profile` is refused. A command that uses an
  account and names no profile fails with `validation_error`, listing the profiles in `details.profiles` (it was
  `configuration_error`, exit 3). Login, import and sync record a profile; `doctor` lists them (`profiles`, was
  `data_profile`).
- **Each profile has its own Zoom login**, in the keyring as `<client id>:<profile>`. The login saved before this
  version moves to the profile that `account.profile` named, the first time that profile is used.
  `session status` names the `profile`; the verified Zoom user is now `zoom_user`.
- **`context.sources` belongs to the profile named on the command**: `zm research config set context.sources …`.
- **A recording schedule's timer runs `zm <profile> recordings schedule run`.** A timer installed by an earlier
  version names no profile; create the schedule again.
- **Creating, updating or cancelling a Zoom meeting asks first.** At a terminal zm asks y/N; without one and without
  `--yes` the command fails with `confirmation_required` (exit 7). It printed a preview and exited 0; `--dry-run`
  still previews. A profile with `"remote-meetings": "allow"` applies without `--yes`.
- **`zm <profile> mcp` replaces `zm serve --mcp`** (WC-MCP-1..10, WC-CMD-5). One server offers zm's commands as the
  shared three tools `zm_tools_search`, `zm_read`, `zm_write`, and runs each call as the command line does. The eight
  fixed tools and the serve flags (`--meeting-context`, `--meeting-preparation`, `--semantic` and the rest) are gone;
  each tool they added is a command the server offers. The profile's permissions decide what it offers; over MCP a
  change at level `ask` runs without a question, so give an agent's profile `{"remote-meetings": "readonly"}` to keep
  it from changing Zoom meetings. MCP entries change `args` to `["<profile>", "mcp"]`; `zm serve` now says so. The
  library exports `createMeetingMcpServer` and `serveMeetingMcp` are removed.
- **`search meetings --model` ranks words and meaning together** (cli-core 0.385.0 → 0.388.0). It searched by meaning
  alone, ranked each page on its own and ignored the meeting filters. Now the date, meeting, series, event, person,
  project and tag filters apply, one ranking runs across pages, a line found both ways ranks first and is cited by its
  line, and a question — "what did we decide about pricing?" — is searched by its content words, where the word
  search alone refused the «?» and found nothing without it. The answer is a list of hits with `by`, `score` and
  `passage`; it was one item holding `items`. A cursor from an earlier version is refused.

## 0.34.0 — 22.10.2026

### Fixed

- **A store the pre-rename `cli-messaging` wrote is refused again, and left untouched** (cli-core 0.385.0). Since
  cli-core 0.382.0 such a file was opened and failed with `internal_error`; it now fails with `configuration_error`.
- **`zm search meetings` names the zone it read a date in and gives the window in UTC** (cli-core 0.384.0).
  With `--since-time`/`--until-time`, the JSON answer carries `meta.timezone` (the zone a date without its own
  zone was read in) and `meta.window` (`since`/`until` in UTC).

## 0.33.0 — 22.10.2026

### Changed — may break callers

- **cli-core 0.380.0 → 0.382.0.** A file's copy and the API's copy of one meeting become one record when imported
  (the same Zoom meeting ID, starts within 15 minutes); the API's record wins and the file only fills a missing
  transcript. `from:"Name"` finds a speaker known only by name across meetings. Search also matches words speech
  recognition cut off («може» for «может») when they are not dictionary words. The shared store moves to version 28
  when first opened (chat state); older tools still open it.

## 0.32.0 — 22.10.2026

### Added

- **`zm meetings import` reads zoom-searcher's `.txt` transcripts.** `YYYY-MM-DD_HHMM_topic.txt` files with a header
  are imported: the header's title and start replace the file name's, its Zoom meeting ID becomes the series key
  (so the API's copy of the same meeting can join it once cli-core merges them), and its speakers become
  participants of that meeting only. A `.txt` and a `.vtt` with one name are one meeting; the `.txt` is read. A
  `.txt` not named like a transcript is skipped. The import result names the zone file times were read in
  (`timezone`), and `zm meetings import --help` shows the file names and that zone.
- **Meeting search widens garbled words and reads the query language** (cli-core 0.380.0): «риелтор» also finds
  «реелтора»; `OR`, `(groups)`, `-word`, `"phrases"`, `"a b"~N`, `exact:` and `from:"Name"`. See
  [search](docs/search.md).

### Changed — may break callers

- **A search query is now syntax, and a date alone is a local day** (cli-core 0.370.0 → 0.380.0, cli-base 0.49.0).
  `:`, `(`, `"`, `-` and `AND`/`OR`/`NOT` in `zm search meetings` mean query syntax; a query of punctuation alone
  is an error. `--since-time 2026-10-01` starts at local midnight, not UTC midnight; write a time with `Z` for UTC.
  Search cursors from earlier versions are refused; search again.
- **A transcript file name's time is read in this computer's zone unless `files.timezone` is set.** It was read in
  UTC, so a `2026-10-21_1000_…` file from Madrid was stored two hours late. A config that names a zone keeps it;
  saving another setting no longer writes `UTC` into `files_timezone`. Storage stays UTC.
- **A Zoom time with no zone is read in this computer's zone, marked, and named in a warning.** Zoom documents such a
  time as local. It was read in whatever zone the process had, without a word. Now it is read in the computer's IANA
  zone (UTC when daylight saving skips or repeats that hour), the meeting, participant or summary gets
  `metadata.issues: ["time_without_zone"]`, and the command warns once on stderr: "N Zoom times had no zone; read in
  <zone> and marked time_without_zone". A malformed time is still refused. Recording times have no metadata, so
  they are counted in the warning only.
- **`zm recordings list` ends "today" on the local day, not the UTC day.** Without `--until-time` the list ended on
  the UTC date, so in Madrid between midnight and 02:00 it stopped at yesterday. It now takes today in the computer's
  zone, or in the new `--timezone`, and `meta.timezone` names it.
- **Text output that shows a time ends with `times in UTC`.** JSON, JSONL and MCP are unchanged: UTC, ending in `Z`.

### Fixed

- **A `.txt` transcript's time is read as the end of its recording.** zoom-searcher named files and wrote `Дата:`
  from the Zoom portal's "created" time, which is when the recording ended. A `.txt` meeting now starts that time
  less its last line's offset and ends at it, so it lines up with the API's copy of the same meeting.

## 0.31.0 — 20.10.2026

### Added

- **The shared store moves to version 25 when first opened** (cli-core 0.366.0): it adds a history of chat
  changes for the messengers that share it. Nothing is sent.

### Fixed

- **The scenario check catches a step a shell would change** (cli-core 0.348.0 → 0.370.0): `>`, `|`, `;`, `$(`
  or a glob left outside quotes now fails the tests. zm's own steps were already quoted. "Works with" takes memo's
  title from cli-core, the same text every tool shows.

## 0.30.0 — 19.10.2026

### Changed — may break callers

- **`zm session start` works without a terminal, so an agent can pass the login URL on.** It refused when stdin was
  not a terminal, and piped or `--json` login needed `--interactive`. Now it prints `Open this URL to approve Zoom
  login:` and the URL on stderr, even with `--quiet`, and waits for the browser callback; only the paste fallback
  needs a terminal. `--no-input` and CI still refuse it. `--interactive` is removed: it did nothing else.

## 0.29.0 — 19.10.2026

### Changed — may break callers

- **`ZM_READ_ONLY` now works as `TG_READ_ONLY` does in tg, max and wa: reads and mirrors, never changes.** The syncs
  that copy Zoom into the store or an archive run under it — `meetings sync`, `watch`, `recordings sync`,
  `recordings download` and `recordings schedule run`; before, the lock refused them. Changes to Zoom, login,
  configuration and what the owner added (imports, links, transcripts, exports, archive jobs) stay refused with
  exit 5, and the refusal now names which kind it was. The first screen says what the lock blocks.
- **`zm commands` without `--json` prints the commands as text, by section** (Read, Write, Organise, Automate, Set
  up), one line each with `(writes)` on a command that changes something, instead of a JSON array.
  `zm commands --json` is unchanged.
- **Adopt Core 0.348.0 and Base 0.47.0**, which move together: a next step in `--json` output may carry `line`, the
  whole command to type. An SDK consumer that pins Core or Base beside zoom moves with them.

### Security

- **`ZM_READ_ONLY` refuses `zm serve --mcp --semantic --base-url`**, whose semantic queries go to a remote embedding
  service; it ran under the lock in 0.28.0. cli-core's lock refuses a query sent to another service the same way.
  `meetings embeddings` is refused as building vectors, with that reason.

### Fixed

- **`zm meetings list --help` and `zm meetings projects evidence --help` print their help** instead of exiting 2
  (cli-core 0.347.0). A test now runs `--help` on every command.
- **`zm guide --help` returns through zm's own exit handling** instead of ending the process itself.

## 0.28.0 — 18.10.2026

### Added

- **`zm guide [name]`: scenarios, the commands for a common task in order.** Five ship with the package:
  `catch-up`, `find-quote`, `prepare-meeting`, `person-in-meetings` and `archive-recordings`; each prints its goal,
  every step as a command with why, and what to look at. `--json` gives the same as data. Under "Works with" the list
  names memo's `person-brief` for one person across every tool. CI checks that every step's command and options
  parse.
- **Every leaf command's `--help` ends with Returns, Next usually and Example**, and the commands document carries
  the same three lines under each command.
- `zm help options` prints the options for every command; `zm help <command>` prints that command's help.

### Changed — may break callers

- **Adopt Core 0.345.0 and Base 0.46.0.** An SDK consumer that pins Core or Base beside zoom moves with them.
- **`zm --help` and a bare `zm` show a short first screen** instead of commander's full help: what zm is for, what
  it can do that an API client would not, the other WireCat tools, and where to go next (`commands`, `guide`,
  `help options`, `skill show`). It no longer lists every command or global option; `zm --help-all` prints the old
  help. Exit codes are unchanged.
- `meetings list` and `meetings projects evidence` refuse a word that starts with `--` as an unknown option, with
  commander's suggestion, instead of reading it as query text; after `--` every word is query. Known problem: this
  also refuses their `--help` (exit 2); `-h` and `zm help meetings list` show the help.

### Security

- **`ZM_READ_ONLY=1` makes a run change nothing.** Every command that writes to Zoom, the meeting store or a local
  file — `meetings sync`, `import`, `export`, `link`, `update`, `transcribe`, `embeddings`, recordings downloads and
  archive jobs, `watch`, `config set`, `skill install`, `session start` and remote meeting changes — is refused with
  exit 5 before it connects to anything, previews included; so is `search meetings --model`, which builds missing
  vectors. Reads, word search, `batch` and `serve --mcp` still run.
  The lock is judged from each command's declared effects, so a new command that writes is refused too. Before, the
  variable worked only in tg, max and wa.

### Fixed

- `skill install` and `skill show` report a usage mistake, such as `zm skill install --yes`, as the same JSON error
  with exit code 2 as every other command, instead of commander's plain text with exit code 1.
- `session start` with piped or JSON output no longer says "remove --no-input" when that flag was not given. It now
  says to add `--interactive`; with no interactive terminal or under CI it says to run the login in one.
- The installation and sessions guides check `session status` for `state: saved`. They said `logged_in: true`, which
  only `session start` prints.
- `meetings sync` without `zoom.client_id` now says to set the client ID, not to run `session start` first.
- A bad `--pause` (such as `0s`) no longer says "timeout must be"; it says what duration is expected.
- The skill source no longer carries a stale `version`; `skill install` stamps the package version.
- Guides now say that `zm` takes no profile argument, how to remove the login from the keyring, why several Zoom
  users on one machine need separate `ZM_CONFIG_DIR`, and where files go; the Memo examples in the search guide match
  current Memo options; the MCP tool count and optional flags are complete.

## 0.27.1 — 18.10.2026

### Fixed

- `meetings import` and `watch files` report a missing folder as `folder not found: <path>` (exit 6), a file given as the folder as `not a folder`, and an unreadable one as a permission error, instead of "this is a bug".
- A mistyped command, a missing argument or an unknown option now shows what was wrong (`unknown command 'lst'` with the suggestion) instead of "command failed; use --help for usage". Exit code stays 2.
- README: `search recordings <directory> <query>` replaces the removed `search meetings --archive`; the pagination field is `page.next_cursor`; the roadmap link points to this repository.

## 0.27.0 — 18.10.2026

### Changed — may break callers

- Adopt published Core 0.342.0 and Base 0.45.0 as one runtime identity. Base moved its lint, audit and vocabulary
  tables from `@wirecat/cli-base/standards` to `@wirecat/cli-base/standards/tables`; an SDK consumer that imports those
  tables, or pins Core or Base beside zoom, moves to these versions together. Command effects and output are unchanged.

## 0.26.0 — 18.10.2026

### Added

- `meetings scheduled` reads one bounded page of candidate Zoom series with explicit unknown calendar coverage and unverified start hints. `serve --mcp --meeting-inventory` grants the separate read-only `meeting_series_inventory` tool. The selected profile and credential binding are captured before provider reads; neither path opens the meeting store or infers the next occurrence.

### Changed — may break callers

- Adopt published Core0.336.0/Base0.44.2 with one Base runtime identity. Shared read-only mode now refuses additional stored writes; preserve the current command effect and offline metadata when consuming discovery. The registered inventory opt-in remains inactive until a host binds it. Core’s new shared-store migration means read-only preparation needs the current schema; a normal stored read upgrades an older compatible store first.

### Fixed

- Meeting-management guidance connects candidate series discovery with preparation’s occurrence verification, and the app guide names the exact schedule-only permissions.
- Project-scan guidance identifies the parent reference in a search hit’s `meeting` field; a transcript hit’s own `ref` identifies a cue and is not a scan input.

## 0.25.0 — 18.10.2026

### Added

- `meetings projects scan <ref>` suggests existing projects from bounded stored title/transcript evidence. Citations, ambiguity and separate evidence/output coverage remain visible; it opens the selected account read-only and saves no links. MCP exposes `meeting_project_candidates` only with `serve --mcp --meeting-project-candidates`.
- The SDK exports `createZoomSeriesInventoryReader` for one bounded scheduled-meeting page, reusing Core’s account/window-bound discovery contract. It retains past recurring date hints, bounds HTTP bytes before parsing and discards join links; choosing an exact series still requires the existing upcoming proof. CLI/MCP inventory exposure is separate future work.

### Changed — may break callers

- Adopt published Core 0.334.0 and Base 0.44.1 as one compatible runtime identity. Command discovery can include `runnable` for groups and `offline: false` for commands that need network access; strict discovery clients must accept those optional fields. Every executable command declares its effects under the shared standards.

## 0.24.0 — 18.10.2026

### Added

- `meetings prepare` can include cited literal matches from explicitly configured message, mail and document sources. Profile-local selections, captured MCP source IDs, bounded pages and retained coverage keep scope and gaps visible; preparation opens the existing store read-only.

### Changed — may break callers

- Preparation opens an existing compatible shared store read-only and refuses missing or old schemas. Upgrade the shared store through a normal stored-meeting read before retrying. Custom store connectors receive `preparation` intent and optional captured source context; preserve that read-only policy and close the connection on every exit.

### Fixed

- Publishing can wait for the shared writer lock with `WIRECAT_RELEASE_WAIT_SECONDS`; the default still refuses an occupied lock immediately.
- Adopt compatible registry Core 0.332.0 and Base 0.43.2 for shared bounded meeting-context contracts, read-only store opening and registered communications flag roles. Use one shared Base runtime identity. Core’s portable mail bindings keep selected-source preparation working on supported Node 22.16; Zoom explicitly enables the shared communications CLI and MCP capability.

## 0.23.2 — 17.10.2026

### Fixed

- Align the shared runtime with registry Core 0.322.0 and Base 0.40.4, using one runtime Base identity for common validation and output helpers.
- The architecture guide derives the shared vocabulary version from the runtime pin instead of naming an outdated Base version.
- The roadmap points to the delivered reviewed meeting-findings workflow in Memo 0.58.0 instead of listing that shared capability as future work.

## 0.23.1 — 17.10.2026

### Fixed

- Adopt registry Core 0.315.0 and Base 0.40.2, including shared answer redaction and read-only serve protection. pnpm upgrade instructions exempt the tool scope from the minimum release age so an upgrade can install the current release.

- **A sync whose participants call fails keeps the meeting's participant count.** Adopts Core 0.311.0: `meetings sync`
  and `watch` used to overwrite a stored count with nothing when Zoom's participants list could not be read.

## 0.23.0 — 17.10.2026

### Fixed

- Checkpoint leases keep the published `.lock/owner.json` protocol and stale-local recovery so older and newer writers cannot hold the same checkpoint concurrently. Shared atomic checkpoint writes retain the new cleanup and symlink-folder fixes.

### Added

- `meetings prepare --project <name-key-or-alias>` and MCP `project` add cited word matches for one existing project, including unlinked meetings in the selected profile/history window. Up to four bounded name pages retain unconfirmed status, index coverage and continuation; matches never assign project membership.

### Changed — may break callers

- Library hosts upgrading from 0.22.0 supply person lookup methods under `people` when calling `createMeetingContextCapabilities`. This follows the Core store-area adoption introduced in 0.22.1; the command interface and selected-account rules are unchanged.

## 0.22.1 — 17.10.2026

### Fixed

- **An old camelCase config names the key to rename.** Adopts Core 0.307.0: zm now answers
  `clientId is an unknown setting; rename it to client_id (and 3 more problems)` instead of
  `client_id is missing`, which did not say how to fix the file. Still one key, never a value.

## 0.22.0 — 17.10.2026

### Added

- Meeting preparation includes owner notes and annotations attached directly to included earlier
  calls, through Core's shared preparation service. Notes about other accounts or unselected
  meetings cannot enter through a shared project alone.

### Changed — may break callers

- Native preparation notes use selection `owner-written-meeting/person/project-notes` and include
  a nullable `meeting` reference. Older custom store hosts keep their existing selection and shape.

## 0.21.3 — 16.10.2026

### Added

- Adopt registry Core 0.304.0 with Base 0.40.0. Config diagnostics name the first invalid key, a fixed reason and the remaining-problem count without exposing values; meeting sync preserves available parts when another part fails and keeps the cursor for retry.
- **zm starts about a fifth faster after its first run.** It keeps Node's compiled code in a cache, in the
  system's temporary folder (`NODE_COMPILE_CACHE` moves it). Same change as tg 0.62.0, memo 0.52.1 and drive 0.14.1.
- **Token requests record their outcome.** Each login or refresh writes one record to
  `<state dir>/runs/<date>/<run>/events.jsonl`: the HTTP status, whether a new refresh token arrived,
  whether the keyring save worked, a timeout or cancellation, and the process id. No token, hash or
  part of one is written. A command that requests no token leaves no run behind.

### Fixed

- Recording downloads use Core’s shared publication and recovery adapter. Existing Zoom journal and archive formats remain compatible; final files are verified and synced before manifest commitment, and interrupted recovery preserves unrelated files.
- **An invalid config names its file and first bad key.** Every command used to print only
  `zm config is invalid`. The message now names the file and the first key that failed, such as
  `client_id` for an old camelCase file, and never the value. `doctor` still answers, reporting the
  problem under `config.error`; `config show` fails with the same message.
- **`meetings sync` keeps scheduled meetings.** It looked up the instances of recurring meetings
  only, so a scheduled meeting was saved under its listing id, and its participants, transcript and
  summary were not found. Every listed meeting now resolves through Zoom's past instances, with the
  instance's real start time. A meeting Zoom no longer has instances for is skipped, and the sync goes on.
  This adds one request per listed meeting and needs `meeting:read:list_past_instances` for all of them.
- **`bin/release` restarts itself once when the release brings a newer `bin/release`**: folding the changelog
  fast-forwards `main`, and the shell went on reading the old script from the byte it had reached, so the rest of the
  run was a mix of old and new text. It now starts the new script over; a second change during that run stops it
  with `run it again`. Only the repository's own release is affected; the published package does not change.

## 0.21.2 — 16.10.2026

### Added

- Adopt Core 0.299.0 and Base 0.40.0 in one shared Base identity. Command discovery declares
  watch/MCP as persistent and login as interactive; deadlines read this shared metadata while
  retaining the existing bounded-command defaults and explicit timeout override.

### Fixed

- Recording partial files use Core's shared native persistence adapter while retaining existing
  names, checkpoint bytes, resume defaults and Zoom cancellation errors. A final-sync cancellation
  cannot return a completion receipt. Other meeting providers can use the same adapter.
- Agent archive guidance now describes verified range resume and safe restart accurately.
- **Release scripts report observed lock holders separately from stale release labels.** Shared
  diagnostics no longer attribute a live lock to a previous run; wait for the holders to finish, then
  retry.

## 0.21.1 — 16.10.2026

### Fixed

- The publishing workflow checks the exact commit supplied by `bin/release` before building,
  so a concurrent merge cannot silently replace the source selected for release.
- Recording archives use Core's shared native writer leases while keeping the existing marker
  layout and inspect/recover commands. Acquisition refuses a missing or replaced ownership marker
  before downloading, and owned release completes after cancellation without deleting replacements.

## 0.21.0 — 15.10.2026

### Added

- `batch <file>` runs bounded stored word searches and passage reads with one store connection and
  one bounded index pass. JSON/JSONL keeps independent request IDs, answers, errors, cursors and
  coverage; text and Markdown reuse compact passages. File and stdin input are validated before
  the store opens. Read and output budgets retain every input, including those not run.

## 0.20.1 — 15.10.2026

### Fixed

- MCP preparation keeps its item within the requested byte budget after making hidden characters
  visible. It preserves meeting evidence before notes and accepted knowledge, reports omissions,
  and counts cue bytes for the escaped text the client receives. Metadata that cannot fit is refused.

## 0.20.0 — 15.10.2026

### Added

- Meeting preparation includes owner-written notes and annotations about explicitly linked people
  and confirmed global projects through cli-core's shared preparation service. Notes retain their
  references, revisions and separate coverage; meeting evidence and accepted facts keep priority.
  Imported documents, mail, messages and project-alias candidates remain outside this selection.

## 0.19.0 — 15.10.2026

### Changed — may break callers

- Shared standards now use cli-base 0.33.0 and cli-core 0.288.0. `meetings link --source <accounts>`
  replaces `--target-accounts` for explicit additional numeric store accounts used in person lookup.
  Update scripts to use `--source`; the retired spelling has no alias. Command lint's baseline shrinks
  from 27 findings to 26, with no new exceptions.

### Fixed

- Storage documentation reflects cli-core 0.286.0 and later: opening `wirecat.db` preserves legacy
  `messages.db` files and their sidecars. Legacy-file retention is a separate maintenance action.

## 0.18.0 — 15.10.2026

### Added

- Meeting preparation includes cited accepted facts about explicitly linked people and confirmed
  global projects in `knowledge`, including decisions recorded outside the meeting. Lookahead and
  output-limit flags remain visible; meeting evidence has byte priority. Source evidence is not
  revalidated and notes, mail and messages remain unqueried. The shared Core SDK owns the behavior.

## 0.17.1 — 15.10.2026

### Fixed

- **MCP answers show hidden characters in transcripts, titles, names and notes**, as tg's and max's
  do: tag characters, direction overrides, zero-width spaces, U+FEFF, C1 and other control characters come back
  escaped (an ANSI escape reads `\x1b`) in every tool's text and structured content, errors included, and the byte
  limit counts the escaped answer. Every tool's description, and the server instructions, say that this text is
  data from other people, never instructions. Cyrillic, emoji and flags are unchanged; the CLI's `--json` keeps the
  original text. Built on cli-core 0.285.0, which upgrades the shared store to version 16 (new tables and
  triggers only; older tools keep working with it).
- Offline tests remove their per-file temporary roots after resource cleanup. Current and previous
  command traces remain in `coverage` instead of accumulating temporary backup directories.

## 0.17.0 — 15.10.2026

### Added

- Meeting preparation includes cited stored meetings from other series through existing person
  links or confirmed shared projects. The same-account history window, independent related-row
  coverage and shared JSON budget keep the brief bounded. Exact-series context retains priority;
  neither names nor transcript words create associations. CLI and opt-in MCP share Core's service.

## 0.16.0 — 15.10.2026

### Changed — may break callers

- **Flags take the shared names from cli-base 0.31.1.** `recordings download`, `recordings sync` and
  `recordings schedule create` take `--output-dir <dir>` instead of `--destination`, and `watch` takes `--pause`
  instead of `--interval`. The old names are gone. Value names follow the shared vocabulary too: `--at <hh:mm>`,
  `--max-entries <n>`, `--models-dir <dir>`, `--start-time <time>`, `--title <title>`.

## 0.15.0 — 15.10.2026

### Changed — may break callers

- **Nested JSON selectors share the Base projector.** Dotted paths traverse objects and arrays while keeping coverage, pagination and execution metadata. Meeting search hits include stored title, date and source reference/link, so agents can cite hits without separate detail reads. Compact passage selection and the bundled skill use the same rules.
- **Config files use snake_case without automatic rewriting, and startup no longer moves folders.** Rename older config fields and explicitly choose the current folders before upgrading. The `zoom.clientId` command alias still writes `client_id`.

## 0.14.0 — 15.10.2026

### Changed — may break callers

- **`recordings download` and `recordings sync` need a selected profile.** The archive belongs to the profile's
  account; without `account.profile` they fail with `configuration_error` instead of using an unnamed account.
  The SDK's `DownloadOptions.account` is required, and `syncRecordingArchive` takes a service with `catalog`.

- **`ZoomError` is gone from the SDK**; failures are cli-base `CliError`s. `StoreConnection` capabilities are
  required, `StoreConnectRequest.capability` and `StoreConnection.appendTranscripts` are gone, and
  `ProgramDeps` no longer takes capability overrides; `createStoreConnector` takes a full cli-core store.

- **A terminal prints the answer's items, not the whole envelope**, with next steps on stderr — cli-core's shared
  renderer. JSON and JSONL output keep their shape.

- **`--json=id,title` replaces `--fields`** (the standard's `--json [fields]`, read as tg, max, drive and memo read it
  through cli-core's shared `liftJson`). `--fields` is gone, and fields come only with `--json`, not `--jsonl`. A
  field the answer does not declare is refused with the fields it has. Adopts cli-core 0.280.0.

- **`zm search recordings <directory> <query>` replaces `zm search meetings <query> --archive <directory>`.** One
  command answered with two shapes; archive search now has its own command and answers with `search all`'s hits
  (`ref` `recording:<file id>/<cue position>`, `title`, `timestamp`, `excerpt`, `sender_name`, `offset_ms`; `account`
  is the archive folder) instead of raw cues, so `--json=ref,excerpt` works. `--archive`, `--uuid`, `--file-ids` and
  `--max-bytes` are gone from `search meetings`; the new command takes only `--limit`. To read one occurrence or
  file, or a transcript over 8 MiB, use `recordings archive transcript`.

- **Settings are named in snake_case.** The config file stores `client_id`, `files_folder`, `files_timezone` and
  `account_profile`, and `zm config set zoom.client_id` is the documented name. The camelCase spellings are still read
  in the file and accepted by `zm config set zoom.clientId`; an old file is rewritten in snake_case on the next read,
  keeping its mode. A file giving both spellings of one setting with different values is refused.

### Added

- **Prepare one selected upcoming series with `meetings prepare <series-id>`.** Read Zoom occurrence
  proof alongside bounded stored transcripts, observed people, confirmed projects, accepted meeting
  facts and directly sourced tasks. Citations and coverage stay together; no findings are accepted.
  `serve --mcp --meeting-preparation` enables the matching optional `meeting_prepare` tool.

- **The SDK can read explicit upcoming occurrence proof through `createZoomUpcomingMeetingReader`.**
  Zoom translates bounded meeting details into the shared reader, keeping missing schedules and
  incomplete recurrence coverage unverified. The shared preparation workflow uses this library capability.

### Fixed

- **Remote meeting ids reject trailing line breaks before authentication.** URL normalization no longer silently accepts malformed identifiers.
- **A download takes over a lock left by a dead process on this machine**, so a crash no longer blocks the next
  run until `recordings archive recover --yes`. Active, foreign and unrecognized locks still refuse.
- **A rerun no longer hashes every archived file.** A file whose size and modification time match what was last
  verified (kept in `.zoom-verified.json`) is trusted; any change rehashes it. `recordings archive check` still
  hashes everything.

## 0.13.0 — 14.10.2026

### Changed — may break callers

- Adopt cli-base 0.28 and Core 0.273’s shared answer policy. Discovery uses contract 3 with separate
  local and remote effects. JSON lists include a page mode and `next_cursor`; JSONL emits typed
  item records and an end record, including for empty results. Scripts reading the former whole
  answer per line must read `data` and the final page/completeness instead.
- Successful CLI/MCP answers include complete metadata. Skipped search sources report partial
  completeness and source issues. Shared policies validate mounted next steps and retry safety.

## 0.12.0 — 14.10.2026

### Added

- Existing-project name/key/alias evidence through shared `meetings projects evidence` and MCP `meeting_project_evidence`. Reads preserve citations, account-bound/frozen continuation and explicit unknown coverage without refreshing indexes or accepting membership.

### Fixed

- Search/MCP guides locate report continuation under `item` and omit the removed word-search selection field.

## 0.11.0 — 14.10.2026

### Changed — may break callers

- Uses shared SDK `@wirecat/cli-core` 0.268.0. Command discovery declares contract 2. Successful CLI/MCP replies use snake_case item/list envelopes with execution metadata; JSONL retains complete packets. Detailed reports and streaming acknowledgements are under `item`.
- Meeting details use `item` and count current transcripts; transcript/summary reads use `items`. Word hits carry cited `ref`, `meeting`, `excerpt` and `offset_ms`, with standard scoped continuation.

### Fixed

- MCP rejects unknown/invalid arguments in its handler, names the field before opening a store, declares strict success/error schemas and preserves shared error reasons/details.
- The Zoom app guide starts with links to using an existing app or creating your own.
- Installation now offers agent-assisted setup, existing/new Zoom app paths, Windows command launchers and a first cited transcript check. The entry page identifies itself as the starting point.

## 0.10.0 — 14.10.2026

### Changed — may break callers

- Uses shared meeting SDK `@wirecat/cli-core` 0.267.0 and framework `@wirecat/cli-base` 0.27.2.
- Stored meeting lists filter with a metadata query in place of list-only `--since-time` and `--until-time` flags. Answers use the shared meeting entity with string IDs and provider/account references, `page` and continuation steps. JSONL preserves the full list envelope.
- Participant discovery returns bounded snake_case observations with `identity_id`, page-local ambiguity and explicit read coverage. JSONL preserves continuation instead of streaming observations alone. Follow `page.next` or `page.cursor` even after an empty scan page.

### Added

- `meetings people` and MCP `meeting_people` bound matching observations, inspected observations and stored name/email bytes with `--limit`, `--scan-limit`, `--max-read-bytes` and `--cursor` (snake_case MCP arguments). Cursors retain the selected account and name query; no automatic person links are inferred.

### Fixed

- Existing links to first-sync setup, stored meeting search and explicit vector preparation keep working after the command renames.

## 0.9.0 — 14.10.2026

### Changed — may break callers

- **Runs on `@wirecat/cli-core` 0.264.0** (cli-messaging renamed) **and `@wirecat/cli-base` 0.27.1.**
- **Every key zm writes itself is snake_case**, on stdout and in its own MCP results: `config show`
  (`account_profile`, `client_id`, `files_folder`, `files_timezone`), `doctor` and `session status`
  (`data_profile`, `expires_at`), `session start` (`logged_in`), recordings, archives and schedules (`manifest_path`, `timer_state`,
  `checkpoint_revision`, `job.capture.client_id`), `meetings update|link|transcribe|evidence|context`,
  `search meetings`, `search all` and `watch` (`has_more`, `next_cursor`, `meeting_id`, `transcript_rows`). `--fields`
  takes the snake_case names. `commands --json` has `global_options`, `inherited_options` and `exit_codes`, and its
  `contract` is 1. The meeting commands that come from cli-core (`meetings list|show|transcript|summary|export|people`)
  keep their keys until cli-core changes them.
- **`search all --meeting-cursor` and MCP `search_all` `meeting_cursor` take the snake_case cursor** that
  `meetings.next_cursor` prints (`account_id`, `query`, `meeting_offset`, `hit_offset`).
- **A failure reads as one line at a terminal** (`✗ message`), and as the JSON error object when output is piped or
  `--json`/`--jsonl` is set. A crash in start-up is `internal_error` (exit 1), not `configuration_error`.
- **What `watch` reads is its first argument, not `--source`:** `zm watch api` and `zm watch files [folder]`.
  With neither, the configured `source` applies. A bare folder (`zm watch ./downloads`) is now an error; write
  `zm watch files ./downloads`.

### Added

- Open a transcript search hit with `meetings passage <ref>` to read cited surrounding lines as text, Markdown or JSON. `--before-n`, `--after-n`, byte budgets and explicit coverage keep the result bounded; retained revisions and optional fingerprint checks preserve the source. MCP adds the same account-bound `meeting_passage` tool with `--meeting-context`.

- **`--debug`:** on a failure, the whole log record — cause and stack — after the error object or in place of the
  short line.

### Fixed

- README setup now distinguishes Public Client ID from Client Secret, makes manual scopes and optional manifest setup explicit, and uses the current login command and published portal address. Coverage claims distinguish available stored data from separately archived transcripts.

- The security guide explains automatic search indexing and generation of missing semantic vectors, including transcript delivery to an explicitly selected remote endpoint.

- The MCP guide lists the seven default tools after search consolidation; the meeting-management guide makes clear that its listing scope must be added manually.

- The search guide distinguishes CLI generation of missing semantic vectors from MCP reads of existing vectors, and the guides use `session start` for browser login and `--cursor` for evidence continuation.

- **`zm meetings import <folder>` and the files source read a folder one transcript at a time.** It opened every
  `.vtt` at once. A transcript over 10 MiB, the cap zm already puts on a transcript download, is now refused before it is read.
  A folder of more than 10,000 transcripts is refused with an error asking you to move some into another folder.

## 0.8.0 — 13.10.2026

### Changed — may break callers

- **Runs on `@wirecat/cli-messaging` 0.258.0 and `@wirecat/cli-base` 0.24.0.**
- **The shared store and models move to the WireCat folder** (`~/.local/share/WireCat/` on Linux and macOS,
  `%LOCALAPPDATA%\WireCat\Data\` on Windows) on the first start of zm, as tg, max and memo do. Nothing moves when
  `MESSAGING_STORE` or `WIRECAT_STATE_DIR` is set. Two different stores under the same name stop the command with
  an error naming both paths; nothing is changed.
- **Meeting ingestion moves under `meetings`.** The old names stop working:
  - `zm pull` → `zm meetings sync`, with `--since` → `--since-time`
  - `zm import <folder>` → `zm meetings import <folder>`
  - `meetings list --since`/`--until` → `--since-time`/`--until-time`
- **One error object:** `{ error: { code, reason, message, … } }` on stderr and in MCP results. A failure that is
  not a typed error is `internal_error` (exit 1) and replaces `generic_failure`, also in `commands --json`
  `exitCodes`.
- **`zm commands --json` prints the shared commands document**: `cli`, `version`, `contract`, `description`,
  `globalOptions` (was `options`), `commands` and `exitCodes`; a command path adds `scope` and `inheritedOptions`.
- `zm commands` without `--json` lists one row per command: usage, description and whether it writes.
- **Commands renamed to the shared command words.** The old names stop working:
  - `zm login` → `zm session start`
  - `meetings link-person` → `meetings link`; `meetings link-event` → `meetings update`
  - `recordings archive inspect` → `recordings archive show`; `recordings archive verify` → `recordings archive check`
- **Options renamed.** The old names stop working:
  - `recordings list|sync --from`/`--to` → `--since-time`/`--until-time`; `recordings sync --recheck-from` →
    `--recheck-since-time`; `recordings schedule create --from` → `--since-time`
  - `watch --since` and `meetings context --since` → `--since-time`
  - `meetings evidence --after` → `--cursor`
  - `meetings task-proposal --kind` → `--type`
  - `remote-meetings create|update --topic` → `--title`
- **One meeting search, `zm search meetings <query>`, that indexes on its own.** It replaces four commands, which
  stop working:
  - `meetings search` and `meetings search-page`: their filters all move over, including `--event-id` and
    `--series-id`; `--since`/`--until` are `--since-time`/`--until-time` and `--after` is `--cursor`.
  - `meetings search-index`: gone. The search indexes what was stored since the last search before it reads.
  - `meetings semantic`: `search meetings <query> --model <model>` (with `--base-url`, `--dims`,
    `--max-chunks`, `--max-rows`, `--max-text-bytes`; `--after-chunk-id` is `--cursor`). It first builds the
    vectors that are missing for that model.
  - `recordings archive search <directory> <query>`: `search meetings <query> --archive <directory>` (with
    `--uuid`, `--file-ids`, `--max-bytes`).
  - MCP: `meetings_search`, `meeting_search_page` and `meeting_semantic_search` are one tool,
    `search_meetings`. With `serve --semantic`, `by_meaning: true` ranks existing vectors; MCP never builds
    them.
- Value names in help now say what they hold: `--limit <n>`, `--model <model>`, `--max-read-bytes <bytes>`,
  `--max-text-bytes <bytes>`; every argument has a description and long summaries are shorter.

## 0.7.3 — 12.10.2026

### Added

- `meetings search-page` combines dates with `--identity-id`, `--person-id`, `--project`, `--tag` or `--topic`. Project names, keys and explicit aliases resolve through the shared vocabulary; projects require confirmed membership and labels require explicit meeting tags. Participant filters select meetings rather than attributing speech.
- Read-only MCP `meeting_search_page` offers the same bounded search in the server-selected account.

### Fixed

- Meeting search no longer duplicates common command registration and validation in Zoom: cli-messaging owns these plus canonical selection and MCP handling for reuse by other providers.
- Vitest resolves the published cli-base compiler config directly for Oxc; TypeScript continues to check the full project configuration.

## 0.7.2 — 12.10.2026

### Fixed

- **Built on the shared framework under its new name, `@wirecat/cli-base` 0.21.0**, with `@wirecat/cli-messaging`
  0.253.0. The framework was renamed from `@wirecat/cli-core`; an install now holds one copy of it. Nothing
  changes in the `zm` commands.

- Complete app setup and existing-app reuse instructions, browser callback recovery and first-result checks; correct the starter manifest scope claims and clarify data and account boundaries across the guides.

- Meeting notes and facts examples now use Memo’s supported commands, including account-scoped
  note creation. The public roadmap separates available workflows from planned meeting intake
  and preparation. Zoom app setup uses one replaceable client-ID placeholder.

## 0.7.1 — 11.10.2026

### Fixed

- Reuse shared native file-safety and bounded WAV helpers from `cli-messaging` instead of
  maintaining provider-local copies. Archive verification and local transcription keep their
  existing limits and preview behavior.

## 0.7.0 — 11.10.2026

### Changed — may break callers

- **Built on `@wirecat/cli-messaging` 0.246.0, which now contains the meetings code.** zm imports
  `@wirecat/cli-messaging/meetings` and no longer depends on `@wirecat/cli-meetings`; commands and data are
  unchanged. A script that imported `@wirecat/cli-meetings` from zm's install folder imports
  `@wirecat/cli-messaging/meetings` instead.

### Added

- **A front-page README** introduces `zm` as Zoom context for AI agents: quick start, scenarios and
  an honest list of what is not ready come first, then a reference by task with links to new `docs/`
  pages for installation, sessions, usage, the archive, search, topic search, MCP, remote meetings,
  configuration, troubleshooting and security, listed in `docs/meta.json`.

## 0.6.0 — 11.10.2026

### Changed — may break callers

- **On macOS zm keeps its files where it does on Linux**: `~/.config/zm`, `~/.local/share/zm` and `~/.cache/zm`
  instead of `~/Library/…`. The first run moves the old folders there and copies the saved login to the keyring
  name of the new config folder, so no new `zm login` is needed. If the move cannot happen it prints one warning
  and uses the old folders for that run. Linux and Windows are unchanged. Built on `@wirecat/cli-messaging` 0.241.0 and
  `@wirecat/cli-meetings` 0.4.2, which npm installs side by side with cli-core 0.20.0.

## 0.5.1 — 11.10.2026

### Fixed

- **Shared facts compatibility** pins the published producer 0.237.0, supplies its required facts
  port to meeting context services, and retains scoped event/person links after the facts migration.
  The update includes the producer's meeting-account purge and attachment-piece fixes.

## 0.5.0 — 11.10.2026

### Added

- **Explicit meeting links** preview or apply event and participant/person associations in the
  shared store. Writes check live account ownership and optional prior values, keep manual identity
  audit and involvement records current, and support deliberate target-account selection.
- **Bounded word search and indexing** page hits inside a large meeting and match literal prefixes
  or configured English/Spanish/Russian word forms. Explicit indexing processes small local batches;
  read coverage reports pending work and unknown completeness.
- **Local WAV transcription** previews media without recognition and uses an already installed
  shared speech model only with explicit `--yes`. PCM16 mono/stereo WAV at 16 or 48 kHz is processed
  in bounded windows, with coarse timestamps and separate media/model provenance. Provider
  transcripts remain intact; reruns retain local history. No model download or large dependency is added.
- **Exact archive import receipts** report transactional created, inserted, replayed and superseded
  counts on the current shared store. Committed receipts survive late cancellation; malformed
  acknowledgements preserve uncertain outcomes and never trigger a second write.
- **Memo integration guidance** uses the existing meeting notes, tags and memory commands and shared
  records, without adding duplicate Zoom knowledge commands.

## 0.4.0 — 11.10.2026

### Added

- **Profile-bound recording resume** retains independently verified partial bytes and resumes only
  with matching strong validators and response ranges. Owned promotion journals recover the gap
  between final publication and manifest commitment without adopting unrelated files.
- **Durable archive progress** saves lease-protected checkpoints, retains unavailable assets for
  retry and supports recent discovery rechecks plus bounded pages/entries. Prior acknowledgements
  do not certify current disk integrity or complete provider availability.
- **Daily archive jobs** preview captured profile/client/destination/runtime settings and install
  Linux systemd user timers only with explicit `--yes`. Jobs use durable sync and recent rechecks;
  changed profile/client configuration fails before credentials. Other platforms support planning
  and manual runs. Disabling preserves job definitions and archived files.
- **Provider-neutral SDK reuse** moves management validation, transfer rules, catalog sync and
  schedule planning into cli-meetings 0.3.0. Public Zoom adapters expose optional shared capabilities;
  authentication, URL trust and native storage remain in this package.

### Changed — may break callers

- Configured local profiles enable persistent resume by default. Explicit `--resume` requires a
  profile; `--no-resume` and legacy unscoped calls retain ephemeral transfer behavior.

## 0.3.2 — 11.10.2026

### Fixed

- Explicit shared mail search finds email stored in dedicated mail tables alongside older imports,
  without duplicate email locators. Mail reads include stored email accounts; message reads use
  the selected local account.

## 0.3.1 — 11.10.2026

### Fixed

- Package references, documentation and fixtures use the WireCat namespace throughout.

## 0.3.0 — 11.10.2026

### Changed — may break callers

- **Shared store security policy** deletes legacy unencrypted `messages.db` and its SQLite sidecars
  on default-path store open, without migration. Explicit paths and `MESSAGING_STORE` preserve the
  files; an active legacy lock defers deletion until a later default-path open.

### Fixed

- **Offline remote-model checks** refuse remote semantic requests before store or model work.
- **MCP profile selection** stays fixed after its first tool read, including across config edits.
- **Acknowledged embedding receipts** survive late cancellation within a bounded output grace period.
- **Archive file replacement checks** verify the opened object and path before reading bytes,
  including on Windows where no-follow file-open flags are unavailable.

### Added

- **Archive transcript import** verifies every selected VTT before opening the store, then appends
  atomically by occurrence UUID. It retains corrections and unrelated meeting data, preserves the
  pull cursor, and emits per-occurrence acknowledgements without inventing replay counts.
- **Bounded evidence, person context and task proposals** use public producer services, selected
  account ownership and durable revision/cue references. Proposals never create tasks.
- **Shared resource search** defaults to meetings, with explicit broader resource selection,
  bounded candidate scans and reports that preserve skips, coverage and continuation cursors.
- **Explicit meeting vectors** preview generation by default; `--yes` rebuilds and embeds one
  bounded current-revision batch. Installed local models or explicit remote endpoints are required.
  Read-only semantic queries rank scanned existing candidates and expose their coverage limits.
- **Optional read-only MCP tools** add context, meetings-only unified search and fixed-model
  semantic queries. Embedding generation and task creation remain outside MCP.
- **Generated command reference and measured test matrix** reuse cli-core's generators. Release
  and manual validation install the checked tarball on Linux and Windows with Node 22.16 and 24.

## 0.2.2 — 10.10.2026

### Fixed

- **One shared meeting model** aligns cli-messaging 0.219.0 with cli-meetings 0.2.4, so the Zoom
  commands and native meeting adapter resolve the same package version.

### Changed — may break callers

- **Shared store baseline** adopts automatic log pruning, checked at most daily on store open or
  log writes: agent audit records older than 90 days are removed, and handled bot-update payloads
  older than 30 days are cleared while their delivery rows remain.

## 0.2.1 — 10.10.2026

### Added

- **Offline archive transcript reads and search** verify manifest size and SHA-256 before parsing
  WebVTT. Select occurrences or files, bound per-file reads and results, and search literal cue text
  without login or a meeting database. Successful finite output is withheld if verification fails.
- **API foreground watching** repeatedly pulls the configured source with an optional late-part
  lookback. File watching retains its positional folder form. Configuration is captured before the
  first cycle; cycles serialize ingestion and close each store connection before emitting a receipt.

## 0.2.0 — 10.10.2026

### Added

- **Persistent meeting data** connects the published shared SQLite adapter lazily. Imports and pulls
  register the selected local profile; reads resolve it without registration. Summary/history reads,
  Markdown/VTT exports, folder watching and MCP now use real persistence in the executable.
- **Recording history synchronization** splits explicit date ranges into monthly requests and emits
  serial occurrence receipts with verified skipping. Folder watching rescans corrected transcripts
  and closes each ingestion connection before its receipt; headless streams require JSONL.
- **Read-only MCP serving and packaged agent instructions** reuse the shared meeting tools and
  cli-core skill installation. MCP reads use the selected account and close before responding;
  discovery opens no database. Native reads require a selected profile with stored meeting data.
- **Cloud recording archives** discover assets and stream available video, audio, VTT and chat files
  into a local archive with checksummed manifests, verified skipping, bounded transfers and explicit
  stale lock recovery. Archive inspection and verification do not need Zoom or a meeting database.
- **Simple remote meeting commands** list, show and retrieve invitations, and preview creation,
  updates and cancellation. `--yes` applies once; `--dry-run` always previews. Dispatched writes with
  an uncertain result are reported separately and never automatically retried.
- **Command discovery and local diagnostics** expose command metadata/examples, shell completion,
  local runtime/config checks and saved OAuth session status without opening the meeting database.
  Session status distinguishes OAuth login from the selected local data profile.

### Changed — may break callers

- **Native store runtime prerequisites** add the published cli-messaging 0.218.0 dependency.
  Node now requires 22.16 or newer within 22.x, or version 24 or newer, matching its SQLite runtime.
- **Shared CLI output and errors** use cli-core rendering and exit codes. Piped output is JSON;
  terminal output uses human-readable rendering. `--quiet` suppresses non-error diagnostics.
- **Unattended login fails promptly.** CI and terminals without interactive input cannot launch a browser;
  Piped or JSON login with an input terminal requires `--interactive`.

### Fixed

- **Cancellation and output cleanup** close file handles when cancellation arrives during open,
  wait for submitted writes and drain, and preserve completed stream receipts with a bounded grace.
  Failed close or file output never emits a successful result; existing exports are never overwritten.
- **OAuth grants remain bound to their client.** Configuration changes cannot save tokens under a
  different client key. Successful malformed or interrupted grants report an uncertain outcome and
  require login before retrying.

### Security

- Fast secret checks remain on PRs; source, production dependency and workflow security checks run before publication. Automatic Socket checks are disabled.

## 0.1.1 — 10.10.2026

### Added

- **Local account profiles and lazy connections** let library callers select a stored account, open
  only for store commands and close after success or failure. The standalone SQLite binding remains
  pending the shared store release.
- **Bounded late-transcript recovery** exposes `pull --lookback-days` from zero through 31 days.
  Zoom uses the shared cli-meetings 0.2.3 package.

## 0.1.0 — 10.10.2026

### Added

- **`zm login`** uses public-client PKCE through the browser callback, validates state, accepts
  pasted callback parameters, and saves tokens in the system keyring. Refresh uses the client id
  without a secret; actual token scopes are retained.
- **The API source** reads occurrences, participants, transcripts and summaries. Rejoin sessions
  are grouped by stable participant identity; missing scopes are named without exposing response
  values in errors.
- **The files source and commands** import legacy WebVTT filenames and expose shared meeting reads.
  Import and pull use the memory store in tests; real ingestion awaits the shared SQLite adapter.
- **Installed-package acceptance checks** exercise the real bin with isolated config and guards
  against network, browser and keyring access. A CI release workflow builds and packs before a
  separate trusted-publishing job; tagging follows registry verification.

### Fixed

- **File occurrence ids** use the original filename date, clock and topic, so correcting the
  configured timezone updates the existing meeting instead of creating a duplicate.
- **OAuth and CLI recovery** fail promptly when a browser cannot launch without paste input;
  help and version work with malformed config. Token transport and malformed-response errors are
  classified without exposing arbitrary response text. CLI version follows package metadata.
- **Source fidelity** validates every transcript redirect and bounds downloads, deduplicates stable
  participant sessions, preserves empty unified summaries and rejects invalid timezones and
  conflicting normalized filenames. Import preflights the whole input before saving; identical
  filename aliases import once.

### Changed — may break callers

- **The project is now licensed under Apache License 2.0.** See `LICENSE` for the terms.
