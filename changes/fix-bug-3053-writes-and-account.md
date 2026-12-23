### Fixed

- **A Zoom change answered with a server error is an unknown outcome.** `meetings create`, `update` and `cancel` that
  Zoom answered with HTTP 500 or higher ended as `provider_unavailable`, which reads as "nothing happened, try again",
  though Zoom may have made the change. They now end with `outcome_unknown` (exit 14): check Zoom before you repeat.
- **`zm <profile> session start` refuses another Zoom user than the profile's own.** Nothing stopped a second user from
  signing in under the same profile, and their meetings then went in among the first one's. zm now remembers who signed
  in and answers `profile.wrong-account`; the saved sign-in stays as it was. A profile signed in before this version is
  remembered at its next `session start`. Without the optional `user:read:user` scope Zoom does not say who signed in,
  and nothing is refused.
