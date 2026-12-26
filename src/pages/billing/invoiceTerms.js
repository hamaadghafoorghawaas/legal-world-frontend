const TERM_LINES = [['method', /^payment method:/i], ['account', /^(account(?:\/iban)?|iban):/i], ['instructions', /^instructions:/i]]
/** The payment lines the form keeps in the invoice's terms, and any other text found there. */
export function readTerms(terms) {
  const found = { method: '', account: '', instructions: '', other: [] }
  // Instructions can run over several lines, until the end or the next known label.
  let last = ''
  String(terms || '').split('\n').forEach((line) => {
    const match = TERM_LINES.find(([, label]) => label.test(line.trim()))
    if (match) {
      last = match[0]
      found[last] = line.trim().replace(match[1], '').trim()
    } else if (last === 'instructions') found.instructions += `\n${line}`
    else if (line.trim()) found.other.push(line.trim())
  })
  return { ...found, instructions: found.instructions.trim(), other: found.other.join('\n') }
}
