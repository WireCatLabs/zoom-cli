### Added

- **zm reads and writes store version 84** (cli-core 3.8.7, was 3.8.2; cli-base 3.1.6, was 2.1.0). Version 83 adds the
  code domain's tables and version 84 an index for tracker keys. A read cannot skip either, so on a store at version
  83 or older the first command, a read too, brings it up to 84 before it answers. This undoes, for these two
  versions, 0.86.1's "a read reads an older store as it is".
