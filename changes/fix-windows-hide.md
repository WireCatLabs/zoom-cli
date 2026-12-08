### Changed — may break callers

- **A change the write switches stop names the line that turns them back on.** It was "the WireCat setup answer keeps
  every tool read-only — `tg setup`, `max setup` or `wa setup` at a terminal changes it". Now it says which switch is
  off and ends with `to turn them on: zm config set writes on` (or `writes.all`), with the reason
  `permission.ceiling`, and says an agent shows that line and does not run it. A caller that matched the old text
  sees new words.

### Added

- **Write switches.** `zm config set writes off` stops zm's changes, `zm config set writes.all off` stops every
  WireCat tool's. Both cap every profile, for the owner, scripts and agents alike, and need no profile. Turning one on
  works only at a terminal or from WireCat Desktop. `config show` lists both under `store_settings`.

### Fixed

- **No console window flashes on Windows.** zm's own starts of ffmpeg and systemctl now ask Windows to hide their
  window, and @wirecat/cli-core 3.16.5 does the same for every program it starts and starts Task Scheduler tasks
  through a hidden launcher. Before, under WireCat Desktop each start flashed a black window.
- **Built on @wirecat/cli-core 3.17.1 (was 3.12.8) and @wirecat/cli-base 3.3.1 (was 3.2.9).** `zm mcp add hermes`
  adds the profile's MCP server to Hermes Agent, as `mcp add codex` and `mcp add claude-code` do.
