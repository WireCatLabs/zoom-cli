### Changed — may break callers

- **An AI agent's MCP search of zm commands answers shorter.** Built on @wirecat/cli-core 3.2.0 (was 3.0.0).
  `zm_tools_search` gives at most 5 matches with the arguments of the first 2, says a command's availability only
  when it is refused or asks first, and lists upkeep commands such as `guide` and `session status` under one
  `service` group. A read of meetings over MCP leaves out empty fields. The command line, `--json` and `--full` answer
  as before.
