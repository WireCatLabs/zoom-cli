### Added

- **`transcribe_url` names your own transcription service for a profile.** `zm <profile> config set transcribe_url
  https://speech.example.com/v1` sends that profile's audio there with `transcribe_engine openai`, without touching
  WireCat's shared AI model; https, or plain http only on this computer. Unset, the address is the one
  `wcat models speech set` chose, else the shared AI model's as before, else OpenAI's. See [Your own transcription service](../docs/archive.md#your-own-transcription-service).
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
