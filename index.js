import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { ensureBundledExtensionPath } from "./src/self-injection.js"
import { checkSyntax } from "./src/checker.js"

ensureBundledExtensionPath(import.meta.url)

export default function (pi) {
  pi.on("tool_result", async (event, ctx) => {
    const { toolName, input } = event
    if (toolName !== "write" && toolName !== "edit") return

    const rawPath = input?.path
    if (!rawPath || typeof rawPath !== "string") return

    const filePath = resolve(ctx.cwd, rawPath)

    let fileContent
    try {
      fileContent = await readFile(filePath, "utf-8")
    } catch {
      return
    }

    const result = await checkSyntax(fileContent, filePath)
    if (!result.ok || result.errors.length === 0) return

    const errLines = result.errors.map(e =>
      `  ${e.line}:${e.column}  ${e.message}`
    )
    const heading = result.errors.length === 1
      ? `WARNING: 1 syntax error in ${rawPath}`
      : `WARNING: ${result.errors.length} syntax errors in ${rawPath}`

    // Notify user
    ctx.ui.notify(`${heading}\n${errLines.join("\n")}`, "warning")

    // Append syntax errors as separate content block so LLM sees it without mixing
    const orig = event.content?.find(c => c.type === "text")?.text
    const items = []
    if (orig) items.push({ type: "text", text: orig })
    items.push({ type: "text", text: `${heading}\n${errLines.join("\n")}` })

    return {
      content: items,
      details: { syntaxErrors: result.errors },
    }
  })
}
