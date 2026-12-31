/**
 * A small stand-in for the DOM, so that a test in Node can run the real page code: elements, simple selectors, events
 * with capture and bubbling, focus, boxes that the test sets, and a clock that moves only when the test moves it.
 * It is not a browser. What it does not know, it refuses, so that a test cannot pass by accident.
 */

export class MiniEvent {
  constructor(type, init = {}) {
    Object.assign(this, { bubbles: false, cancelable: false, isComposing: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false }, init);
    this.type = type;
    this.target = null;
    this.defaultPrevented = false;
    this.stopped = 0;
  }
  preventDefault() { if (this.cancelable) this.defaultPrevented = true; }
  stopPropagation() { this.stopped ||= 1; }
  stopImmediatePropagation() { this.stopped = 2; }
}

class MiniTarget {
  #listeners = [];
  addEventListener(type, fn, options = false) {
    const { capture = false, signal } = typeof options === 'object' ? options : { capture: options };
    if (signal?.aborted || this.#listeners.some((l) => l.type === type && l.fn === fn && l.capture === capture)) return;
    this.#listeners.push({ type, fn, capture });
    signal?.addEventListener('abort', () => this.removeEventListener(type, fn, capture));
  }
  removeEventListener(type, fn, options = false) {
    const capture = typeof options === 'object' ? Boolean(options.capture) : options;
    this.#listeners = this.#listeners.filter((l) => !(l.type === type && l.fn === fn && l.capture === capture));
  }
  get listenerCount() { return this.#listeners.length; }
  /** The next target on the way up. */
  get above() { return null; }
  dispatchEvent(event) {
    const path = [];
    for (let at = this; at; at = at.above) path.push(at);
    event.target = this;
    const call = (at, capture) => {
      for (const l of [...at.#listeners]) {
        if (event.stopped === 2) return;
        if (l.type === event.type && l.capture === capture && at.#listeners.includes(l)) l.fn.call(at, event);
      }
    };
    for (const at of [...path].reverse()) if (!event.stopped) call(at, true);
    for (const at of event.bubbles ? path : [this]) if (!event.stopped) call(at, false);
    return !event.defaultPrevented;
  }
}

// ---- Selectors: tag, #id, .class, [name], [name="value"], :not(...), :focus-visible, descendants and lists ----

/** Splits at `mark`, but not inside brackets, parentheses or quotes. */
function splitAt(text, mark) {
  const parts = [''];
  let depth = 0;
  let quote = '';
  for (const c of text) {
    if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'") quote = c;
    else if ('[('.includes(c)) depth++;
    else if ('])'.includes(c)) depth--;
    if (c === mark && depth === 0 && !quote) parts.push('');
    else parts[parts.length - 1] += c;
  }
  return parts.map((p) => p.trim()).filter(Boolean);
}

function matchesOne(node, compound) {
  const token = /\*|:not\(((?:[^()]|\([^()]*\))*)\)|:(focus-visible|focus)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]|([a-z][\w-]*)/giy;
  let at = 0;
  let fits = true;
  while (at < compound.length) {
    token.lastIndex = at;
    const m = token.exec(compound);
    if (!m) throw new Error(`miniDom does not know the selector ${compound}`);
    at = token.lastIndex;
    const [whole, not, state, id, className, name, value, tag] = m;
    if (whole === '*') continue;
    if (not !== undefined) fits &&= !node.matches(not);
    else if (state) fits &&= node.ownerDocument.activeElement === node && (state === 'focus' || node.ownerDocument.byKeyboard);
    else if (id !== undefined) fits &&= node.id === id;
    else if (className !== undefined) fits &&= node.classList.contains(className);
    else if (name !== undefined) fits &&= value === undefined ? node.hasAttribute(name) : node.getAttribute(name) === value;
    else fits &&= node.localName === tag.toLowerCase();
  }
  return fits;
}

function matches(node, selector) {
  return splitAt(selector, ',').some((one) => {
    const steps = splitAt(one, ' ');
    if (!matchesOne(node, steps.pop())) return false;
    let up = node.parentElement;
    while (steps.length) {
      const step = steps.pop();
      while (up && !matchesOne(up, step)) up = up.parentElement;
      if (!up) return false;
      up = up.parentElement;
    }
    return true;
  });
}

const kebab = (key) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export class MiniElement extends MiniTarget {
  #attributes = new Map();
  constructor(ownerDocument, tag, namespaceURI) {
    super();
    this.ownerDocument = ownerDocument;
    this.localName = tag;
    this.namespaceURI = namespaceURI;
    this.childNodes = [];
    this.parentElement = null;
    this.style = { setProperty(name, value) { this[name] = value; } };
    this.value = '';
    this.checked = false;
    this.scrollTop = 0;
    /** Where it stands, if the test says so: left, top, right, bottom. */
    this.box = null;
    this.dataset = new Proxy({}, {
      get: (_, key) => (typeof key === 'string' ? this.getAttribute(`data-${kebab(key)}`) ?? undefined : undefined),
      set: (_, key, value) => { this.setAttribute(`data-${kebab(key)}`, value); return true; },
      deleteProperty: (_, key) => { this.removeAttribute(`data-${kebab(key)}`); return true; },
    });
    this.classList = {
      contains: (name) => this.className.split(/\s+/).includes(name),
      add: (...names) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...names])].join(' '); },
      remove: (...names) => { this.className = this.className.split(/\s+/).filter((name) => name && !names.includes(name)).join(' '); },
      toggle: (name, on = !this.classList.contains(name)) => { this.classList[on ? 'add' : 'remove'](name); return on; },
    };
  }

  get above() { return this.parentElement ?? (this.ownerDocument.documentElement === this ? this.ownerDocument : null); }
  get tagName() { return this.localName.toUpperCase(); }
  get attributes() { return [...this.#attributes].map(([name, value]) => ({ name, value })); }
  getAttribute(name) { return this.#attributes.get(name) ?? null; }
  hasAttribute(name) { return this.#attributes.has(name); }
  setAttribute(name, value) { this.#attributes.set(name, String(value)); }
  removeAttribute(name) { this.#attributes.delete(name); }

  get tabIndex() {
    const given = this.getAttribute('tabindex');
    if (given !== null) return Number(given);
    return ['a', 'button', 'input', 'select', 'textarea'].includes(this.localName) ? 0 : -1;
  }

  get isConnected() { return this.ownerDocument.documentElement.contains(this); }
  get children() { return this.childNodes.filter((node) => node instanceof MiniElement); }
  get textContent() { return this.childNodes.map((node) => (typeof node === 'string' ? node : node.textContent)).join(''); }
  set textContent(text) { this.replaceChildren(...(text ? [text] : [])); }

  append(...nodes) {
    for (const node of nodes) {
      if (node instanceof MiniElement) {
        node.remove();
        node.parentElement = this;
        this.childNodes.push(node);
      } else {
        this.childNodes.push(String(node));
      }
    }
  }
  replaceChildren(...nodes) {
    for (const child of this.children) child.remove();
    this.childNodes = [];
    this.append(...nodes);
  }
  remove() {
    if (!this.parentElement) return;
    if (this.contains(this.ownerDocument.activeElement)) this.ownerDocument.activeElement = this.ownerDocument.body;
    this.parentElement.childNodes = this.parentElement.childNodes.filter((node) => node !== this);
    this.parentElement = null;
  }
  contains(other) {
    for (let at = other; at; at = at.parentElement) if (at === this) return true;
    return false;
  }

  matches(selector) { return matches(this, selector); }
  closest(selector) {
    for (let at = this; at; at = at.parentElement) if (at.matches(selector)) return at;
    return null;
  }
  querySelectorAll(selector) {
    const found = [];
    const walk = (node) => { for (const child of node.children) { if (child.matches(selector)) found.push(child); walk(child); } };
    walk(this);
    return found;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }

  get shown() { return this.isConnected && !this.closest('[hidden]'); }
  getBoundingClientRect() {
    const [left, top, right, bottom] = (this.shown && (typeof this.box === 'function' ? this.box() : this.box)) || [0, 0, 0, 0];
    return { left, top, right, bottom, x: left, y: top, width: right - left, height: bottom - top };
  }
  getClientRects() { return this.shown ? [this.getBoundingClientRect()] : []; }

  focus() {
    if (!this.shown || this.closest('[inert]') || (this.tabIndex < 0 && !this.hasAttribute('tabindex'))) return;
    this.ownerDocument.activeElement = this;
    this.dispatchEvent(new MiniEvent('focus'));
  }
  select() {}
  setSelectionRange(start, end) { [this.selectionStart, this.selectionEnd] = [start, end]; }
  /** A press. True unless the page stopped what the browser does next. */
  click() { return this.dispatchEvent(new MiniEvent('click', { bubbles: true, cancelable: true })); }
}
for (const [property, attribute] of [['id', 'id'], ['className', 'class'], ['lang', 'lang'], ['dir', 'dir'], ['type', 'type']]) {
  Object.defineProperty(MiniElement.prototype, property, {
    get() { return this.getAttribute(attribute) ?? ''; },
    set(value) { this.setAttribute(attribute, value); },
  });
}
for (const name of ['hidden', 'inert']) {
  Object.defineProperty(MiniElement.prototype, name, {
    get() { return this.hasAttribute(name); },
    set(on) { if (on) this.setAttribute(name, ''); else this.removeAttribute(name); },
  });
}

class MiniInput extends MiniElement {}
class MiniTextArea extends MiniElement {}

class MiniDocument extends MiniTarget {
  constructor(window) {
    super();
    this.defaultView = window;
    this.hidden = false;
    /** The last focus came from the keyboard, so `:focus-visible` holds. */
    this.byKeyboard = false;
    this.documentElement = this.createElement('html');
    this.body = this.createElement('body');
    this.documentElement.append(this.body);
    this.activeElement = this.body;
  }
  get above() { return this.defaultView; }
  createElement(tag) { return this.createElementNS('http://www.w3.org/1999/xhtml', tag); }
  createElementNS(namespace, tag) {
    const Kind = { input: MiniInput, textarea: MiniTextArea }[tag] ?? MiniElement;
    return new Kind(this, tag, namespace);
  }
  querySelectorAll(selector) {
    // `:modal` is for a <dialog>. There is none here.
    return selector === 'dialog:modal' ? [] : [this.documentElement, ...this.documentElement.querySelectorAll('*')].filter((node) => node.matches(selector));
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
}

/**
 * Fills an element from markup, for page code that writes `innerHTML`: tags with quoted or bare attributes, and text. There are no
 * entities, comments or scripts. `MiniElement` has no `innerHTML` of its own, so a test asks for this where it wants the parts.
 */
export function fillFromHtml(element, html) {
  element.replaceChildren();
  let at = element;
  for (const [, closing, tag, rest = '', text] of html.matchAll(/<(\/?)([a-z][\w-]*)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/giy)) {
    if (text !== undefined) { if (text.trim()) at.append(text.trim()); continue; }
    if (closing) { if (at.localName !== tag.toLowerCase()) throw new Error(`miniDom: </${tag}> closes <${at.localName}>`); at = at.parentElement; continue; }
    const node = element.ownerDocument.createElement(tag.toLowerCase());
    for (const [, name, value = ''] of rest.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) node.setAttribute(name, value);
    if (node.localName === 'input') node.value = node.getAttribute('value') ?? '';
    at.append(node);
    if (!['input', 'path', 'br', 'img'].includes(node.localName)) at = node;
  }
  if (at !== element) throw new Error(`miniDom: <${at.localName}> is not closed`);
}

class MiniStorage {
  #kept = new Map();
  getItem(key) { return this.#kept.get(key) ?? null; }
  setItem(key, value) { this.#kept.set(key, String(value)); }
  removeItem(key) { this.#kept.delete(key); }
}

/** `globals` are the names that page code expects. Put them on `globalThis` for the test, and take them off again. */
export function createMiniDom({ url = 'https://mikdash.app/', width = 1280, height = 800 } = {}) {
  const window = new MiniTarget();
  const document = new MiniDocument(window);
  let now = 1000;
  let lastId = 0;
  const timers = new Map();
  const start = (every) => (fn, ms = 0) => { timers.set(++lastId, { fn, at: now + ms, every: every ? Math.max(ms, 1) : 0 }); return lastId; };
  const stop = (id) => { timers.delete(id); };
  Object.assign(window, {
    document, location: new URL(url), innerWidth: width, innerHeight: height, localStorage: new MiniStorage(),
    setTimeout: start(false), setInterval: start(true), clearTimeout: stop, clearInterval: stop,
  });
  return {
    document,
    window,
    timers,
    /** Lets the time pass, and runs what is due in its order. */
    advance(ms) {
      const until = now + ms;
      for (;;) {
        const [id, next] = [...timers].filter(([, t]) => t.at <= until).sort(([a, s], [b, t]) => s.at - t.at || a - b)[0] ?? [];
        if (!next) break;
        now = Math.max(now, next.at);
        if (next.every) next.at += next.every; else timers.delete(id);
        next.fn();
      }
      now = until;
    },
    /** The computer sleeps: the time goes on, and no timer runs. */
    sleep(ms) {
      now += ms;
      for (const t of timers.values()) t.at += ms;
    },
    globals: {
      window,
      document,
      localStorage: window.localStorage,
      navigator: { onLine: true },
      performance: { now: () => now },
      getComputedStyle: (node) => ({ display: node.hidden ? 'none' : 'block', visibility: node.style.visibility || 'visible', pointerEvents: node.style.pointerEvents || 'auto' }),
      CSS: { escape: (text) => text },
      Element: MiniElement,
      HTMLElement: MiniElement,
      HTMLInputElement: MiniInput,
      HTMLTextAreaElement: MiniTextArea,
      Event: MiniEvent,
      KeyboardEvent: MiniEvent,
    },
  };
}
