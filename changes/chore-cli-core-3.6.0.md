### Added

- **`search meetings` finds a meeting by its title and by a participant's name** (cli-core 3.6.0, was 3.4.1), after
  every hit in the transcripts. Such a hit has `scope: "title"`.

### Fixed

- **`search meetings` and `batch` no longer build the meetings index**: they read it as it is. A command that
  writes, such as `meetings sync` or `meetings import`, indexes what it stored when it closes the store, for up to
  1 s. A meeting not indexed yet is reported as `indexing: "pending"`.
