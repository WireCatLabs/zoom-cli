# Configuration

Point `zm` at your Zoom app or a transcript folder, decide what each profile and its agent may do, and keep the run
log as short as you like. Every setting here is public: the file names the app and the folders, while your login
stays in the system keyring.

Set a value with `zm config set`, check it with `zm config show`, and `zm doctor` says when a value is wrong.

**On this page:**

1. [Settings](#settings)
2. [Problems in the file](#problems-in-the-file)
3. [Find the configuration file](#find-the-configuration-file)
4. [Permissions](#permissions)
5. [Run log](#run-log)
6. [Environment variables](#environment-variables)
7. [Select communications for preparation](#select-communications-for-preparation)

## Settings

Set a value with `zm config set <key> <value>`, remove it with `zm config unset <key>`, and see them all with
`zm config show`. Under `settings` it lists `source`, `record`, `record_input`, `keep_runs_for_days`,
`keep_successful_runs_for_days` and `runs_size_limit_mb` with the value, the default and whether the file sets it.

`zm config migrate` writes each of those the file lacks at its default, so you see and edit them in the file. Your
values, their order and keys zm does not know stay as they are. Every write zm makes to the file, `config set` and
a first login included, adds them too; `config unset` does not put back the setting it removed. The client ID, the
files folder and the time zone are not written: unset, they mean "none yet" and "this computer's zone".

| Key | Meaning |
|---|---|
| `zoom.client_id` | Public Client ID of the [existing or new app](zoom-app.md); unset by default. API login needs it, `WCZM_ZOOM_CLIENT_ID` or `--client-id` ([which app](#which-zoom-app-zm-uses)) |
| `source` | Where `meetings sync` and `watch` read from: `api` (default) or `files` |
| `files.folder` | Transcript folder for a sync or watch from files; unset by default |
| `context.sources` | JSON array of explicitly selected message, mail or document accounts for this profile; empty by default ([setup below](#select-communications-for-preparation)) |
| `files.timezone` | the IANA zone of downloaded transcript filenames, for example `Europe/Madrid`; unset: this computer's zone |
| `record` | `false` keeps only failed runs in the [run log](#run-log); unset or `true`: every run |
| `record_input` | `false` writes every typed value that may be content as `[redacted]`; `failed` does so in a successful run only; unset or `true`: the command as typed, secrets hidden |
| `keep_runs_for_days` | how many days a failed run stays before it is removed; 30 by default |
| `keep_successful_runs_for_days` | how many days a successful run stays; 7 by default |
| `runs_size_limit_mb` | the most the run log may hold; the oldest successful runs go first; 200 by default |
| `transcribe_engine` | per profile (`zm <profile> config set …`): `local` (default), a speech model on this computer, or `openai`, your own OpenAI-compatible service ([transcribe local audio](archive.md#your-own-transcription-service)). Unset on the profile, this and the two below come from WireCat's shared speech setting (`wcat models speech show`) |
| `transcribe_model` | per profile: the service's speech model for `transcribe_engine openai`; `gpt-transcribe` when unset |
| `transcribe_url` | per profile: the service's address for `transcribe_engine openai`, https or http only on this computer; the shared speech setting's address, else the shared AI model's, else OpenAI's, when unset |

Check `zm config show` after editing. The profile is not a setting: it is the first word of each
command ([profiles](sessions.md#select-a-local-profile)). A sign-in keeps working only with the app it was made
with, so after changing the client ID run `zm <profile> session start` again.

### Which Zoom app zm uses

zm has no Zoom app of its own, so you bring yours ([make one](zoom-app.md)). zm takes the first of these that
names one:

1. `zm <profile> session start --client-id <id>`. A successful sign-in saves the id as `zoom.client_id`, so later
   commands find the login it made;
2. the `WCZM_ZOOM_CLIENT_ID` environment variable;
3. the `zoom.client_id` setting;
4. WireCat's app, which is not set.

`zm doctor --json` shows the choice under `oauth_client`: `{ "client": "own", "source": "env" }` or `"config"`, and
with none `{ "client": null, "source": null, "reason": "WireCat has no Zoom app yet; …" }`. The keyring entry is
`oauth:zoom:<profile>` under the service `zoom-cli`, one per profile whichever app signed it in. A scheduled archive
keeps the id it was saved with and refuses to run under another.

The file stores these settings as `client_id`, `files_folder`, `files_timezone`, `source`, `context_sources`,
`record`, `record_input`, `keep_runs_for_days`, `keep_successful_runs_for_days` and `runs_size_limit_mb`, and the
profiles on this computer under `profiles`. Any other key is a problem in
the file.

## Problems in the file

A file with problems still allows `--help`, `--version`, `zm config` and `zm doctor`. Every other command stops on
the first problem, names how to remove it, and says how many more there are. `zm doctor --json` lists them all
under `config.issues`:

```json
{ "kind": "unknown_setting", "file": "/home/you/.config/zoom-cli/config.json", "key": "example_setting",
  "what": "setting example_setting is not a setting of zm", "fix": "zm config unset example_setting" }
```

`kind` is `invalid_json`, `unknown_setting`, `unknown_permission` or `invalid_value`. `what` says what a value has
to be and never shows the saved value. `fix` runs exactly as written; it is left out for invalid JSON, where `line`
and `column` say where reading stopped. A problem in one profile's permissions also gives that `profile`. A
broken part of a setting, such as one entry of `context_sources`, is reported as the whole setting, and its fix
removes it. A config path that is a folder or cannot be read is one problem with the whole file, with no fix.
`zm config show` prints each problem after the settings that still load, and `zm config set` and
`zm config unset` change the file without touching the rest of it.

## Find the configuration file

`zm config set` creates and updates `config.json` for you. It contains public settings, not Zoom
access tokens; you do not download this file from Marketplace. `zm doctor --json` reports its
actual path without checking the saved OAuth session.

| Platform | Default public configuration |
|---|---|
| Linux and macOS | `~/.config/zoom-cli/config.json`, or the `zoom-cli` directory under `XDG_CONFIG_HOME` |
| Windows | `%APPDATA%\zoom-cli\Config\config.json` |
| Explicit override | `config.json` inside `WCZM_CONFIG_DIR` |

zm keeps its folders under `zoom-cli`, the name `zm doctor` and the run log use; older versions used `zm`. The first
run of a newer version moves what the old folders hold; anything already in the new folder stays, and so does its old copy.
An old folder left empty becomes a link to the new one, so an older zm still finds its settings. Older macOS
layouts are not moved; doctor shows the path actually in use. Keep
public app settings separate from keyring tokens and the shared meeting database.

`zm config set` saves the file so only you can read it (`0600`). `zm doctor --json` lists the file and its folder
under `files.problems` when other users can read them, each as `path`, `mode` (found) and `want`, and prints the
`chmod` that fixes each on stderr. It changes nothing itself. Windows is not checked.

## Permissions

Each profile says what it may do in `permissions`: a command path, dotted, to a level.

```sh
zm personal config set permissions '{"meetings.create": "allow", "recordings": "readonly"}'
```

| Level | Effect |
|---|---|
| `deny` | the command is refused |
| `readonly` | it runs only when it changes nothing at Zoom: a sync, a recording download, a transcription and other changes on this computer run; a command that replaces or deletes the local store is refused |
| `ask` | a change to Zoom asks y/N at a terminal; without one it needs `--yes` (exit 7 otherwise). Over MCP it runs without asking |
| `allow` | it runs; a change to Zoom applies without `--yes` |

The most specific key wins (`recordings.download` over `recordings`). Built in, `meetings.create`, `meetings.update`
and `meetings.cancel` are `ask`;
a broader key the owner sets never loosens it, a key as deep does. `--yes` only answers `ask`: it never lifts
`deny` or `readonly`. In a terminal, settings, login, help and the MCP server are never gated. A key that names no command, or
a level that is not one of the four, is refused when set; one already saved stops every command until
`zm <profile> config unset permissions.<key>` removes it. `WCZM_READ_ONLY` applies on top of every level.

Two write switches cap every profile, for you, scripts and agents alike. `zm config set writes off` stops zm's
changes, `zm config set writes.all off` stops every WireCat tool's; neither needs a profile. Turning one on works only
at a terminal or from WireCat Desktop, never from an agent's run. A change they refuse names the line that turns them
back on, and `zm config show` lists both under `store_settings`.

Over MCP nobody is at a terminal to answer, so a change set to `ask` runs without asking you, the built-in `ask` on
`meetings.create`, `meetings.update` and `meetings.cancel` included. Set a key to `readonly` or `deny` to stop an agent.

Settings, skill installation, upgrade and archive timer changes over MCP require `mcp.authority` at `allow` or `ask`.
It is denied by default. Set it from a terminal through the profile's `permissions` map,
preserving any existing restrictions, then restart the MCP server. An MCP agent cannot change
profile permissions. See [MCP and skills](mcp.md#the-mcp-server).

## Run log

`zm` keeps every command as a run: the command's words, the profile, how it ended, and one event per Zoom request
with its method, path (every id masked as `:id`), status, duration, attempt (2 and up for a retry) and the wait before
a retry. It never keeps meeting content, names, emails or tokens. A successful run is kept 7 days and a failed one 30.
`record false` keeps only failed runs, `--record` keeps this run anyway, and `--no-record` keeps nothing for this
command. `zm runs list`, `zm runs show <run-id>` and `zm runs path <run-id>` read the
log without a profile; an answer's `meta.run_id` is the id `runs show` takes.

## Environment variables

| Variable | Effect |
|---|---|
| `WCZM_CONFIG_DIR` | overrides the configuration directory; such a run reads your sign-in but keeps its own changes to it apart ([security](security.md)) |
| `WCZM_STATE_DIR` | overrides the directory for recorded runs (`runs/`) |
| `WCZM_CACHE_DIR` | overrides the cache directory |
| `WCZM_READ_ONLY` | `1` refuses changes to Zoom, the login, settings and what you added, with exit 5; reads and syncs from Zoom still run ([security](security.md#what-agents-can-do)) |
| `WIRECAT_STATE_DIR` | moves the WireCat folder every WireCat CLI shares: the database and the speech models |
| `MESSAGING_STORE` | selects an explicit shared database path for import, sync, watch, meeting reads and MCP reads |
| `OPENAI_API_KEY` | used by an explicitly selected OpenAI embedding endpoint ([topic search](topic-search.md)) |

Directories otherwise follow the platform convention. The default shared database is `wirecat.db`
(`~/.local/share/WireCat/wirecat.db`, `%LOCALAPPDATA%\WireCat\Data\wirecat.db` on Windows)
([where meetings are stored](archive.md#where-meetings-are-stored)). Use the same environment in your
terminal and MCP entry; otherwise they can read different profiles or stores. Continue with
[sessions](sessions.md) to verify authorization separately from these public settings.

## Select communications for preparation

Preparation can search accounts already imported into the shared database. Select the local Zoom
profile first, then save up to eight source selections for it. Each entry needs an ID, kind,
provider and account. Message and mail identities must match their stored provider/account exactly;
copy those identities from the producing tool's account settings or canonical references. Do not
use a display name in place of an account identity.

```sh
zm research config set context.sources '[{"id":"project-notes","kind":"document","provider":"local","account":"notes:5"}]'
zm config show
```

This example uses an invented folder ID. Run `files folders list` and substitute the ID of the
folder you choose, and its provider: `local` for a plain folder, `obsidian` for a vault.
`notes:5` resolves that existing folder's stored identity; it does not create
or import a folder. A document source selects one folder, a message source one messaging account,
and a mail source one mail account. These grants cover the selected account or folder; there is
currently no chat, sender or path restriction within it. Do not grant a whole account if that scope
is broader than you intend.

The setting replaces the selections for the current profile, preserving other profiles. Use `[]`
to revoke this profile's selections. Duplicate IDs and identities, unknown fields and more than
eight entries are refused. The JSON file stores the flat array as `context_sources`, adding the
selected `profile` to each entry. Continue using `config set` to avoid hand-editing that layout.

Only an explicit preparation request resolves and searches its requested sources. An unavailable
configured source that you did not request does not block other selections. Normal meeting reads do not acquire
cross-account access. An MCP server captures source definitions at startup and pins each requested source's stored
identity on first use; restart it after changing or revoking selections. Missing or mismatched
identities fail closed. No source is selected automatically.
