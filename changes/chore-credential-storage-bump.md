### Added

- **`--credential-storage` works on every command** (cli-core 3.21.6, cli-base 3.7.1), before or after the
  profile. `file` keeps sign-ins in the private file only, for a computer with no keyring such as a headless board
  reached over SSH. `keyring` keeps them in the keyring only: a locked keyring stops the command with an error that
  asks to unlock it, and nothing is written to the file. Left out, the keyring is tried first with the file behind
  it, as before. `WIRECAT_CREDENTIAL_STORAGE=file` or `=keyring` says the same for every WireCat CLI on the
  computer, and the option wins over the variable.
- **`search all` shows 20 hits in rank order** (cli-core 3.21.4), finds a sentence with no question word, and finds
  a word written in the other alphabet.

### Changed — may break callers

- **`search all` names only the coverage that can change its answer** (cli-core 3.21.0). A `missing` entry beside
  hits is given only for an account the hits come from or one `--source` names, and a chat synced only in part gets
  the gap `part`, not `before`. A script that read every `missing` entry sees fewer; `meta.accounts` still names every
  account searched.

### Fixed

- **A browser sign-in with keyring-only storage and a locked keyring stops before the browser opens** (cli-core
  3.21.6), with the error that asks to unlock the keyring, instead of failing to save after the sign-in.
- **Search by meaning reads about a quarter of the bytes** (cli-core 3.21.1, store version 95). The store's
  migration is one way: on the first writable open the new index fills a few seconds per run while search keeps
  working. Other WireCat CLIs that open the same store need a version that knows store version 95 (`<cli> upgrade`).
