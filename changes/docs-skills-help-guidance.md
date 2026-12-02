### Fixed

- **The agent skill is shorter and starts with `wcat search all`.** `SKILL.md` keeps the typical flow, the
  boundaries and the common mistakes; a hit's fields, the store and Zoom, and the JSON output moved to
  `zm skill show search`. Agents search with wcat first and use `zm`'s own search when wcat is not installed.
- **`zm search meetings --help` names `meetings passage` first** under "Next usually": the lines around a hit, not
  the whole transcript.
- **`zm --help` lists eight tasks**, with `meetings passage` and `meetings list --offline` in place of the MCP and
  `ZM_READ_ONLY` lines.
