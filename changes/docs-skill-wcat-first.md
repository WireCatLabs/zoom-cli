### Fixed

- **The skill sends "what was said in a meeting" to `wcat` first.** An agent picks one skill by its description, and
  the old one claimed every question that Zoom calls could answer for `zm`. The description now keeps `zm` for
  syncing meetings, preparing a briefing and changing meetings in Zoom, and sends finding what was said or decided to
  `wcat search all`. The usual flow starts there too; `zm`'s own search stays the fallback without wcat.
