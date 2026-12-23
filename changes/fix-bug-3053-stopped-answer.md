### Fixed

- **A `meetings sync` that stopped at its deadline says so.** It failed with `invalid_response` after it had saved
  meetings. The answer now has `stopped`, `remaining` and `meta.complete: false`, and names the next step.
- **`meetings sync`, `meetings import` and `watch` are not complete when a meeting could not be saved whole.** The
  meeting was named in `warnings` only, beside `meta.complete: true`. It is now counted in `failed`, with
  `meta.complete: false` and an entry in `meta.issues`, and `meetings import` then exits 13 instead of 0.
