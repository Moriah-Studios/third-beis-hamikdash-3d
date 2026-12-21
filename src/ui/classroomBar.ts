import { baseLang, getLocaleMisc, t, type Lang } from '../data/i18n'

export interface ClassroomCallbacks {
  previous: () => void
  next: () => void
  setCutaway: (active: boolean) => void
  setKedushah: (active: boolean) => void
  setLanguage: (lang: Lang) => void
  print: () => void
  openShiur?: () => void
  openOffline?: () => void
  exit?: () => void
}

const SVG_NS = 'http://www.w3.org/2000/svg'

function chevronIcon(dir: 'left' | 'right'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('width', '12')
  svg.setAttribute('height', '12')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '2.2')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.cssText = 'display:inline-block;flex:none'
  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute('d', dir === 'left' ? 'M10.5 3L5.5 8l5 5' : 'M5.5 3l5 5-5 5')
  svg.append(path)
  return svg
}

export function createClassroomController(container: HTMLElement, callbacks: ClassroomCallbacks) {
  const bar = document.createElement('nav')
  bar.className = 'classroom-bar'
  bar.setAttribute('aria-label', 'Classroom controls')
  bar.hidden = true; bar.inert = true
  container.append(bar)
  let enabled = false, lang: Lang = 'en', lastAltLang: Lang = 'en', cutaway = false, kedushah = false
  const ALT_LANG_NAMES: Readonly<Record<Lang, string>> = {
    en: 'English', he: 'עברית', yi: 'אידיש', fr: 'Français', ru: 'Русский', es: 'Español',
  }
  const hasShiur = Boolean(callbacks.openShiur)
  const hasOffline = Boolean(callbacks.openOffline)
  const btnCount = 7 + Number(hasShiur) + Number(hasOffline)
  const buttons = Array.from({ length: btnCount }, () => document.createElement('button'))
  buttons.forEach((button, i) => {
    button.type = 'button'
    if (i === 0 || i === 1) button.style.cssText = 'display:inline-flex;align-items:center;gap:.35rem'
    bar.append(button)
  })
  const shiurIdx = hasShiur ? 6 : -1
  const offlineIdx = hasOffline ? 6 + Number(hasShiur) : -1
  const exitIdx = btnCount - 1
  const render = () => {
    const he = baseLang(lang) === 'he'
    const isHeExact = lang === 'he'
    const loc = getLocaleMisc(lang)?.classroomLabels
    const toggleTargetLabel = isHeExact ? ALT_LANG_NAMES[lastAltLang] : 'עברית'
    const labels = loc
      ? [loc.prev, loc.next, loc.cutaway, loc.kedushah, toggleTargetLabel, loc.print]
      : he
        ? ['הקודם', 'הבא', 'חתך', 'קדושה', toggleTargetLabel, 'הדפסת מראי מקומות']
        : ['Prev', 'Next', 'Cutaway', 'Kedushah', toggleTargetLabel, 'Print Marei Mekomos']
    if (hasShiur) labels.push(t(lang, 'shiurBuilder'))
    if (hasOffline) labels.push(t(lang, 'offlineClassroomBtn'))
    labels.push(loc ? loc.exit : (he ? 'יציאה ממצב שיעור' : 'Exit Shiur Mode'))
    buttons[0]!.replaceChildren(chevronIcon(he ? 'right' : 'left'), labels[0]!)
    buttons[1]!.replaceChildren(labels[1]!, chevronIcon(he ? 'left' : 'right'))
    for (let i = 2; i < buttons.length; i++) buttons[i]!.textContent = labels[i]!
    buttons[2]!.setAttribute('aria-pressed', String(cutaway)); buttons[3]!.setAttribute('aria-pressed', String(kedushah))
    bar.dir = he ? 'rtl' : 'ltr'
    bar.lang = lang
    bar.setAttribute('aria-label', loc?.ariaLabel ?? (he ? 'בקרת שיעור' : 'Classroom controls'))
  }
  const setEnabled = (on: boolean) => { enabled = on; document.body.classList.toggle('is-classroom', on); bar.hidden = !on; bar.inert = !on }
  buttons[0]!.onclick = callbacks.previous; buttons[1]!.onclick = callbacks.next
  buttons[2]!.onclick = () => callbacks.setCutaway(!cutaway)
  buttons[3]!.onclick = () => callbacks.setKedushah(!kedushah)
  buttons[4]!.onclick = () => callbacks.setLanguage(lang === 'he' ? lastAltLang : 'he')
  buttons[5]!.onclick = callbacks.print
  if (shiurIdx >= 0) buttons[shiurIdx]!.onclick = () => callbacks.openShiur?.()
  if (offlineIdx >= 0) buttons[offlineIdx]!.onclick = () => callbacks.openOffline?.()
  buttons[exitIdx]!.onclick = () => { setEnabled(false); callbacks.exit?.() }
  render()
  return {
    get enabled() { return enabled }, setEnabled,
    setLanguage(value: Lang) { lang = value; if (value !== 'he') lastAltLang = value; render() },
    setCutawayActive(value: boolean) { cutaway = value; render() },
    setKedushahActive(value: boolean) { kedushah = value; render() },
    dispose() { setEnabled(false); bar.remove() },
  }
}
