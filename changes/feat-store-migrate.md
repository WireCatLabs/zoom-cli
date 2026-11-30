### Added

- **`zm store migrate`** brings the shared store up to this build and builds every search index it is behind on.
  `search meetings` and `search all` name it as the step for meetings saved since the index was last built, in place
  of "search again" (cli-core 3.6.1, was 3.6.0).

### Fixed

- **`meetings sync`, `meetings import`, `meetings transcribe` and `recordings archive import` build the search indexes
  to the end** before the store closes, so a search right after a big sync finds every meeting it saved. Before, the
  close indexed for 1 s, and the rest waited for a later command. Ctrl+C stops the indexing; what is left waits for
  `zm store migrate`.
