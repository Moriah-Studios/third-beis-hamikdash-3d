/**
 * Lazy-loaded interactive Character Card & Overheard Voices callout layer for living people
 * on Har HaBayis and in the Azarah (`0` bytes at startup).
 *
 * Respects Constitution Article IV (bilingual parity, 100% pure Hebrew, RTL logical CSS),
 * Gate 6 stacking (`--z-hud-ambient: 10` callouts, `--z-overlay-bar: 32` card — strictly
 * below `--z-drawer: 42` and `--z-modal: 52`), `display: none` / `inert` when hidden,
 * and portrait `>= 44×44` / landscape `>= 36×36` touch targets.
 */
import { baseLang, isRtlLang, t, type Lang } from '../data/i18n';
import type { LivingPersona, LiveWorldCallout } from '../data/livingPersonas';
import { createNarrator, formatNoVoiceNotice, type Narrator } from '../engine/narrator';

export interface PersonCardCallbacks {
  onInteract(personKey: string): void;
  onToggleFollow(personKey: string): void;
  onOpenSource(sourceId: string): void;
  onClose(): void;
  onSelectCallout(personKey: string, sourceId: string): void;
  onSpeakingChange?(speaking: boolean): void;
  onNoVoice?(msg: string): void;
  getOverheardVoices?(): boolean;
  onToggleOverheardVoices?(): void;
  /** Whether this person speaks in a scene of "Listen In" now. */
  canListenIn?(personKey: string, sourceId: string): boolean;
  onListenIn?(personKey: string, sourceId: string): void;
  isDrawerOrModalOpen(): boolean;
}

export interface PersonCardController {
  readonly openKey: string | null;
  readonly isOpen: boolean;
  show(personKey: string, persona: LivingPersona, phaseKey: string, following: boolean): void;
  updateLive(phaseKey: string, following: boolean): void;
  setLanguage(lang: Lang): void;
  updateCallouts(callouts: readonly LiveWorldCallout[], lang: Lang): void;
  close(): void;
  dispose(): void;
}

export function createPersonCardController(
  container: HTMLElement,
  initialLang: Lang,
  cb: PersonCardCallbacks,
): PersonCardController {
  let lang: Lang = initialLang;
  let openKey: string | null = null;
  let activePersona: LivingPersona | null = null;
  let activePhase = 'default';
  let isFollowing = false;
  let replied = false;
  let narrator: Narrator | null = null;
  let returnFocus: HTMLElement | null = null;
  let voiceNotice = '';

  // Floating overheard-voice pills (strictly z-index --z-hud-ambient = 10)
  const calloutLayer = document.createElement('div');
  calloutLayer.className = 'overheard-layer';
  calloutLayer.setAttribute('aria-live', 'polite');
  calloutLayer.setAttribute('aria-atomic', 'false');
  container.appendChild(calloutLayer);

  const pillPool: HTMLButtonElement[] = [];
  for (let i = 0; i < 2; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'overheard-pill';
    btn.hidden = true;
    btn.inert = true;
    btn.innerHTML = '<span class="overheard-speaker"></span><span class="overheard-line"></span>';
    btn.addEventListener('click', () => {
      const pk = btn.dataset.personKey;
      const src = btn.dataset.sourceId;
      if (pk && src) cb.onSelectCallout(pk, src);
    });
    calloutLayer.appendChild(btn);
    pillPool.push(btn);
  }

  // Docked Character Card (strictly z-index --z-overlay-bar = 32, below --z-drawer = 42)
  const card = document.createElement('aside');
  card.className = 'person-card hud-panel';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'false');
  card.setAttribute('aria-labelledby', 'person-card-title');
  card.hidden = true;
  card.inert = true;
  card.innerHTML = `
    <div class="person-card-head">
      <div class="person-card-titles">
        <span class="person-card-badge" data-pc="badge"></span>
        <h3 class="person-card-name" id="person-card-title" data-pc="name"></h3>
        <div class="person-card-meta" data-pc="meta"></div>
      </div>
      <button type="button" class="person-card-close" data-pc="close" aria-label="Close">×</button>
    </div>
    <p class="person-card-phase"><strong data-pc="nowLabel"></strong> <span data-pc="phase"></span></p>
    <p class="person-card-monologue" data-pc="monologue"></p>
    <p class="person-card-reply" data-pc="reply" hidden></p>
    <p class="person-card-reply" data-pc="voiceNotice" role="status" hidden></p>
    <div class="person-card-cite" data-pc="cite"></div>
    <div class="person-card-actions">
      <button type="button" class="person-card-btn person-card-primary" data-pc="interact"></button>
      <button type="button" class="person-card-btn" data-pc="listen" hidden></button>
      <button type="button" class="person-card-btn" data-pc="follow"></button>
      <button type="button" class="person-card-btn" data-pc="speak"></button>
      <button type="button" class="person-card-btn" data-pc="voices" hidden></button>
      <button type="button" class="person-card-btn" data-pc="source"></button>
    </div>
  `;
  container.appendChild(card);

  const q = <T extends HTMLElement>(key: string): T => card.querySelector<T>(`[data-pc="${key}"]`)!;
  const elBadge = q<HTMLElement>('badge');
  const elName = q<HTMLElement>('name');
  const elMeta = q<HTMLElement>('meta');
  const elNowLabel = q<HTMLElement>('nowLabel');
  const elPhase = q<HTMLElement>('phase');
  const elMonologue = q<HTMLElement>('monologue');
  const elReply = q<HTMLElement>('reply');
  const elVoiceNotice = q<HTMLElement>('voiceNotice');
  const elCite = q<HTMLElement>('cite');
  const btnClose = q<HTMLButtonElement>('close');
  const btnInteract = q<HTMLButtonElement>('interact');
  const btnListen = q<HTMLButtonElement>('listen');
  const btnFollow = q<HTMLButtonElement>('follow');
  const btnSpeak = q<HTMLButtonElement>('speak');
  const btnVoices = q<HTMLButtonElement>('voices');
  const btnSource = q<HTMLButtonElement>('source');

  const stopSpeech = (): void => {
    if (narrator?.speaking) narrator.stop();
    btnSpeak.setAttribute('aria-pressed', 'false');
    btnSpeak.textContent = t(lang, 'personReadAloud');
  };

  const render = (): void => {
    if (!activePersona) return;
    const b = baseLang(lang);
    card.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
    card.lang = lang;
    elBadge.hidden = !activePersona.isArchetype;
    elBadge.textContent = t(lang, 'personArchetypeBadge');
    elName.textContent = activePersona.name[b];
    elMeta.textContent = `${activePersona.role[b]} · ${activePersona.origin[b]}`;
    elNowLabel.textContent = t(lang, 'personDoingNow');
    const phaseTxt = activePersona.phaseLabels[activePhase] ?? activePersona.phaseLabels.default;
    elPhase.textContent = phaseTxt ? phaseTxt[b] : '';
    elMonologue.textContent = `“${activePersona.monologue[b]}”`;
    elReply.hidden = !replied;
    elReply.textContent = replied ? activePersona.interaction.reply[b] : '';
    elVoiceNotice.hidden = !voiceNotice;
    elVoiceNotice.textContent = voiceNotice;
    elCite.textContent = activePersona.citation[b];
    btnClose.setAttribute('aria-label', t(lang, 'personClose'));
    btnInteract.textContent = activePersona.interaction.label[b];
    btnListen.hidden = !(cb.onListenIn && openKey && cb.canListenIn?.(openKey, activePersona.sourceId));
    btnListen.textContent = t(lang, 'listenIn');
    btnListen.title = t(lang, 'listenInHint');
    btnFollow.textContent = t(lang, isFollowing ? 'personFollowing' : 'personFollow');
    btnFollow.setAttribute('aria-pressed', String(isFollowing));
    btnSpeak.textContent = t(lang, narrator?.speaking ? 'personStopReading' : 'personReadAloud');
    btnSpeak.setAttribute('aria-pressed', String(Boolean(narrator?.speaking)));
    const showVoicesCue = Boolean(cb.onToggleOverheardVoices && cb.getOverheardVoices && !cb.getOverheardVoices());
    btnVoices.hidden = !showVoicesCue;
    btnVoices.textContent = t(lang, 'overheardVoicesToggle');
    btnVoices.title = t(lang, 'overheardVoicesHint');
    btnSource.textContent = t(lang, 'personFullSource');
  };

  btnClose.addEventListener('click', () => {
    controller.close();
    cb.onClose();
  });
  btnInteract.addEventListener('click', () => {
    if (!openKey || !activePersona) return;
    replied = true;
    cb.onInteract(openKey);
    render();
  });
  btnListen.addEventListener('click', () => {
    if (openKey && activePersona) cb.onListenIn?.(openKey, activePersona.sourceId);
  });
  btnFollow.addEventListener('click', () => {
    if (!openKey) return;
    cb.onToggleFollow(openKey);
  });
  btnSpeak.addEventListener('click', () => {
    if (!activePersona) return;
    if (narrator?.speaking) {
      stopSpeech();
      return;
    }
    narrator ??= createNarrator({
      onSpeakingChange: (speaking) => {
        cb.onSpeakingChange?.(speaking);
        if (!speaking) {
          btnSpeak.setAttribute('aria-pressed', 'false');
          btnSpeak.textContent = t(lang, 'personReadAloud');
        }
      },
    });
    const b = baseLang(lang);
    if (!narrator.canSpeak(b)) {
      voiceNotice = formatNoVoiceNotice(lang, b);
      elVoiceNotice.hidden = false;
      elVoiceNotice.textContent = voiceNotice;
      btnSpeak.setAttribute('aria-pressed', 'false');
      btnSpeak.textContent = t(lang, 'personReadAloud');
      cb.onNoVoice?.(voiceNotice);
      return;
    }
    voiceNotice = '';
    elVoiceNotice.hidden = true;
    const spokenText = `${activePersona.name[b]}. ${activePersona.monologue[b]}`;
    btnSpeak.setAttribute('aria-pressed', 'true');
    btnSpeak.textContent = t(lang, 'personStopReading');
    narrator.speak(spokenText, b, () => {
      btnSpeak.setAttribute('aria-pressed', 'false');
      btnSpeak.textContent = t(lang, 'personReadAloud');
    });
  });
  btnVoices.addEventListener('click', () => {
    cb.onToggleOverheardVoices?.();
    render();
  });
  btnSource.addEventListener('click', () => {
    if (activePersona) cb.onOpenSource(activePersona.sourceId);
  });

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (ev.defaultPrevented || ev.key !== 'Escape' || !openKey || cb.isDrawerOrModalOpen()) return;
    ev.preventDefault();
    ev.stopPropagation();
    controller.close();
    cb.onClose();
  };
  window.addEventListener('keydown', onKeyDown);

  const controller: PersonCardController = {
    get openKey() { return openKey; },
    get isOpen() { return openKey !== null; },
    show(personKey, persona, phaseKey, following) {
      if (!openKey) {
        const focused = document.activeElement;
        returnFocus = focused instanceof HTMLElement && focused !== document.body && !card.contains(focused) ? focused : null;
      }
      if (openKey !== personKey) {
        stopSpeech();
        voiceNotice = '';
      }
      openKey = personKey;
      activePersona = persona;
      activePhase = phaseKey;
      isFollowing = following;
      replied = false;
      render();
      card.hidden = false;
      card.inert = false;
      btnClose.focus({ preventScroll: true });
    },
    updateLive(phaseKey, following) {
      if (!activePersona) return;
      if (phaseKey === activePhase && following === isFollowing) return;
      activePhase = phaseKey;
      isFollowing = following;
      render();
    },
    setLanguage(next) {
      lang = next;
      if (activePersona) render();
    },
    updateCallouts(callouts, nextLang) {
      lang = nextLang;
      const b = baseLang(nextLang);
      calloutLayer.dir = b === 'he' ? 'rtl' : 'ltr';
      for (let i = 0; i < pillPool.length; i++) {
        const pill = pillPool[i]!;
        const c = callouts[i];
        if (!c) {
          if (!pill.hidden) {
            pill.hidden = true;
            pill.inert = true;
          }
          continue;
        }
        pill.hidden = false;
        pill.inert = false;
        pill.dataset.personKey = c.personKey;
        pill.dataset.sourceId = c.sourceId;
        pill.classList.toggle('is-reply', c.isReply);
        pill.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        pill.style.opacity = c.opacity.toFixed(2);
        const sp = pill.firstElementChild as HTMLElement;
        const ln = pill.lastElementChild as HTMLElement;
        sp.textContent = c.speaker[b];
        ln.textContent = c.text[b];
      }
    },
    close() {
      const hadOpen = openKey !== null;
      stopSpeech();
      voiceNotice = '';
      openKey = null;
      activePersona = null;
      replied = false;
      card.hidden = true;
      card.inert = true;
      if (hadOpen) {
        const prev = returnFocus;
        returnFocus = null;
        const back = prev?.isConnected && !prev.closest('[hidden], [inert]') && prev.getClientRects().length
          ? prev
          : document.querySelector<HTMLElement>('[data-rail="explore"]');
        back?.focus({ preventScroll: true });
      }
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      returnFocus = null;
      openKey = null;
      stopSpeech();
      narrator?.dispose();
      narrator = null;
      calloutLayer.remove();
      card.remove();
    },
  };

  return controller;
}
