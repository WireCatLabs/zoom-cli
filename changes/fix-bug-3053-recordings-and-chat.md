### Fixed

- **One changed recording no longer stops a date-range archive.** When a recording file changed at Zoom, or the archived
  file was changed or removed here, `recordings download --since-time … --until-time …` and `recordings schedule run`
  stopped at that meeting on every run, and newer recordings were never saved. They now save everything else and end
  with an error that names the meetings; download those to a new archive destination.
- **The chat of a meeting recorded in parts is stored whole.** Zoom makes a chat file for each part of the recording, and
  only the first was read.
- **A chat Zoom is still preparing is read by a later sync.** It counted as "no chat" and was never asked for again.
