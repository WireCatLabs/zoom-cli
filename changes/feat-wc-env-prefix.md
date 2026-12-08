### Changed — may break callers

- **Rename `ZM_*` to `WCZM_*`.** From this release zm reads only the `WCZM_` names (`WCZM_PROFILE`,
  `WCZM_PROFILE_LOCK`, `WCZM_CONFIG_DIR`, `WCZM_STATE_DIR`, `WCZM_CACHE_DIR`, `WCZM_READ_ONLY`, `WCZM_ZOOM_CLIENT_ID`,
  `WCZM_NO_UPDATE_CHECK`); the old `ZM_*` names do nothing. Rename them in your shell profile, scripts, cron jobs and
  systemd units, and in the `env` of an MCP entry that starts `zm mcp serve`. Schedules saved before keep running, and
  `recordings schedule disable` still removes an archive timer installed by an older zm. Restart a running
  `mcp serve` or `mcp server`.
