import { CERTAINTY_META, getSourceCertainty, type CertaintyLevel } from '../data/certainty'
import { TEMPLE_ERA_MAP, type TempleEraId } from '../data/eras'
import { ensureHebrewSources, getLocalizedSource, type Lang, type LocalizedSourceEntry } from '../data/i18n'
import { SOURCE_LIBRARY, isArchaeologySource, type SourceEntry } from '../data/sources'
import { SHITTAH_CONTROLS, shittahChoice, type ShittahOptions } from '../data/shittos'
import { AMAH_STANDARDS } from '../data/units'
import { getPublicHref, isNativeApp, printDocument } from '../platform'

export interface PrintableSheetOptions {
  lang: 'en' | 'he'
  era: TempleEraId
  shittah: ShittahOptions
  title?: string
  sourceIds?: string[]
  shareUrl?: string
}

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

/** Wrap numeric tokens (and optional decimal/ratio fragments) in `<bdi dir="ltr">` so RTL text preserves reading order. */
const ltrNums = (escaped: string): string =>
  escaped.replace(/\d+(?:[./×-]\d+)*/g, m => `<bdi dir="ltr">${m}</bdi>`)

/** Resolve inline Hebrew entries (`entry.hebrew`) as well as core `SOURCE_ENTRIES_HE` entries via `getLocalizedSource`. */
function localiseSource(entry: SourceEntry, lang: Lang): LocalizedSourceEntry {
  if (!entry.hebrew) return getLocalizedSource(entry.id, lang)
  return lang === 'he' ? { title: entry.titleHe, ...entry.hebrew } : { ...entry, title: entry.titleEn }
}

/** Collect `@font-face` rules from active stylesheets with absolute URLs so bundled fonts render inside the print popup. */
function collectFontFaceCss(): string {
  const rules: string[] = []
  const baseFallback = typeof document !== 'undefined' ? document.baseURI : ''
  if (typeof document === 'undefined') return ''
  for (const sheet of Array.from(document.styleSheets)) {
    let cssRules: CSSRuleList
    try {
      cssRules = sheet.cssRules
    } catch {
      continue
    }
    const base = sheet.href || baseFallback
    for (const rule of Array.from(cssRules)) {
      if (rule.type !== CSSRule.FONT_FACE_RULE) continue
      const rewritten = rule.cssText.replace(/url\((['"]?)([^'")]+)\1\)/g, (match, quote: string, raw: string) => {
        const trimmed = raw.trim()
        if (/^(?:data:|blob:|https?:)/i.test(trimmed) || !base) return match
        try {
          return `url(${quote}${new URL(trimmed, base).href}${quote})`
        } catch {
          return match
        }
      })
      rules.push(rewritten)
    }
  }
  return rules.join('\n')
}

/** Bound from here, because the security policy of the site allows no inline handlers in the sheet. */
const bindPrint = (sheet: Window, html: string) => sheet.document.querySelector('[data-print]')?.addEventListener('click', () => {
  if (isNativeApp()) void printDocument(sheet.document.title, html)
  else sheet.print()
})

/** Opens synchronously to preserve the browser's user-gesture popup permission. */
export async function openPrintableSourceSheet(options: PrintableSheetOptions): Promise<void> {
  // The app has one window. Opening another one would write the sheet over the scene.
  const popup = isNativeApp() ? null : window.open('', '_blank')
  if (popup) {
    popup.document.documentElement.lang = options.lang
    popup.document.documentElement.dir = options.lang === 'he' ? 'rtl' : 'ltr'
    popup.document.title = options.lang === 'he' ? 'הכנת דף מקורות' : 'Preparing source sheet'
  }
  try {
    await ensureHebrewSources()
    const era = TEMPLE_ERA_MAP[options.era]
    const ids = options.sourceIds ?? (
      options.era === 'bayis_shlishi'
        ? ['har_habayis', 'heichal', 'paroches', 'mizbeach_haolah', 'menorah']
        : SOURCE_LIBRARY.filter(s => s.era === options.era).slice(0, 8).map(s => s.id)
    )
    const entries = ids
      .map(id => SOURCE_LIBRARY.find(s => s.id === id))
      .filter((s): s is SourceEntry => !!s)

    const biRow = (enHtml: string, heHtml: string) =>
      options.lang === 'he'
        ? `<div class="bi-line" lang="he" dir="rtl">${heHtml}</div><div class="bi-line bi-secondary" lang="en" dir="ltr">${enHtml}</div>`
        : `<div class="bi-line" lang="en" dir="ltr">${enHtml}</div><div class="bi-line bi-secondary" lang="he" dir="rtl">${heHtml}</div>`

    const readings = SHITTAH_CONTROLS.map(c => {
      const [en, he] = [shittahChoice(c, 'en', options.shittah), shittahChoice(c, 'he', options.shittah)]
      return `<li class="bi-item">${biRow(
        `${escape(c.en.title)}: ${escape(en.label)} (${escape(en.citation)})`,
        ltrNums(escape(`${c.he.title}: ${he.label} (${he.citation})`)),
      )}</li>`
    }).join('')

    const certaintyKey = (Object.keys(CERTAINTY_META) as CertaintyLevel[]).map((level) => {
      const { en, he, printColor } = CERTAINTY_META[level]
      return `<li class="bi-item" style="--cert:${printColor}">${biRow(
        `<i class="cert-dot"></i><strong>${escape(en.label)}</strong>: ${escape(en.description)}`,
        `<i class="cert-dot"></i><strong>${escape(he.label)}</strong>: ${escape(he.description)}`,
      )}</li>`
    }).join('')

    const citations = (lang: 'en' | 'he') => era[lang].citations
      .map(c => {
        const line = escape(`${c.work} ${c.ref} — ${c.note}`)
        return `<li>${lang === 'he' ? ltrNums(line) : line}</li>`
      })
      .join('')

    const cards = entries.map(s => {
      const en = localiseSource(s, 'en')
      const heb = localiseSource(s, 'he')
      const certainty = getSourceCertainty(s.id)
      const certColor = CERTAINTY_META[certainty.level].printColor
      const arch = isArchaeologySource(s)
      const list = (items: typeof en.citations, lang: Lang) => items
        .map(c => {
          const line = escape(`${c.work} ${c.ref} — ${c.note}`)
          return `<li>${lang === 'he' ? ltrNums(line) : line}</li>`
        })
        .join('')
      const archTag = arch
        ? `<div class="arch-tag"><span lang="en" dir="ltr">Archaeological Context</span> / <span lang="he" dir="rtl">הקשר ארכאולוגי</span></div>`
        : ''
      return `<article${arch ? ' class="is-arch"' : ''}>
        ${archTag}
        <h3><span lang="en" dir="ltr">${escape(en.title)}</span> / <span lang="he" dir="rtl">${escape(heb.title)}</span></h3>
        <div class="cert-row" style="--cert:${certColor}">
          <span class="cert-pill" lang="en" dir="ltr"><i class="cert-dot"></i><strong>${escape(certainty.en.label)}</strong>: ${escape(certainty.en.reason)}</span>
          <span class="cert-pill" lang="he" dir="rtl"><i class="cert-dot"></i><strong>${escape(certainty.he.label)}</strong>: ${ltrNums(escape(certainty.he.reason))}</span>
        </div>
        <div class="columns">
          <section lang="en" dir="ltr"><p>${escape(en.summary)}</p><ul>${list(en.citations, 'en')}</ul></section>
          <section lang="he" dir="rtl"><p>${ltrNums(escape(heb.summary))}</p><ul>${list(heb.citations, 'he')}</ul></section>
        </div>
      </article>`
    }).join('')

    const standard = AMAH_STANDARDS[options.shittah.amahStandard]
    const amahMeters = standard.meters
    const isChazonIsh = options.shittah.amahStandard === 'chazon_ish'
    const chazonIshNote = isChazonIsh
      ? `<div class="scale-note">${biRow(
        `Note: Parenthetical metric figures in the era summary above assume the <span class="nowrap"><bdi dir="ltr">48</bdi> cm</span> standard; under Chazon Ish (<span class="nowrap"><bdi dir="ltr">57.6</bdi> cm</span>), multiply those metre values by <span class="nowrap"><bdi dir="ltr">1.2</bdi>.</span>`,
        `הערה: המידות במטרים שבסוגריים בתיאור התקופה למעלה מחושבות לפי שיעור <span class="nowrap"><bdi dir="ltr">48</bdi> ס״מ;</span> לפי שיעור חזון איש (<span class="nowrap"><bdi dir="ltr">57.6</bdi> ס״מ</span>) יש להכפיל ערכים אלו <span class="nowrap">ב־<bdi dir="ltr">1.2</bdi>.</span>`,
      )}</div>`
      : ''

    const url = options.shareUrl ?? getPublicHref()
    const pair = (en: string, he: string) => `<span lang="en" dir="ltr">${escape(en)}</span> / <span lang="he" dir="rtl">${escape(he)}</span>`
    const fontFaceCss = collectFontFaceCss()
    const footerLicense = options.lang === 'he'
      ? '<p lang="he" dir="rtl">מיזם קוד פתוח · רישיון ציבורי כללי גנו גירסה <bdi dir="ltr">3</bdi></p>'
      : '<p lang="en" dir="ltr">Open-source project · GNU GPL v3.0</p>'

    const safeUrl = /^https?:/i.test(url)
      ? `<a dir="ltr" href="${escape(url)}">${escape(url)}</a>`
      : `<span dir="ltr">${escape(url)}</span>`
    const html = `<!doctype html><html lang="${options.lang}" dir="${options.lang === 'he' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${escape(options.title ?? (options.lang === 'he' ? 'מראי מקומות' : 'Marei Mekomos'))}</title><style>${fontFaceCss}
body{font:16px/1.55 'Frank Ruhl Libre Variable','Frank Ruhl Libre','David Libre',Georgia,serif;color:#181818;max-width:920px;margin:2em auto;padding:0 1em}
h1,h2{text-align:center;font-family:'Cinzel Variable','Cinzel','Frank Ruhl Libre Variable','Frank Ruhl Libre',Georgia,serif}
h2{margin-top:1.4em}
h3{margin:.2em 0 .45em}
.subtitle-std{text-align:center;margin:-.4em 0 1.2em;color:#444;font-size:.95em}
.columns{display:grid;grid-template-columns:1fr 1fr;gap:2em}
article,.box{border:1px solid #888;padding:1em;margin:1em 0;break-inside:avoid}
article.is-arch{border-color:#7a6f59;background:#faf8f3}
.arch-tag{font-size:.82em;color:#5f5542;margin-bottom:.35em;font-weight:600}
.cert-row{display:grid;gap:.25em;margin:0 0 .8em;padding:.45em .7em;border:1px solid #cfc8b8;border-radius:4px;background:#f8f6f1;font-size:.86em}
.cert-pill{display:block;line-height:1.4}
.cert-row strong,.cert-key strong{color:var(--cert,#181818)}
.cert-key{list-style:none;padding:.3em .9em;border:1px solid #cfc8b8;border-radius:4px;background:#f8f6f1;font-size:.9em;break-inside:avoid}
.cert-dot{display:inline-block;width:.65em;height:.65em;border-radius:50%;background:var(--cert,#999);border:1px solid rgba(0,0,0,.25);margin-inline-end:.4em;vertical-align:baseline;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.scale-note{font-size:.9em;color:#4a3d1f;background:#f7f2e4;border-inline-start:3px solid #9f7d2f;padding:.55em .85em;margin:.75em 0 0;display:grid;gap:.3em}
.bi-item{margin:.55em 0}
.bi-line{display:block;text-align:start;line-height:1.45}
.bi-secondary{color:#3c372d;font-size:.95em;margin-top:.12em}
.bi-list{list-style-position:outside;padding-inline-start:1.5em}
.nowrap{white-space:nowrap}
li{margin:.3em 0}
a{overflow-wrap:anywhere}
button{padding:.65em 1.2em;cursor:pointer}
footer{margin-top:2em;border-top:1px solid #ccc;padding-top:.8em;font-size:.9em;color:#444}
@media print{button{display:none}body{margin:0;max-width:none}}</style></head><body><button type="button" data-print>${pair('Print', 'הדפסה')}</button><h1>${options.title ? escape(options.title) : pair('Marei Mekomos', 'מראי מקומות')}</h1><h2><span lang="en" dir="ltr">${escape(era.en.name)}</span> / <span lang="he" dir="rtl">${escape(era.he.name)}</span></h2><p class="subtitle-std"><span lang="en" dir="ltr">Amah standard: ${escape(standard.label.en)}</span> · <span lang="he" dir="rtl">${ltrNums(escape(standard.label.he))}</span></p><div class="columns"><section lang="en" dir="ltr"><h3>Era sources</h3><ul>${citations('en')}</ul></section><section lang="he" dir="rtl"><h3>מקורות התקופה</h3><ul>${citations('he')}</ul></section></div><h2>${pair('Selected readings', 'השיטות שנבחרו')}</h2><ul class="bi-list">${readings}</ul><h2>${pair('How certain is it?', 'מידת הוודאות')}</h2><ul class="cert-key">${certaintyKey}</ul><h2>${pair('Sources', 'מקורות')}</h2>${cards}<div class="box"><strong>${pair('Measurements', 'מידות')}</strong><div class="columns"><section lang="en" dir="ltr"><p>${escape(standard.label.en)}: 1 amah = 6 tefachim = <bdi dir="ltr">${amahMeters}</bdi> metres</p><p>${escape(era.en.sanctuarySize)}</p></section><section lang="he" dir="rtl"><p>${ltrNums(escape(standard.label.he))}: אמה אחת = שישה טפחים = <bdi dir="ltr">${amahMeters}</bdi> מטרים</p><p>${ltrNums(escape(era.he.sanctuarySize))}</p></section></div>${chazonIshNote}</div><h2>${pair('Discussion', 'שאלות לעיון')}</h2><ol class="bi-list"><li class="bi-item">${biRow(`How do the sources describe the sanctuary in ${escape(era.en.name)}, and which features distinguish it from another era?`, `כיצד המקורות מתארים את ${escape(era.he.name)}, ואילו פרטים מבדילים אותו מתקופה אחרת?`)}</li><li class="bi-item">${biRow(`What evidence supports the selected halachic readings, and what changes under the alternative?`, `על אילו מקורות נסמכות השיטות שנבחרו, ומה משתנה לפי הדעה האחרת?`)}</li><li class="bi-item">${biRow(`How do the sanctuary's dimensions shape the service and experience of holiness?`, `כיצד מידות המקדש משפיעות על העבודה ועל חוויית הקדושה?`)}</li></ol><footer><p>${pair('View', 'לצפייה')}: ${safeUrl}</p>${footerLicense}</footer></body></html>`

    if (popup) {
      popup.document.open(); popup.document.write(html); popup.document.close()
      bindPrint(popup, html)
      popup.focus(); popup.print()
    } else {
      const dialog = document.createElement('dialog')
      dialog.setAttribute('aria-label', options.lang === 'he' ? 'דף מקורות להדפסה' : 'Printable source sheet')
      dialog.style.cssText = 'position:fixed;z-index:var(--z-modal,52);width:min(95vw,1000px);height:90vh;padding:1rem'
      const close = document.createElement('button'); close.textContent = options.lang === 'he' ? 'סגירה' : 'Close'; close.style.cssText = 'min-width:44px;min-height:44px'
      const frame = document.createElement('iframe'); frame.title = dialog.getAttribute('aria-label') ?? 'Printable source sheet'; frame.style.cssText = 'width:100%;height:90%;border:0'
      frame.addEventListener('load', () => { if (frame.contentWindow) bindPrint(frame.contentWindow, html) })
      frame.srcdoc = html
      close.onclick = () => dialog.close(); dialog.addEventListener('close', () => dialog.remove(), { once: true })
      dialog.append(close, frame); document.body.append(dialog); dialog.showModal()
    }
  } catch (error) { popup?.close(); throw error }
}
