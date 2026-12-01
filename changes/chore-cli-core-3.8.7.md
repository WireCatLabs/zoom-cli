### Added

- **zm reads and writes store version 84** (cli-core 3.8.7, was 3.8.2; cli-base 3.1.6, was 2.1.0). Version 83 adds the
  code domain's tables and version 84 an index for tracker keys. A read cannot skip either, so the first command on a
  version 83 or older store, a read too, brings it up to 84 before it answers.
