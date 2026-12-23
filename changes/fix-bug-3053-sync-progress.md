### Fixed

- **`meetings status` no longer says complete after a sync that stopped at its deadline.** It now says `partial` until
  a sync reaches every meeting.
- **`meetings sync --since-time` older than six months says what is missing.** Zoom lists scheduled meetings of the last
  six months only, and the answer said it was complete. It now has `meta.complete: false` and names the gap under
  `missing`. The docs say that instant meetings are not in Zoom's list either.
