### Fixed

- **The recording archive timer survives a Node or package-manager upgrade** (cli-core 3.22.2). Its unit named the
  versioned Node and package folders (`mise/installs/node/24.24.0/…`), which the next upgrade removes, so the timer
  failed with `MODULE_NOT_FOUND` before any zm code ran. It now starts the installer's own `zm` link on PATH where
  that link finds the Node running now, else Node and `zm` through mise's major-version link (`installs/node/24`).
  Any zm command from a global install points an archive unit whose program is gone at that install, adds PATH and
  reloads systemd; it starts nothing. Under mise, global npm packages live inside each Node version, so after a Node
  upgrade reinstall zm; the timer then follows without a further command.
- **The archive timer keeps `WIRECAT_CREDENTIAL_STORAGE`.** Set at `zm recordings schedule create`, it is written
  into the unit, so a keyring-only computer's timer does not fall back to the file.
