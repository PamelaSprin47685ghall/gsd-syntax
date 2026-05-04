import languagePack from "@kreuzberg/tree-sitter-language-pack"

let initPromise = null
const initCache = new Set()

function onceInit(languages) {
  if (initPromise) return initPromise
  initPromise = (async () => {
    const missing = languages.filter(l => !initCache.has(l) && !languagePack.hasLanguage(l))
    if (missing.length === 0) return
    await new Promise(resolve => {
      try {
        languagePack.init({ languages: missing })
      } catch {}
      resolve()
    })
    for (const l of missing) initCache.add(l)
  })()
  return initPromise
}

export async function checkSyntax(content, filePath) {
  const lang = languagePack.detectLanguageFromPath(filePath)
  if (!lang) return { ok: false, reason: `unsupported language: ${filePath}` }

  try {
    await onceInit([lang])
  } catch {
    return { ok: false, reason: `init failed for ${lang}` }
  }

  try {
    const result = languagePack.process(content, { language: lang, diagnostics: true })
    if (!result || typeof result !== "object") {
      return { ok: false, reason: "native process returned unexpected value" }
    }
    const diags = result.diagnostics ?? []
    if (diags.length === 0) return { ok: true, errors: [], lang }

    return {
      ok: true,
      lang,
      errors: diags.map(d => ({
        line: d.span.startLine + 1,
        column: d.span.startColumn + 1,
        endLine: d.span.endLine + 1,
        endColumn: d.span.endColumn + 1,
        severity: d.severity,
        message: d.message,
      })),
    }
  } catch (err) {
    return { ok: false, reason: `parse error: ${err.message}` }
  }
}
