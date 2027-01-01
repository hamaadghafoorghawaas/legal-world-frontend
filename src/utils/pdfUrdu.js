/**
 * Urdu in the PDFs made with jsPDF.
 *
 * jsPDF's own fonts have no Urdu letters, and it neither joins them nor lays a mixed line out correctly.
 * After addUrduSupport(doc, data), doc.text and doc.splitTextToSize do all three: an embedded Naskh font for
 * the Urdu words, each letter in its joined form, and right-to-left order, with the English words left in the
 * document's own font. A document with no Urdu is left alone and loads nothing extra.
 */

const FONT = 'LegalWorldUrdu'
const FONT_URL = 'https://cdn.jsdelivr.net/gh/notofonts/notofonts.github.io@NotoNaskhArabic-v2.017/fonts/NotoNaskhArabic/hinted/ttf/NotoNaskhArabic-'
const FONT_FILES = { normal: 'Regular.ttf', bold: 'Bold.ttf' }

const URDU = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufefc]/
const MARK = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06dc\u06df-\u06e4\u06e7\u06e8\u06ea-\u06ed]/
const DIGIT = /[0-9\u0660-\u0669\u06f0-\u06f9]/
const RTL_MARK = '\u200f'
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g
const MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '«': '»', '»': '«' }

/* ---------- Letters ---------- */

// The first of a letter's forms, in the order alone, end, start, middle. Letters with two forms never join the next one.
const FOUR_FORMS = {
  'ئ': 0xfe89, 'ب': 0xfe8f, 'ت': 0xfe95, 'ث': 0xfe99, 'ج': 0xfe9d, 'ح': 0xfea1, 'خ': 0xfea5, 'س': 0xfeb1, 'ش': 0xfeb5, 'ص': 0xfeb9,
  'ض': 0xfebd, 'ط': 0xfec1, 'ظ': 0xfec5, 'ع': 0xfec9, 'غ': 0xfecd, 'ف': 0xfed1, 'ق': 0xfed5, 'ك': 0xfed9, 'ل': 0xfedd, 'م': 0xfee1,
  'ن': 0xfee5, 'ه': 0xfee9, 'ي': 0xfef1, 'ٹ': 0xfb66, 'پ': 0xfb56, 'چ': 0xfb7a, 'ک': 0xfb8e, 'گ': 0xfb92, 'ہ': 0xfba6, 'ھ': 0xfbaa, 'ی': 0xfbfc,
}
const TWO_FORMS = {
  'آ': 0xfe81, 'أ': 0xfe83, 'ؤ': 0xfe85, 'إ': 0xfe87, 'ا': 0xfe8d, 'ة': 0xfe93, 'ۃ': 0xfe93, 'د': 0xfea9, 'ذ': 0xfeab, 'ر': 0xfead, 'ز': 0xfeaf,
  'و': 0xfeed, 'ى': 0xfeef, 'ڈ': 0xfb88, 'ژ': 0xfb8a, 'ڑ': 0xfb8c, 'ں': 0xfb9e, 'ۀ': 0xfba4, 'ۂ': 0xfba4, 'ے': 0xfbae, 'ۓ': 0xfbb0,
}
const LAM_ALEF = { 'آ': 0xfef5, 'أ': 0xfef7, 'إ': 0xfef9, 'ا': 0xfefb }

const joinsNext = (letter) => letter in FOUR_FORMS || letter === 'ـ' || letter === '\u200d'
const joinsPrevious = (letter) => joinsNext(letter) || letter in TWO_FORMS

/** Each letter replaced by the form its neighbours call for. */
function shape(text) {
  const letters = [...text.normalize('NFC').replaceAll('ی\u0654', 'ئ')]
  const neighbour = (index, step) => {
    let at = index + step
    while (letters[at] && MARK.test(letters[at])) at += step
    return at
  }
  const shaped = []
  for (let index = 0; index < letters.length; index += 1) {
    const letter = letters[index]
    const first = FOUR_FORMS[letter] || TWO_FORMS[letter]
    if (!first) { shaped.push(letter); continue }
    const before = joinsNext(letters[neighbour(index, -1)])
    const nextAt = neighbour(index, 1)
    const next = letters[nextAt]
    if (letter === 'ل' && LAM_ALEF[next]) {
      shaped.push(String.fromCharCode(LAM_ALEF[next] + (before ? 1 : 0)), ...letters.slice(index + 1, nextAt))
      index = nextAt
      continue
    }
    const after = letter in FOUR_FORMS && joinsPrevious(next)
    shaped.push(String.fromCharCode(first + (after ? 2 : 0) + (before ? 1 : 0)))
  }
  return shaped.join('')
}

/* ---------- Order ---------- */

const isLetter = (char) => /\p{L}/u.test(char)
const startsRtl = (text) => {
  for (const char of text) {
    if (char === RTL_MARK) return true
    if (isLetter(char)) return URDU.test(char)
  }
  return false
}

/** The line as it is drawn, left to right: pieces of { text, urdu, marks }, a mark being { at, text } over the letter at `at`. A short form of the Unicode bidirectional rules. */
function visualRuns(line) {
  const base = startsRtl(line) ? 1 : 0
  const chars = [...shape(line).replace(INVISIBLE, '')]
  const kinds = []
  let strong = base ? 'R' : 'L'
  chars.forEach((char, index) => {
    if (MARK.test(char)) { kinds.push(kinds[index - 1] || 'R'); return }
    if (DIGIT.test(char)) { kinds.push(strong === 'L' ? 'L' : 'N'); return }
    if (isLetter(char)) { strong = URDU.test(char) ? 'R' : 'L'; kinds.push(strong); return }
    kinds.push('')
  })
  // 1,500.00, 12/03/2026 and 0300-1234567 stay in one piece.
  chars.forEach((char, index) => {
    if (kinds[index]) return
    if (/[.,:/٫٬-]/.test(char) && kinds[index - 1] === 'N' && kinds[index + 1] === 'N') kinds[index] = 'N'
  })
  for (let index = 0; index < chars.length; index += 1) {
    if (kinds[index]) continue
    let end = index
    while (end < chars.length && !kinds[end]) end += 1
    const side = (kind) => (!kind ? (base ? 'R' : 'L') : kind === 'N' ? 'R' : kind)
    const before = side(kinds[index - 1])
    const fill = before === side(kinds[end]) ? before : base ? 'R' : 'L'
    for (; index < end; index += 1) kinds[index] = fill
    index -= 1
  }

  const levels = kinds.map((kind) => (kind === 'R' ? 1 : kind === 'N' ? 2 : base ? 2 : 0))
  // A mark moves with its letter.
  let cells = []
  chars.forEach((char, index) => {
    if (MARK.test(char)) cells.at(-1)?.marks.push(char)
    else cells.push({ text: levels[index] === 1 ? MIRROR[char] || char : char, level: levels[index], marks: [] })
  })
  for (const level of [2, 1]) {
    const next = []
    for (let index = 0; index < cells.length;) {
      let end = index
      while (end < cells.length && cells[end].level >= level) end += 1
      if (end === index) { next.push(cells[index]); index += 1 } else { next.push(...cells.slice(index, end).reverse()); index = end }
    }
    cells = next
  }

  const runs = []
  cells.forEach(({ text, marks }) => {
    const urdu = text === ' ' && runs.length ? runs.at(-1).urdu : URDU.test(text)
    if (!runs.length || runs.at(-1).urdu !== urdu) runs.push({ text: '', urdu, marks: [] })
    const run = runs.at(-1)
    marks.forEach((mark) => run.marks.push({ at: run.text.length, text: mark }))
    run.text += text
  })
  return runs
}

/* ---------- jsPDF ---------- */

const fonts = {}
function loadFont(style) {
  fonts[style] ||= fetch(FONT_URL + FONT_FILES[style])
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.arrayBuffer()
    })
    .then((buffer) => {
      const bytes = new Uint8Array(buffer)
      let binary = ''
      for (let at = 0; at < bytes.length; at += 8192) binary += String.fromCharCode(...bytes.subarray(at, at + 8192))
      return btoa(binary)
    })
    .catch(() => {
      delete fonts[style]
      throw new Error('The Urdu font for this PDF could not be loaded. Check your internet connection and try again.')
    })
  return fonts[style]
}

/** Call once, before drawing. `data` is everything the document may print. */
export async function addUrduSupport(doc, ...data) {
  if (!data.some((item) => URDU.test(typeof item === 'string' ? item : JSON.stringify(item ?? '')))) return doc
  const styles = Object.keys(FONT_FILES)
  const files = await Promise.all(styles.map(loadFont))
  styles.forEach((style, index) => {
    doc.addFileToVFS(`${FONT}-${style}.ttf`, files[index])
    doc.addFont(`${FONT}-${style}.ttf`, FONT, style)
  })

  const drawText = doc.text
  const splitText = doc.splitTextToSize

  /** Runs `use(run)` for each piece of a line in the font that piece needs, then puts the document's font back. */
  const eachRun = (line, use) => {
    const font = doc.getFont()
    visualRuns(line).forEach((run) => {
      if (run.urdu) doc.setFont(FONT, font.fontStyle === 'bold' ? 'bold' : 'normal')
      else doc.setFont(font.fontName, font.fontStyle)
      use(run)
    })
    doc.setFont(font.fontName, font.fontStyle)
  }
  const widthOf = (line) => {
    let width = 0
    eachRun(line, (run) => { width += doc.getTextWidth(run.text) })
    return width
  }

  /** How far from its starting point the middle of a mark is: marks have no width of their own. */
  const middleOf = (mark) => {
    const { metadata } = doc.internal.getFont()
    const box = metadata.glyf?.glyphFor(metadata.cmap.unicode.codeMap[mark.charCodeAt(0)])
    if (!box) return 0
    return ((box.xMin + box.xMax) / 2 / metadata.head.unitsPerEm) * (doc.getFontSize() / doc.internal.scaleFactor)
  }

  // Also a line with only English in it that belongs to an Urdu paragraph.
  const needsLayout = (line) => URDU.test(line) || String(line).startsWith(RTL_MARK)

  doc.text = function text(content, x, y, options = {}, ...rest) {
    const lines = Array.isArray(content) ? content : [content]
    if (!lines.some(needsLayout)) return drawText.call(this, content, x, y, options, ...rest)
    const lineHeight = (doc.getFontSize() * doc.getLineHeightFactor()) / doc.internal.scaleFactor
    const { align = 'left', ...other } = options
    lines.forEach((line, index) => {
      const lineY = y + index * lineHeight
      if (!needsLayout(line)) { drawText.call(this, line, x, lineY, options, ...rest); return }
      const width = widthOf(line)
      let at = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x
      eachRun(line, (run) => {
        // The pieces are in drawing order already, so jsPDF must not turn them round again.
        const draw = (piece, left) => drawText.call(this, piece, left, lineY, { ...other, isInputVisual: true, isOutputVisual: true }, ...rest)
        draw(run.text, at)
        run.marks.forEach((mark) => {
          const letterAt = at + (mark.at ? doc.getTextWidth(run.text.slice(0, mark.at)) : 0)
          draw(mark.text, letterAt + doc.getTextWidth(run.text[mark.at]) / 2 - middleOf(mark.text))
        })
        at += doc.getTextWidth(run.text)
      })
    })
    return this
  }

  doc.splitTextToSize = function splitTextToSize(content, width, ...rest) {
    const paragraphs = (Array.isArray(content) ? content : [content]).flatMap((text) => String(text).split(/\r?\n/))
    if (!paragraphs.some((text) => URDU.test(text))) return splitText.call(this, content, width, ...rest)
    return paragraphs.flatMap((paragraph) => {
      if (!URDU.test(paragraph)) return splitText.call(this, paragraph, width, ...rest)
      // Every line keeps the paragraph's direction, whichever language it happens to start with.
      const start = startsRtl(paragraph) ? RTL_MARK : ''
      const lines = []
      let line = ''
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const longer = line ? `${line} ${word}` : word
        if (widthOf(longer) <= width) { line = longer; continue }
        if (line) lines.push(line)
        line = ''
        for (const char of word) {
          if (line && widthOf(line + char) > width) { lines.push(line); line = '' }
          line += char
        }
      }
      if (line) lines.push(line)
      return lines.map((text) => start + text)
    })
  }
  return doc
}
