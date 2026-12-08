# Security

Decide what your agent may read and change before you connect it, and know where your meeting text goes. Access to
Zoom, storage on this computer and the AI service that reads a transcript are set apart: approving the Zoom app sends
no transcript to an AI service.

Your Zoom login stays in the system keyring, your meetings stay in a file on this computer, and an agent gets only
what the profile's permissions allow.

**On this page:**

1. [Credentials](#credentials)
2. [What reaches the network](#what-reaches-the-network)
3. [What stays on disk](#what-stays-on-disk)
4. [What agents can do](#what-agents-can-do)

## Credentials

- `zm` uses a configured Zoom app with Public Client OAuth. Zoom can show a client secret for
  that app, but this tool never asks for or uses it. Configure only its Public Client ID.
- Login uses PKCE and checks the returned state. The callback page at
  [wirecat.dev/zoom-callback](https://wirecat.dev/zoom-callback) is static and only passes the answer
  on to `zm`; the answer is useless without the verifier that stays on your machine.
- Tokens are stored in the system keyring, one entry per profile: service `zoom-cli`, account
  `oauth:zoom:<profile>`. When the keyring is unavailable, or with `session start --credential-storage file`, they go to
  `credentials.json` in zm's config folder, readable by you only, and zm says so once on stderr. They are never
  written to `config.json`.
- A run with moved folders (`WCZM_CONFIG_DIR`, a throwaway `HOME`) reads your sign-in but never replaces or deletes it;
  its own sign-in goes to a temporary entry that its `session end` removes.
- One refresh of a sign-in runs at a time across every zm process, so the archive timer and an agent never use the
  same refresh token twice.
- The login listener closes on success, failure and timeout.

## What reaches the network

- Zoom's API, for login, sync, recordings and changes to meetings in Zoom. `--offline` refuses network
  requests.
- A remote embedding endpoint only when you name it with `--base-url` ([topic search](topic-search.md)).
- Metadata, help, configuration and `recordings archive` commands work without login.

## What stays on disk

- Meetings live in the shared local WireCat database (`wirecat.db`) unless `MESSAGING_STORE` points
  elsewhere.
- Recording manifests hold metadata, file sizes and SHA-256 checksums. Signed download URLs and OAuth
  tokens are excluded.
- Saved archive jobs capture the profile, public client ID, destination and paths, without credentials.
- Diagnostic messages exclude raw provider error text.

## What agents can do

- The MCP server offers reading and writing commands for the selected Zoom profile. Its permissions
  limit execution. Denied commands remain discoverable with current availability and a reason;
  `readonly` marks writes unavailable.
  At `ask`, MCP writes run without a terminal question. Settings, skill installation, upgrade and archive timer changes require
  `mcp.authority: allow` or `ask`; profile permissions can only be changed in a terminal. See [MCP and skills](mcp.md).
- Optional preparation can also read the message accounts, mail accounts and document folders you
  [explicitly select for that profile](configuration.md#select-communications-for-preparation).
  A grant covers the whole account or folder; only requested source IDs are resolved and searched.
  Restart the MCP server after changing or revoking selections. Preparation opens an existing
  compatible store read-only, without migration or index maintenance.
- Local audio transcription uses an already installed model on your machine and downloads none. With
  `transcribe_engine openai`, on the profile or from `wcat models speech set openai`, the recording's audio goes in
  30-second pieces to the profile's `transcribe_url`, else the shared setting's address, else the shared AI model's,
  else OpenAI, saying where before the first piece; the meeting's names, ids and the file name are not sent, and the
  key stays in the system keyring. Only the owner changes these settings: an agent that tries, over `zm mcp` or in a
  terminal (Claude Code, Codex), is refused.
  Recording a meeting and sending it to a service may need the consent of the people on it.
- Changes to meetings in Zoom, meeting links, transcription, archive job creation,
  explicit `meetings embeddings` generation and lock recovery preview by default and need `--yes`; `--dry-run` wins where
  offered. Remote writes are never automatically retried.
- Word search updates its index automatically. Search with `--model` generates missing vectors before
  ranking; a remote `--base-url` receives transcript passages as well as the query.
- Task proposals never create a task.
- `WCZM_READ_ONLY=1` lets a run read and mirror, never change, as `TG_READ_ONLY` does in tg, max and wa.
  Refused with exit 5 before it connects to anything, previews included: changes to meetings in Zoom, login,
  configuration, skill install, import, export, links, transcription, archive jobs and lock recovery, building
  vectors (`meetings embeddings`, search by meaning with `--model`) and an MCP server whose semantic queries go to a
  remote `--base-url`. Still running: reads, word search (which keeps its index current), `mcp serve`,
  and the syncs that copy Zoom into the store or an archive — `meetings sync`, `watch`, `recordings download` and `recordings schedule run`; a sync or `watch` from a files source reads the configured
  folder, while `meetings import <folder>` names a one-off folder and is refused. Any other command that writes,
  including one added in a later version, is refused. Set it for an agent that should only read; `0` or an empty
  value turns it off.

The app that runs your agent, such as Claude Desktop, can send the tool results it reads to its own provider. Choose that app and its data policy
separately from Zoom authorization. A remote embedding endpoint receives text for generation and
queries only when explicitly selected; local model execution stays on your computer. Stored files
and database content remain sensitive meeting data even though their manifests omit tokens.

To withdraw Zoom access, [revoke the app authorization](sessions.md#remove-access). To control what
an agent can request, choose the [CLI skill or MCP connection](mcp.md).
