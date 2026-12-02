### Fixed

- **Times show in your own time zone, with the offset.** Text output printed stored times in UTC with no mark; it now
  prints the computer's zone, such as `2026-10-10 17:30 +02:00`, and `--compact` rows give the whole date with its
  year. A `--json` or `--jsonl` answer keeps every UTC field and adds `<field>_local` beside it, such as
  `started_at_local`, in the zone `--timezone` names, else the computer's, with that zone in `meta.timezone`.
- **`zm commands` prints an index of its groups** with each group's command count; `zm commands <group>` lists one
  group's commands by section.
