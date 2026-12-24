import * as THREE from 'three'
import { AMAH, HAR_HABAYIS, type Vec3 } from '../data/dimensions'
import type { TempleEraId } from '../data/eras'
import {
  areaAt, kedushahZoneAt, korbanosLawForZone, kedushahAccess, kedushahAreas, kedushahRule, KEDUSHAH_ROLES, OUTSIDE,
  type KedushahArea, type KedushahRoleId, type KedushahZone,
} from '../data/kedushahZones'
import { DEFAULT_SHITTAH, type ShittahOptions } from '../data/shittahDefaults'
import { baseLang, getLocaleKedushahLevel, getLocaleKedushahRole, isRtlLang, type Lang } from '../data/i18n'
import { terrainHeightAt } from '../engine/scene'
import '../styles/kedushah.css'

export type { KedushahRoleId } from '../data/kedushahZones'
type Language = Lang
const spectrum = {
  0: '#e7cc91', 2: '#d99230', 3: '#efa62b', 4: '#e0c642', 5: '#78dfcf',
  6: '#54c7f5', 7: '#548dfc', 8: '#6374ff', 9: '#b4d6ff', 10: '#fffef6',
}
const accessColors = { permitted: '#64e5b5', conditional: '#ffba4f', restricted: '#ff5470' }
const BADGE_LABELS: Readonly<Record<string, Readonly<Record<Lang, string>>>> = {
  'Outside Camp': { en: 'Outside Camp', he: 'מחוץ למחנה', yi: 'אויסערן מחנה', fr: 'Hors du camp', ru: 'Вне стана', es: 'Fuera del campamento' },
  'Kodashim Kalim': { en: 'Kodashim Kalim', he: 'קדשים קלים', yi: 'קדשים קלים', fr: 'Kodachim Kalim', ru: 'Кодашим Калим', es: 'Kodashim Kalim' },
  'Chol · outside Azarah sanctity': { en: 'Chol · outside Azarah sanctity', he: 'חול · מחוץ לקדושת העזרה', yi: 'חול · אויסער דער עזרה־קדושה', fr: '‘Hol · hors sainteté de la Azarah', ru: 'Холь · вне святости Азары', es: 'Jol · fuera de la santidad de la Azará' },
  'Kodashim Kalim · Leviyah': { en: 'Kodashim Kalim · Leviyah', he: 'קדשים קלים · מחנה לויה', yi: 'קדשים קלים · מחנה לויה', fr: 'Kodachim Kalim · Léviah', ru: 'Кодашим Калим · Левия', es: 'Kodashim Kalim · Leviá' },
  'Kodshei Kodashim · eating': { en: 'Kodshei Kodashim · eating', he: 'קדשי קדשים · אכילה', yi: 'קדשי קדשים · עסן', fr: 'Kodchéi Kodachim · consommation', ru: 'Кодшей Кодашим · вкушение', es: 'Kodshei Kodashim · comida' },
  'Tzafon · Kodshei Kodashim': { en: 'Tzafon · Kodshei Kodashim', he: 'צפון · קדשי קדשים', yi: 'צפון · קדשי קדשים', fr: 'Tsafon · Kodchéi Kodachim', ru: 'Цафон · Кодшей Кодашим', es: 'Tzafón · Kodshei Kodashim' },
  'Inspection and repairs': { en: 'Inspection and repairs', he: 'בדיקה ותיקון', yi: 'בדיקה און ריכטיג מאַכן', fr: 'Inspection et réparations', ru: 'Осмотр и ремонт', es: 'Inspección y reparaciones' },
  'Inner service': { en: 'Inner service', he: 'עבודת פנים', yi: 'אינערליכע עבודה', fr: 'Service intérieur', ru: 'Внутренняя служба', es: 'Servicio interior' },
  'Yom Kippur': { en: 'Yom Kippur', he: 'יום הכיפורים', yi: 'יום כיפור', fr: 'Yom Kippour', ru: 'Йом-Кипур', es: 'Yom Kipur' },
}
const OUTSIDE_COPY: Readonly<Record<Lang, { name: string; rule: string }>> = {
  en: { name: 'Outside Jerusalem', rule: 'Approach the Mount to explore its entry rules.' },
  he: { name: 'מחוץ לירושלים', rule: 'התקרבו להר כדי לחקור את דיני הכניסה.' },
  yi: { name: 'אויסער ירושלים', rule: 'גייט צו נענטער צום הר הבית צו זען די דינים פון אַריינגיין.' },
  fr: { name: 'Hors de Jérusalem', rule: 'Approchez-vous du Mont pour explorer ses règles d’accès.' },
  ru: { name: 'За пределами Иерусалима', rule: 'Приблизьтесь к Храмовой горе, чтобы изучить правила входа.' },
  es: { name: 'Fuera de Jerusalén', rule: 'Acércate al Monte para explorar sus reglas de entrada.' },
}
type SpectrumLevel = keyof typeof spectrum
const legendNames = (camp: boolean): Record<SpectrumLevel, Record<Lang, string>> => ({
  0: { en: 'Outside', he: 'בחוץ', yi: 'אין דרויסן', fr: 'Extérieur', ru: 'Снаружи', es: 'Exterior' },
  2: { en: 'Israel', he: 'מחנה ישראל', yi: 'מחנה ישראל', fr: 'Israël', ru: 'Израиль', es: 'Israel' },
  3: camp
    ? { en: 'Leviyah', he: 'מחנה לויה', yi: 'מחנה לויה', fr: 'Léviah', ru: 'Левия', es: 'Leviá' }
    : { en: 'Mount', he: 'הר הבית', yi: 'הר הבית', fr: 'Mont', ru: 'Хар а-Байт', es: 'Monte' },
  4: { en: 'Cheil', he: 'החיל', yi: 'דער חיל', fr: '’Heil', ru: 'Хейль', es: 'Jeil' },
  5: { en: 'Nashim', he: 'עזרת נשים', yi: 'עזרת נשים', fr: 'Femmes', ru: 'Эзрат Нашим', es: 'Mujeres' },
  6: { en: 'Yisrael', he: 'עזרת ישראל', yi: 'עזרת ישראל', fr: 'Israël (Cour)', ru: 'Эзрат Исраэль', es: 'Atrio Israel' },
  7: camp
    ? { en: 'Court', he: 'חצר', yi: 'חצר', fr: 'Parvis', ru: 'Двор', es: 'Patio' }
    : { en: 'Kohanim', he: 'עזרת כהנים', yi: 'עזרת כהנים', fr: 'Cohanim', ru: 'Эзрат Коаним', es: 'Cohanim' },
  8: { en: 'Ulam', he: 'אולם', yi: 'אולם', fr: 'Oulam', ru: 'Улам', es: 'Ulam' },
  9: camp
    ? { en: 'Kodesh', he: 'הקודש', yi: 'קודש', fr: 'Kodech', ru: 'Кодеш', es: 'Kódesh' }
    : { en: 'Heichal', he: 'היכל', yi: 'היכל', fr: 'Héikhal', ru: 'Эйхал', es: 'Heijal' },
  10: { en: 'Devir', he: 'קודש הקדשים', yi: 'קודש הקדשים', fr: 'Dévir', ru: 'Двир', es: 'Devir' },
})
function tint(zone: KedushahZone, role: KedushahRoleId): string {
  if (role === 'all') return spectrum[zone.level]
  if (zone.level <= 3) return spectrum[3]
  return accessColors[kedushahAccess(zone, role)]
}

/** Split edges at adjacent courts. Draw only the deeper side of each seam,
 * with a veil only where the access actually changes to restricted. */
function buildRibbons(areas: readonly KedushahArea[], role: KedushahRoleId) {
  const vertices: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const color = new THREE.Color()
  const cuts = (values: number[]) => [...new Set(values.filter(Number.isFinite))].sort((a, b) => a - b)
  const xs = cuts(areas.flatMap(a => [a.x0, a.x1]))
  const zs = cuts(areas.flatMap(a => [a.z0, a.z1]))

  function edge(area: KedushahArea, alongX: boolean, at: number, sign: number) {
    const points = alongX ? xs : zs
    const lo = alongX ? area.x0 : area.z0
    const hi = alongX ? area.x1 : area.z1
    const terrain = Math.abs(at) > HAR_HABAYIS.half && area.zone.id === 'har_habayis'
    const sample = (u: number, d: number) => alongX ? areaAt(areas, u, at + d) : areaAt(areas, at + d, u)
    function vertex(u: number, offset: number, lift: number, alpha: number) {
      const v = at + sign * (area.inset + offset)
      const x = alongX ? u : v
      const z = alongX ? v : u
      const y = terrain ? terrainHeightAt(x * AMAH, z * AMAH)
        : (area.floor + (area.slope ?? 0) * (x - area.x0)) * AMAH
      vertices.push(x * AMAH, y + 0.04 + lift, z * AMAH)
      colors.push(color.r, color.g, color.b, alpha)
    }
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i]
      if (a < lo || b > hi) continue
      const middle = (a + b) / 2
      if (sample(middle, sign * 0.01) !== area) continue
      const other = sample(middle, -sign * 0.01)?.zone ?? OUTSIDE
      if (other.level >= area.zone.level) continue
      const veil = kedushahAccess(area.zone, role) === 'restricted' && kedushahAccess(other, role) !== 'restricted'
      const count = terrain ? Math.ceil((b - a) / 8) : 1
      for (let j = 0; j < count; j++) {
        const u0 = a + (b - a) * j / count
        const u1 = a + (b - a) * (j + 1) / count
        function strip(start: number, end: number, opacity: number, fade: number, height = 0) {
          const k = vertices.length / 3
          vertex(u0, start, 0, opacity)
          vertex(u1, start, 0, opacity)
          vertex(u1, end, height, fade)
          vertex(u0, end, height, fade)
          indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
        }
        const outer = area.zone.level <= 4
        const width = outer ? 0.7 : area.zone.level < 6 ? 0.58 : 0.34
        strip(0, width, outer ? 0.94 : 0.86, outer ? 0.74 : 0.64)
        strip(width, width * 3, outer ? 0.44 : 0.34, 0)
        if (veil) strip(0, 0, 0.42, 0, 0.82)
      }
    }
  }
  for (const a of areas) {
    if (!Number.isFinite(a.x0)) continue
    color.set(tint(a.zone, role))
    edge(a, true, a.z0, 1)
    edge(a, true, a.z1, -1)
    edge(a, false, a.x0, 1)
    edge(a, false, a.x1, -1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
  geometry.setIndex(indices)
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, toneMapped: false,
  })
  material.forceSinglePass = true
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'Kedushah boundaries'
  mesh.raycast = () => {}
  return mesh
}

const labels: Record<Lang, {
  korbanos: string; title: string; level: string; camp: string; close: string; role: string;
  permitted: string; conditional: string; restricted: string; source: string;
  citation: string; camps: string; temple: string;
}> = {
  en: {
    korbanos: 'Korbanos & Eating Zone', title: 'Levels of Kedushah', level: 'Level', camp: 'Three camps', close: 'Close role lens', role: 'Step in as…',
    permitted: 'Permitted', conditional: 'Conditional', restricted: 'Restricted', source: 'View source',
    citation: 'Mishnah Keilim 1:6–9', camps: 'Beis HaBechirah 7:11', temple: 'Beis HaBechirah 7:15–23',
  },
  he: {
    korbanos: 'קרבנות ומקום אכילתם', title: 'מעלות הקדושה', level: 'דרגה', camp: 'שלושה מחנות', close: 'סגירת תצוגת הקדושה', role: 'בחירת דמות',
    permitted: 'מותר', conditional: 'בתנאי', restricted: 'אסור', source: 'עיון במקור',
    citation: 'משנה כלים א, ו–ט', camps: 'בית הבחירה ז, יא', temple: 'בית הבחירה ז, טו–כג',
  },
  yi: {
    korbanos: 'קרבנות און אָרט פון עסן', title: 'מדרגות פון קדושה', level: 'מדרגה', camp: 'דריי מחנות', close: 'פאַרמאַכן קדושה־אָנבליק', role: 'אויסקלייבן אַ ראָלע',
    permitted: 'מותר', conditional: 'מיט אַ תנאי', restricted: 'אַסור', source: 'זען מקור',
    citation: 'משנה כלים א, ו–ט', camps: 'בית הבחירה ז, יא', temple: 'בית הבחירה ז, טו–כג',
  },
  fr: {
    korbanos: 'Korbanot et lieu de consommation', title: 'Niveaux de Kédoucha', level: 'Niveau', camp: 'Trois camps', close: 'Fermer les niveaux de Kédoucha', role: 'Entrer en tant que…',
    permitted: 'Autorisé', conditional: 'Sous condition', restricted: 'Interdit', source: 'Voir la source',
    citation: 'Michna Kéilim 1:6–9', camps: 'Beith HaBé’hira 7:11', temple: 'Beith HaBé’hira 7:15–23',
  },
  ru: {
    korbanos: 'Жертвоприношения и место трапезы', title: 'Ступени Кдуши', level: 'Ступень', camp: 'Три стана', close: 'Закрыть слои Кдуши', role: 'Войти как…',
    permitted: 'Разрешено', conditional: 'С условием', restricted: 'Запрещено', source: 'Открыть источник',
    citation: 'Мишна Кейлим 1:6–9', camps: 'Бейт а-Бхира 7:11', temple: 'Бейт а-Бхира 7:15–23',
  },
  es: {
    korbanos: 'Korbanot y zona de comida', title: 'Niveles de Kedushá', level: 'Nivel', camp: 'Tres campamentos', close: 'Cerrar vista de Kedushá', role: 'Entrar como…',
    permitted: 'Permitido', conditional: 'Condicional', restricted: 'Restringido', source: 'Ver fuente',
    citation: 'Mishná Kelim 1:6–9', camps: 'Beit HaBejirá 7:11', temple: 'Beit HaBejirá 7:15–23',
  },
}

export interface KedushahController {
  readonly group: THREE.Group
  readonly enabled: boolean
  readonly role: KedushahRoleId
  setEnabled(on: boolean): void
  setRole(role: KedushahRoleId): void
  setEra(era: TempleEraId, shittah: ShittahOptions): void
  setLanguage(lang: Language): void
  update(cameraAmos: Vec3, walkerAmos?: Vec3): void
  dispose(): void
}

export function createKedushahController(container: HTMLElement, callbacks: {
  onClose: () => void
  onInspectSource: (sourceId: string) => void
}): KedushahController {
  const group = new THREE.Group()
  group.name = 'Kedushah'
  group.visible = false
  let mesh: ReturnType<typeof buildRibbons> | undefined
  let era: TempleEraId = 'bayis_shlishi'
  let reading = DEFAULT_SHITTAH
  let areas = kedushahAreas(era, reading)
  let role: KedushahRoleId = 'all'
  let lang: Language = 'en'
  let active = OUTSIDE
  let law = korbanosLawForZone(active)
  let x = Infinity, y = Infinity, z = Infinity
  let disposed = false

  const panel = document.createElement('section')
  panel.className = 'kedushah-panel'
  panel.hidden = panel.inert = true
  panel.innerHTML = `
    <button type="button" class="kd-close">×</button>
    <div aria-live="polite" aria-atomic="true">
      <div class="kd-head"><span class="kd-level"></span><strong></strong></div>
      <h2><bdi></bdi> <small></small></h2>
      <p></p>
    </div>
    <details style="margin-block: 0 8px">
      <summary style="cursor:pointer; color:var(--hud-gold)">
        <span></span>
        <b aria-live="polite" style="display:inline-block; padding:2px 7px; border-radius:6px; font-size:.92em"></b>
      </summary>
      <div class="kd-slaughter"></div>
      <div class="kd-eating" style="margin-block:5px"></div>
      <cite style="font-size:.92em"></cite>
    </details>
    <label><span></span><select></select></label>
    <ul class="kd-legend"></ul>
    <footer><cite></cite><button type="button" class="kd-source"></button></footer>`
  const legend = panel.querySelector<HTMLUListElement>('.kd-legend')!
  const badge = panel.querySelector('summary b') as HTMLElement
  const close = panel.querySelector<HTMLButtonElement>('.kd-close')!
  const source = panel.querySelector<HTMLButtonElement>('.kd-source')!
  const pick = panel.querySelector('select')!
  const options = Object.entries(KEDUSHAH_ROLES).map(([id, name]) => {
    const option = document.createElement('option')
    option.value = id
    pick.append(option)
    return { id, option, name }
  })
  const events = new AbortController()
  const { signal } = events
  close.addEventListener('click', () => callbacks.onClose(), { signal })
  source.addEventListener('click', () => callbacks.onInspectSource(active.sourceId), { signal })
  pick.addEventListener('change', () => setRole(pick.value as KedushahRoleId), { signal })
  panel.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Escape') {
      e.preventDefault()
      callbacks.onClose()
    }
  }, { signal })
  container.append(panel)

  function renderLegend() {
    const t = labels[lang]
    const camp = era === 'mishkan' || era === 'shiloh' || era === 'givon'
    const names = legendNames(camp)
    legend.setAttribute('aria-label', t.title)
    if (role !== 'all') {
      const items: [string, string, boolean][] = [
        [spectrum[3], names[3][lang], active.level <= 3 && active.level > 0],
        [accessColors.permitted, t.permitted, active.level > 3 && kedushahAccess(active, role) === 'permitted'],
        [accessColors.conditional, t.conditional, active.level > 3 && kedushahAccess(active, role) === 'conditional'],
        [accessColors.restricted, t.restricted, active.level > 3 && kedushahAccess(active, role) === 'restricted'],
      ]
      legend.replaceChildren(...items.map(([color, label, current]) => {
        const li = document.createElement('li')
        if (current) li.className = 'is-active'
        const swatch = document.createElement('span')
        swatch.className = 'kd-swatch'
        swatch.style.background = color
        swatch.setAttribute('aria-hidden', 'true')
        li.append(swatch, document.createTextNode(label))
        return li
      }))
      return
    }
    const levels = [...new Set(areas.map(a => a.zone.level).filter(lv => lv > 0))].sort((a, b) => a - b)
    legend.replaceChildren(...levels.map(lv => {
      const li = document.createElement('li')
      if (lv === active.level) li.className = 'is-active'
      const swatch = document.createElement('span')
      swatch.className = 'kd-swatch'
      swatch.style.background = spectrum[lv]
      swatch.setAttribute('aria-hidden', 'true')
      li.append(swatch, document.createTextNode(names[lv][lang]))
      return li
    }))
  }

  function showZone() {
    const t = labels[lang]
    const eff = baseLang(lang)
    const locLevel = active.id === 'outside'
      ? OUTSIDE_COPY[lang]
      : (getLocaleKedushahLevel(lang, active.id)
        ?? (active.id === 'jerusalem' ? getLocaleKedushahLevel(lang, 'walled_cities') : undefined))
    law = korbanosLawForZone(active, x, z, era)
    panel.querySelector('summary span')!.textContent = t.korbanos
    badge.textContent = BADGE_LABELS[law.badge.en]?.[lang] ?? law.badge[eff]
    badge.style.background = law.tzafon ? spectrum[3] : '#ffffff14'
    badge.style.color = law.tzafon ? '#21180c' : active.level === 8 ? '#a8b3ff' : spectrum[active.level]
    panel.querySelector('.kd-slaughter')!.textContent = law.slaughter[eff]
    panel.querySelector('.kd-eating')!.textContent = law.eating[eff]
    panel.querySelector('details cite')!.textContent = law.source[eff]
    const camps = active.camp
    const access = kedushahAccess(active, role)
    panel.dataset.access = role === 'all' ? 'all' : access
    panel.style.setProperty('--kd-color', tint(active, role))
    panel.querySelector('.kd-level')!.textContent = camps ? t.camp : active.level ? t.level + ' ' + active.level : t.title
    panel.querySelector('strong')!.textContent = role === 'all' || !active.level ? '' : t[access]
    panel.querySelector('bdi')!.textContent = locLevel?.name ?? active[eff]
    const small = panel.querySelector('small')!
    small.lang = 'he'
    small.dir = 'rtl'
    small.textContent = isRtlLang(lang) ? '' : active.he
    panel.querySelector('p')!.textContent = role === 'all' && locLevel?.rule
      ? locLevel.rule
      : kedushahRule(active, role)[eff]
    panel.querySelector('footer cite')!.textContent = t.citation + '\n' + (camps ? t.camps : t.temple)
    renderLegend()
  }

  function localize() {
    const t = labels[lang]
    const eff = baseLang(lang)
    panel.lang = lang
    panel.dir = isRtlLang(lang) ? 'rtl' : 'ltr'
    panel.setAttribute('aria-label', t.title)
    close.setAttribute('aria-label', t.close)
    panel.querySelector('label span')!.textContent = t.role
    for (const { id, option, name } of options) {
      option.textContent = getLocaleKedushahRole(lang, id) ?? name[eff]
    }
    pick.value = role
    source.textContent = t.source
    showZone()
  }

  function rebuild() {
    if (mesh) {
      group.remove(mesh)
      mesh.geometry.dispose()
      mesh.material.dispose()
      mesh = undefined
    }
    if (!group.visible) return
    mesh = buildRibbons(areas, role)
    group.add(mesh)
    active = kedushahZoneAt(era, x, z, reading, y)
    showZone()
  }

  function setRole(next: KedushahRoleId) {
    if (next === role || disposed) return
    role = next
    pick.value = role
    rebuild()
  }

  localize()
  return {
    group,
    get enabled() { return group.visible },
    get role() { return role },
    setEnabled(on) {
      if (disposed || on === group.visible) return
      group.visible = on
      panel.hidden = panel.inert = !on
      rebuild()
    },
    setRole,
    setEra(next, shittah) {
      era = next
      reading = shittah
      areas = kedushahAreas(era, reading)
      rebuild()
    },
    setLanguage(next) {
      lang = next
      localize()
    },
    update(cameraAmos, walkerAmos) {
      if (!group.visible) return
      const point = walkerAmos ?? cameraAmos
      if (x === point[0] && y === point[1] && z === point[2]) return
      x = point[0]
      y = point[1]
      z = point[2]
      const zone = kedushahZoneAt(era, x, z, reading, y)
      if (active === zone && law === korbanosLawForZone(zone, x, z, era)) return
      active = zone
      showZone()
    },
    dispose() {
      disposed = true
      group.visible = false
      rebuild()
      group.removeFromParent()
      events.abort()
      panel.remove()
    },
  }
}
