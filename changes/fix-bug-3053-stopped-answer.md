### Fixed

- **A `meetings sync` that stopped at its deadline says so.** It failed with `invalid_response` after it had saved
  meetings. The answer now has `stopped`, `remaining` and `meta.complete: false`, and names the next step.
