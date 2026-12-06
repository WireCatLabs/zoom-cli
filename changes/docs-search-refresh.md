### Fixed

- **The agent skill's batch notes no longer promise an index pass.** Since 0.86.0 `batch` reads the meetings index
  as it is; a pending index makes that answer incomplete, and `zm <profile> store migrate` builds it.
