import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { TranscriptAppend } from "@wirecat/cli-core"
import { meetingTranscriptStoreContract } from "@wirecat/cli-core/testing"
import { afterEach, describe, it } from "vitest"
import { profileAccountKey } from "./config.js"
import { createStoreConnector, type StoreConnection } from "./store-connection.js"

const connections: StoreConnection[] = []
afterEach(async () => {
  for (const connection of connections.splice(0)) await connection.close()
})

describe("transcripts appended through a profile's store connection", () => {
  for (const { name, run } of meetingTranscriptStoreContract(async () => {
    const path = join(mkdtempSync(join(tmpdir(), "zoom-transcripts-")), "wirecat.db")
    const connect = createStoreConnector({ path, env: {} })
    // The cases append to account 1 and keep a second account's meetings beside it.
    for (const profile of ["first", "second"])
      connections.push(await connect({ profile, externalId: profileAccountKey(profile), intent: "ingestion" }))
    const [first] = connections as [StoreConnection]
    const appendTranscripts = async (input: TranscriptAppend) =>
      (await first.appendTranscriptsWithReceipt(input)).meeting
    return Object.assign(Object.create(first.store) as StoreConnection["store"], { appendTranscripts })
  }))
    it(name, run)
})
