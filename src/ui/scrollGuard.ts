/**
 * Local container scrolling and root viewport scroll-lock utilities.
 *
 * Calling native `Element.prototype.scrollIntoView()` or `el.focus()` without
 * `{ preventScroll: true }` walks ancestor scroll containers — including
 * `#ui > .hud` when it uses `overflow: hidden` and off-screen drawers extend
 * its scroll box — which can slide `.hud-top` above `y = 0` out of reach.
 */

export interface LocalScrollOptions {
  readonly block?: 'nearest' | 'center' | 'none';
  readonly inline?: 'nearest' | 'center' | 'none';
  readonly behavior?: ScrollBehavior;
  readonly pad?: number;
}

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'radio',
  'range',
  'reset',
  'submit',
  'color',
  'file',
  'image',
]);

/**
 * Scroll ONLY `container` so `target` becomes visible inside it.
 * Never scrolls ancestor containers or the document viewport.
 */
export function scrollIntoContainer(
  target: Element | null | undefined,
  container: HTMLElement | null | undefined,
  options: LocalScrollOptions = {},
): void {
  if (!target || !container) return;
  const tRect = target.getBoundingClientRect();
  const cRect = container.getBoundingClientRect();
  if ((tRect.width === 0 && tRect.height === 0) || (cRect.width === 0 && cRect.height === 0)) return;

  const pad = options.pad ?? 8;
  const block = options.block ?? 'nearest';
  const inline = options.inline ?? 'none';

  let deltaY = 0;
  if (block !== 'none' && container.scrollHeight > container.clientHeight + 1) {
    if (block === 'center') {
      deltaY = (tRect.top + tRect.height / 2) - (cRect.top + cRect.height / 2);
    } else if (tRect.top < cRect.top + pad) {
      deltaY = tRect.top - (cRect.top + pad);
    } else if (tRect.bottom > cRect.bottom - pad) {
      // A target taller than the container shows its start, not its end.
      deltaY = Math.min(tRect.bottom - (cRect.bottom - pad), tRect.top - (cRect.top + pad));
    }
  }

  let deltaX = 0;
  if (inline !== 'none' && container.scrollWidth > container.clientWidth + 1) {
    if (inline === 'center') {
      deltaX = (tRect.left + tRect.width / 2) - (cRect.left + cRect.width / 2);
    } else if (tRect.left < cRect.left + pad) {
      deltaX = tRect.left - (cRect.left + pad);
    } else if (tRect.right > cRect.right - pad) {
      deltaX = tRect.right - (cRect.right - pad);
    }
  }

  if (Math.abs(deltaX) <= 0.5 && Math.abs(deltaY) <= 0.5) return;

  if (options.behavior === 'smooth' && typeof container.scrollBy === 'function') {
    container.scrollBy({ left: deltaX, top: deltaY, behavior: 'smooth' });
  } else if (typeof container.scrollBy === 'function') {
    container.scrollBy(deltaX, deltaY);
  } else {
    if (deltaY) container.scrollTop += deltaY;
    if (deltaX) container.scrollLeft += deltaX;
  }
}

/**
 * Find the nearest scrollable ancestor inside `boundary` (inclusive) and scroll
 * only that container so `target` is visible.
 */
export function scrollIntoLocalScrollParent(
  target: Element | null | undefined,
  boundary: HTMLElement | null | undefined,
  options: LocalScrollOptions = {},
): void {
  const wantBlock = (options.block ?? 'nearest') !== 'none';
  const wantInline = (options.inline ?? 'none') !== 'none';
  let node: HTMLElement | null = target?.parentElement ?? null;
  while (node && (!boundary || boundary.contains(node))) {
    const cs = getComputedStyle(node);
    const matchY = wantBlock && /(auto|scroll)/.test(cs.overflowY) && node.scrollHeight > node.clientHeight + 1;
    const matchX = wantInline && /(auto|scroll)/.test(cs.overflowX) && node.scrollWidth > node.clientWidth + 1;
    if (matchY || matchX) {
      scrollIntoContainer(target, node, options);
      return;
    }
    if (node === boundary) break;
    node = node.parentElement;
  }
}

function isTextInputFocused(): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return false;
  if (active.matches('textarea, select, [contenteditable=""], [contenteditable="true"]')) return true;
  if (active instanceof HTMLInputElement) {
    return !NON_TEXT_INPUT_TYPES.has((active.type || 'text').toLowerCase());
  }
  return false;
}

/**
 * Defense-in-depth runtime lock alongside CSS `overflow: clip`. Keeps `#ui`,
 * `.hud`, and the root document pinned at scroll (0, 0), and publishes the
 * clamped visual-viewport offset to `--hud-vv-top` so fixed/top chrome stays
 * reachable during iOS Safari keyboard or toolbar shifts.
 */
export function installViewportScrollLock(uiRoot: HTMLElement, hudRoot: HTMLElement): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  let rafId = 0;
  let timerA = 0;
  let timerB = 0;
  let lastVvTop = -1;

  const resetContainers = (): void => {
    for (const el of [uiRoot, hudRoot]) {
      if (el.scrollTop !== 0) el.scrollTop = 0;
      if (el.scrollLeft !== 0) el.scrollLeft = 0;
    }
  };

  const syncViewport = (): void => {
    resetContainers();
    const vv = window.visualViewport;
    const zoomed = Boolean(vv && vv.scale > 1.01);

    if (!zoomed && !isTextInputFocused()) {
      if (
        window.scrollY !== 0
        || window.scrollX !== 0
        || document.documentElement.scrollTop !== 0
        || document.documentElement.scrollLeft !== 0
        || document.body.scrollTop !== 0
        || document.body.scrollLeft !== 0
      ) {
        document.documentElement.scrollTop = 0;
        document.documentElement.scrollLeft = 0;
        document.body.scrollTop = 0;
        document.body.scrollLeft = 0;
        window.scrollTo(0, 0);
      }
    }

    let vvTop = 0;
    if (vv && !zoomed && vv.offsetTop > 0.5) {
      const maxOffset = Math.max(0, Math.floor((window.innerHeight || vv.height || 0) - 64));
      vvTop = Math.min(Math.round(vv.offsetTop), maxOffset);
    }

    if (vvTop !== lastVvTop) {
      lastVvTop = vvTop;
      document.documentElement.style.setProperty('--hud-vv-top', `${vvTop}px`);
    }
  };

  const cancelSettle = (): void => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (timerA) {
      window.clearTimeout(timerA);
      timerA = 0;
    }
    if (timerB) {
      window.clearTimeout(timerB);
      timerB = 0;
    }
  };

  const scheduleSettle = (): void => {
    cancelSettle();
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      syncViewport();
    });
    timerA = window.setTimeout(() => {
      timerA = 0;
      syncViewport();
    }, 80);
    timerB = window.setTimeout(() => {
      timerB = 0;
      syncViewport();
    }, 260);
  };

  const opts: AddEventListenerOptions = { signal, passive: true };
  hudRoot.addEventListener('scroll', resetContainers, opts);
  uiRoot.addEventListener('scroll', resetContainers, opts);
  window.addEventListener('scroll', syncViewport, opts);
  window.addEventListener('resize', syncViewport, opts);
  window.addEventListener('orientationchange', scheduleSettle, opts);
  document.addEventListener('focusout', scheduleSettle, opts);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncViewport, opts);
    window.visualViewport.addEventListener('scroll', syncViewport, opts);
  }

  syncViewport();

  return () => {
    controller.abort();
    cancelSettle();
    document.documentElement.style.setProperty('--hud-vv-top', '0px');
  };
}
