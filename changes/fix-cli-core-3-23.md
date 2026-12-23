### Fixed

- **A repeated `recordings download` of the same dates finds what appeared since** (cli-core 3.23.0). A range whose last
  day was still going on counted as read whole.
- **`meetings sync --since-time` later than the last sync skips nothing for the next plain sync**, and a meeting that
  failed in the first sync is tried again (cli-core 3.23.0).
- **A connection that breaks in the middle of an answer is `network_error` or `timeout`** (cli-base 3.9.0), not "the
  command failed; this is a bug".
