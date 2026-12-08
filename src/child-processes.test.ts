import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { expect, it } from "vitest"

const SRC = import.meta.dirname
const STARTERS = new Set(["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"])

/** The names a file calls to start a process: what it imports from child_process, and cross-spawn's default. */
const startersOf = (text: string): string[] => {
  const names: string[] = []
  const imports = /import\s+(?:\{([^}]*)\}|\*\s+as\s+(\w+)|(\w+))\s+from\s+"(?:node:)?child_process"/g
  for (const [, named, namespace, whole] of text.matchAll(imports)) {
    const module = namespace ?? whole
    if (module) names.push(...[...STARTERS].map((starter) => `${module}.${starter}`))
    for (const part of (named ?? "").split(",")) {
      const [imported, local = imported] = part
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/)
      if (imported && STARTERS.has(imported) && local) names.push(local)
    }
  }
  for (const [, name] of text.matchAll(/import\s+(\w+)\s+from\s+"cross-spawn"/g))
    if (name) names.push(name, `${name}.sync`)
  return names
}

/** The text of a call from its opening parenthesis to the one that closes it. */
const callText = (text: string, open: number): string => {
  let depth = 0
  for (let at = open; at < text.length; at++) {
    if (text[at] === "(") depth++
    else if (text[at] === ")" && --depth === 0) return text.slice(open, at + 1)
  }
  return text.slice(open)
}

const escaped = (name: string) => name.replaceAll(".", "\\.")

it("starts every child process with windowsHide said outright", () => {
  // Windows gives a console program started from a process without a console a window of its own, and Node's
  // windowsHide is false unless set: under WireCat Desktop every such start flashed a black window (2026-12-07).
  // A windowed program the owner must see, such as an editor, says windowsHide: false.
  const missing: string[] = []
  for (const name of readdirSync(SRC, { recursive: true, encoding: "utf8" })) {
    if (!name.endsWith(".ts") || name.endsWith(".test.ts")) continue
    const file = join(SRC, name)
    const text = readFileSync(file, "utf8")
    for (const starter of startersOf(text)) {
      for (const call of text.matchAll(new RegExp(`(?<![\\w.])${escaped(starter)}\\s*\\(`, "g"))) {
        const open = (call.index ?? 0) + call[0].length - 1
        if (!callText(text, open).includes("windowsHide")) {
          missing.push(`${relative(SRC, file)}:${text.slice(0, open).split("\n").length}`)
        }
      }
    }
  }
  expect(missing).toEqual([])
})
