import { TEMPLE_ERA_MAP, type TempleEraId } from '../data/eras'
import { ensureHebrewSources, getLocalizedSource } from '../data/i18n'
import { SOURCE_ENTRIES } from '../data/sources'
import { SHITTAH_CONTROLS, shittahChoice, type ShittahOptions } from '../data/shittos'
import { AMAH_STANDARDS } from '../data/units'

export interface PrintableSheetOptions {
  lang: 'en' | 'he'
  era: TempleEraId
  shittah: ShittahOptions
  title?: string
  sourceIds?: string[]
  shareUrl?: string
}

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

/** Bound from here, because the security policy of the site allows no inline handlers in the sheet. */
const bindPrint = (sheet: Window) => sheet.document.querySelector('[data-print]')?.addEventListener('click', () => sheet.print())

/** Opens synchronously to preserve the browser's user-gesture popup permission. */
export async function openPrintableSourceSheet(options: PrintableSheetOptions): Promise<void> {
  const popup = window.open('', '_blank')
  if (popup) {
    popup.document.documentElement.lang = options.lang
    popup.document.documentElement.dir = options.lang === 'he' ? 'rtl' : 'ltr'
    popup.document.title = options.lang === 'he' ? 'הכנת דף מקורות' : 'Preparing source sheet'
  }
  try {
    await ensureHebrewSources()
    const era = TEMPLE_ERA_MAP[options.era]
    const ids = options.sourceIds ?? (options.era === 'bayis_shlishi' ? ['har_habayis', 'heichal', 'paroches', 'mizbeach_haolah', 'menorah'] : SOURCE_ENTRIES.filter(s => s.era === options.era).slice(0, 8).map(s => s.id))
    const entries = ids.map(id => SOURCE_ENTRIES.find(s => s.id === id)).filter((s): s is NonNullable<typeof s> => !!s)
    const readings = SHITTAH_CONTROLS.map(c => {
      const [en, he] = [shittahChoice(c, 'en', options.shittah), shittahChoice(c, 'he', options.shittah)]
      return `<li><span lang="en" dir="ltr">${escape(c.en.title)}: ${escape(en.label)} (${escape(en.citation)})</span><br><span lang="he" dir="rtl">${escape(c.he.title)}: ${escape(he.label)} (${escape(he.citation)})</span></li>`
    }).join('')
    const citations = (lang: 'en' | 'he') => era[lang].citations.map(c => `<li>${escape(c.work)} ${escape(c.ref)} — ${escape(c.note)}</li>`).join('')
    const cards = entries.map(s => {
      const en = getLocalizedSource(s.id, 'en'), heb = getLocalizedSource(s.id, 'he')
      const list = (items: typeof en.citations) => items.map(c => `<li>${escape(c.work)} ${escape(c.ref)} — ${escape(c.note)}</li>`).join('')
      return `<article><h3><span lang="en" dir="ltr">${escape(en.title)}</span> / <span lang="he" dir="rtl">${escape(heb.title)}</span></h3><div class="columns"><section lang="en" dir="ltr"><p>${escape(en.summary)}</p><ul>${list(en.citations)}</ul></section><section lang="he" dir="rtl"><p>${escape(heb.summary)}</p><ul>${list(heb.citations)}</ul></section></div></article>`
    }).join('')
    const amahMeters = AMAH_STANDARDS[options.shittah.amahStandard].meters
    const url = options.shareUrl ?? window.location.href
    const pair = (en: string, he: string) => `<span lang="en" dir="ltr">${escape(en)}</span> / <span lang="he" dir="rtl">${escape(he)}</span>`
    const html = `<!doctype html><html lang="${options.lang}" dir="${options.lang === 'he' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${escape(options.title ?? (options.lang === 'he' ? 'מראי מקומות' : 'Marei Mekomos'))}</title><style>body{font:16px/1.5 'Frank Ruhl Libre', 'David Libre', Georgia, serif;color:#181818;max-width:900px;margin:2em auto;padding:0 1em}h1,h2{text-align:center}h3{margin-bottom:.3em}.columns{display:grid;grid-template-columns:1fr 1fr;gap:2em}article,.box{border:1px solid #888;padding:1em;margin:1em 0;break-inside:avoid}li{margin:.3em 0}a{overflow-wrap:anywhere}button{padding:.7em}@media print{button{display:none}body{margin:0;max-width:none}}</style></head><body><button type="button" data-print>${pair('Print', 'הדפסה')}</button><h1>${options.title ? escape(options.title) : pair('Marei Mekomos', 'מראי מקומות')}</h1><h2><span lang="en" dir="ltr">${escape(era.en.name)}</span> / <span lang="he" dir="rtl">${escape(era.he.name)}</span></h2><div class="columns"><section lang="en" dir="ltr"><h3>Era sources</h3><ul>${citations('en')}</ul></section><section lang="he" dir="rtl"><h3>מקורות התקופה</h3><ul>${citations('he')}</ul></section></div><h2>${pair('Selected readings', 'השיטות שנבחרו')}</h2><ul>${readings}</ul><h2>${pair('Sources', 'מקורות')}</h2>${cards}<div class="box"><strong>${pair('Measurements', 'מידות')}</strong><p><span lang="en" dir="ltr">1 amah = 6 tefachim = ${amahMeters} metres</span> / <span lang="he" dir="rtl">אמה אחת = שישה טפחים = ${amahMeters} מטרים</span></p><p><span lang="en" dir="ltr">${escape(era.en.sanctuarySize)}</span> / <span lang="he" dir="rtl">${escape(era.he.sanctuarySize)}</span></p></div><h2>${pair('Discussion', 'שאלות לעיון')}</h2><ol><li lang="en" dir="ltr">How do the sources describe the sanctuary in ${escape(era.en.name)}, and which features distinguish it from another era?<br><span lang="he" dir="rtl">כיצד המקורות מתארים את ${escape(era.he.name)}, ואילו פרטים מבדילים אותו מתקופה אחרת?</span></li><li lang="en" dir="ltr">What evidence supports the selected halachic readings, and what changes under the alternative?<br><span lang="he" dir="rtl">על אילו מקורות נסמכות השיטות שנבחרו, ומה משתנה לפי הדעה האחרת?</span></li><li lang="en" dir="ltr">How do the sanctuary's dimensions shape the service and experience of holiness?<br><span lang="he" dir="rtl">כיצד מידות המקדש משפיעות על העבודה ועל חוויית הקדושה?</span></li></ol><footer><p>${pair('View', 'לצפייה')}: <a dir="ltr" href="${escape(url)}">${escape(url)}</a></p><p lang="en" dir="ltr">Open-source project · GNU GPL v3.0</p></footer></body></html>`
    if (popup) {
      popup.document.open(); popup.document.write(html); popup.document.close()
      bindPrint(popup)
      popup.focus(); popup.print()
    } else {
      const dialog = document.createElement('dialog')
      dialog.setAttribute('aria-label', options.lang === 'he' ? 'דף מקורות להדפסה' : 'Printable source sheet')
      dialog.style.cssText = 'position:fixed;z-index:var(--z-modal,52);width:min(95vw,1000px);height:90vh;padding:1rem'
      const close = document.createElement('button'); close.textContent = options.lang === 'he' ? 'סגירה' : 'Close'
      const frame = document.createElement('iframe'); frame.title = dialog.getAttribute('aria-label') ?? 'Printable source sheet'; frame.style.cssText = 'width:100%;height:90%;border:0'
      frame.addEventListener('load', () => { if (frame.contentWindow) bindPrint(frame.contentWindow) })
      frame.srcdoc = html
      close.onclick = () => dialog.close(); dialog.addEventListener('close', () => dialog.remove(), { once: true })
      dialog.append(close, frame); document.body.append(dialog); dialog.showModal()
    }
  } catch (error) { popup?.close(); throw error }
}
