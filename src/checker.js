import languagePack from "@kreuzberg/tree-sitter-language-pack"

let inited = false
const initQueue = []

export async function checkSyntax(content, filePath) {
  const lang = languagePack.detectLanguageFromPath(filePath)
  if (!lang) return { ok: false, reason: `unsupported language: ${filePath}` }

  if (!inited) {
    if (!languagePack.hasLanguage(lang)) {
      try {
        languagePack.init({ languages: [lang] })
      } catch {
        try { languagePack.download([lang]) } catch {}
      }
    }
    inited = true
  }

  try {
    const result = languagePack.process(content, { language: lang, diagnostics: true })
    const diags = result.diagnostics
    if (!diags || diags.length === 0) return { ok: true, errors: [], lang }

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
