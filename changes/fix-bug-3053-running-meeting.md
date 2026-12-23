### Fixed

- **A meeting that runs while `zm meetings sync` or `zm watch api` works is no longer missed.** Zoom lists a meeting only
  after it has ended, under the time it started. A sync during the call moved its start point past that time, so every
  later plain sync skipped the meeting and still said it was complete; a default `zm watch api` missed almost every
  meeting. Each sync now also reads the two days before its start point again; `--lookback-days` makes that longer.
  To get meetings missed before, run `zm <profile> meetings sync --lookback-days 31` once, or
  `--since-time <date>` for older ones.
- **`meetings sync` with `source: files` reads a transcript file added after the last sync.** A meeting from before that
  sync was skipped and the answer said it was complete. The two days before the start point are read again here too.
