### Changed — may break callers

- **`readonly` stops only a change at Zoom (built on @wirecat/cli-core 3.18.0).** `recordings download`,
  `recordings schedule run`, `meetings transcribe` (by your own transcription service too), `meetings import`,
  `meetings link`, `meetings repair` and `searches create` run under `readonly` and through `zm_read` over MCP;
  `zm_write` refuses them and names `zm_read`. `store migrate` stays a write, since it replaces the local store.
  `ZM_READ_ONLY` still refuses every local change ([configuration](../docs/configuration.md#permissions)).
