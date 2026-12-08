### Changed — may break callers

- **`readonly` stops only a change at Zoom.** `recordings download`, `recordings schedule run` and
  `meetings transcribe` (by your own transcription service too) run under `readonly` and through `zm_read` over MCP;
  `zm_write` refuses them and names `zm_read`. `store migrate` stays a write, since it replaces the local store
  ([configuration](../docs/configuration.md#permissions)).
