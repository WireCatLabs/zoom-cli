### Changed — may break callers

- **The Zoom app's main scopes now include the three that change meetings.** zm reads and writes by default, so
  `zm app`, its `--json` answer and the [app guide](../docs/zoom-app.md#permissions-to-change-meetings) list
  `meeting:write:meeting`, `meeting:update:meeting` and `meeting:delete:meeting` with the scopes to sync meetings
  (`required: true`), not among the optional ones. Before, an app made from the guide could not create, change or
  cancel a meeting even when zm allowed it. To keep zm read only, run `zm config set writes off`, or leave the three
  scopes out of the app. An app made before keeps working for reads, and a change it lacks a scope for still fails
  with the missing scope's name.
