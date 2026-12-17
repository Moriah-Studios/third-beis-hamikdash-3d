export interface ClassroomCallbacks {
  previous: () => void
  next: () => void
  setCutaway: (active: boolean) => void
  setKedushah: (active: boolean) => void
  setLanguage: (lang: 'en' | 'he') => void
  print: () => void
  exit?: () => void
}

export function createClassroomController(container: HTMLElement, callbacks: ClassroomCallbacks) {
  const bar = document.createElement('nav')
  bar.className = 'classroom-bar'
  bar.setAttribute('aria-label', 'Classroom controls')
  bar.hidden = true; bar.inert = true
  container.append(bar)
  let enabled = false, lang: 'en' | 'he' = 'en', cutaway = false, kedushah = false
  const buttons = Array.from({ length: 7 }, () => document.createElement('button'))
  buttons.forEach(button => { button.type = 'button'; bar.append(button) })
  const render = () => {
    const labels = lang === 'en' ? ['◀ Prev', 'Next ▶', 'Cutaway', 'Kedushah', 'עברית', 'Print Marei Mekomos', 'Exit Shiur Mode'] : ['◀ הקודם', 'הבא ▶', 'חתך', 'קדושה', 'English', 'הדפסת מראי מקומות', 'יציאה ממצב שיעור']
    buttons.forEach((button, i) => { button.textContent = labels[i]! })
    buttons[2]!.setAttribute('aria-pressed', String(cutaway)); buttons[3]!.setAttribute('aria-pressed', String(kedushah))
    bar.dir = lang === 'he' ? 'rtl' : 'ltr'
    bar.setAttribute('aria-label', lang === 'he' ? 'בקרת שיעור' : 'Classroom controls')
  }
  const setEnabled = (on: boolean) => { enabled = on; document.body.classList.toggle('is-classroom', on); bar.hidden = !on; bar.inert = !on }
  buttons[0]!.onclick = callbacks.previous; buttons[1]!.onclick = callbacks.next
  buttons[2]!.onclick = () => callbacks.setCutaway(!cutaway)
  buttons[3]!.onclick = () => callbacks.setKedushah(!kedushah)
  buttons[4]!.onclick = () => callbacks.setLanguage(lang === 'en' ? 'he' : 'en')
  buttons[5]!.onclick = callbacks.print
  buttons[6]!.onclick = () => { setEnabled(false); callbacks.exit?.() }
  render()
  return {
    get enabled() { return enabled }, setEnabled,
    setLanguage(value: 'en' | 'he') { lang = value; render() },
    setCutawayActive(value: boolean) { cutaway = value; render() },
    setKedushahActive(value: boolean) { kedushah = value; render() },
    dispose() { setEnabled(false); bar.remove() },
  }
}
