### Fixed

- **`zm watch` builds the search indexes to the end after each cycle.** Before, a cycle closed the store, and a
  close indexes for one second only, so meetings that watch saved could stay out of search for a while. Now each
  cycle indexes everything it saved before it closes the store, as `meetings sync` and `meetings import` already do.
- **zm uses cli-core 3.8.10** (was 3.8.7) and cli-base 3.1.7 (was 3.1.6).
