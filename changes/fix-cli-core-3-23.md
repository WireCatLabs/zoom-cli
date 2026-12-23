### Fixed

- **A repeated `recordings download` of the same dates finds what appeared since** (cli-core 3.23.0). A range whose last
  day was still going on counted as read whole.
- **`meetings sync --since-time` later than the last sync skips nothing for the next plain sync**, and a meeting that
  failed in the first sync is tried again (cli-core 3.23.0).
- **`store reset`, `store restore` and `store recover` never leave you without a store** (cli-core 3.23.0). Stopped half
  way, a restore could leave none, and a reset could lose what another program wrote meanwhile.
- **The archive timer finds Node when it starts an installer's link** (cli-core 3.22.14). Under npm with mise or nvm it
  ended with status 127. The next zm command repairs an old timer.
- **A connection that breaks in the middle of an answer is `network_error` or `timeout`** (cli-base 3.9.0), not "the
  command failed; this is a bug".
