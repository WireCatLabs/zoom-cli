### Fixed

- **`meetings embeddings --yes` keeps its work when it runs out of time.** It embedded the whole `--limit` in one
  batch and saved it at the end. A local model holds the process while it embeds, so the 30 s deadline fired minutes
  late, the batch was dropped and every rerun started from nothing. It now saves every 32 passages, stops on its own
  between batches before the deadline with `stopped: "deadline"` and `has_more`, and the next run continues. The
  command now has 5 minutes in a terminal instead of 30 s.
