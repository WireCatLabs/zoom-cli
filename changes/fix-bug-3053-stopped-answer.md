### Changed — may break callers

- **`meetings import` exits 13, not 0, when a file could not be saved.** The answer is still printed on stdout, with
  `failed`, `meta.complete: false` and the reason in `warnings`, and the other files are saved. Watch for: a script that
  runs on after an import with a failed file now stops there. `meetings sync` still exits 0 and says it in `meta`.

### Fixed

- **A `meetings sync` that stopped at its deadline says so.** It failed with `invalid_response` after it had saved
  meetings. The answer now has `stopped`, `remaining` and `meta.complete: false`, and names the next step.
- **`meetings sync`, `meetings import` and `watch` are not complete when a meeting could not be saved whole.** The
  meeting was named in `warnings` only, beside `meta.complete: true`. It is now counted in `failed`, with
  `meta.complete: false` and an entry in `meta.issues`.
