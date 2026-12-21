/**
 * Language Review Workbench (`/translate`) entry point.
 *
 * Gated behind native Google OIDC auth in `worker/index.ts`. Regular reviewers may
 * only browse and submit suggestions for their assigned language(s); every
 * change remains pending until approved by an authorized approver (`isAdmin`),
 * who can also assign individual reviewers to specific languages.
 */
import {
  buildPreviewUrl,
  loadCoreCatalog,
  loadSourcesCatalog,
  SECTION_ORDER,
  type CatalogEntry,
} from './catalog';
import {
  reviewSectionLabel,
  reviewText,
  reviewValidationMessage,
  type ReviewUiLang,
} from './reviewStrings';
import {
  REVIEW_LANGS,
  validateTranslationSuggestion,
  type ReviewLang,
  type ReviewSection,
  type ValidationIssue,
} from './validation';

const DRAFTS_STORAGE_KEY = 'mikdash-lang-review-drafts-v1';
const PAGE_SIZE = 50;

const LANG_META: Readonly<Record<ReviewLang, { readonly short: string; readonly native: string; readonly dir: 'ltr' | 'rtl' }>> = {
  he: { short: 'HE', native: 'עברית', dir: 'rtl' },
  yi: { short: 'YI', native: 'אידיש', dir: 'rtl' },
  fr: { short: 'FR', native: 'Français', dir: 'ltr' },
  ru: { short: 'RU', native: 'Русский', dir: 'ltr' },
  es: { short: 'ES', native: 'Español', dir: 'ltr' },
  en: { short: 'EN', native: 'English', dir: 'ltr' },
};

const TARGET_LANG_ORDER: readonly ReviewLang[] = ['he', 'yi', 'fr', 'ru', 'es', 'en'];

type TabId = 'translate' | 'drafts' | 'submitted' | 'reviewers';
type StatusFilter = 'all' | 'drafts' | 'pending' | 'missing' | 'errors';
type ApprovalFilter = 'pending' | 'approved' | 'rejected' | 'all';
type ApprovalStatus = 'pending' | 'approved' | 'partial' | 'rejected';

interface DraftRecord {
  suggestedText: string;
  note: string;
}

interface StoredSuggestionItem {
  section: ReviewSection;
  key: string;
  currentText: string;
  suggestedText: string;
  englishText: string;
  note: string;
}

interface ReviewDecision {
  status: Exclude<ApprovalStatus, 'pending'>;
  decidedBy: string;
  decidedAt: string;
  comment: string;
  itemDecisions: Record<string, 'approved' | 'rejected'>;
}

interface StoredBatch {
  id: number;
  state: 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
  lang: ReviewLang;
  summary: string;
  reviewer: string;
  approvalStatus: ApprovalStatus;
  decision?: ReviewDecision;
  items: StoredSuggestionItem[];
}

interface ManagedReviewerEntry {
  email: string;
  langs: ReviewLang[];
  managedLangs: ReviewLang[];
  envLangs: ReviewLang[];
}

interface PendingMatch {
  batchId: number;
  reviewer: string;
  createdAt: string;
  approvalStatus: ApprovalStatus;
  suggestedText: string;
  note: string;
}

const OPEN_3D_ICON = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h7v7M13 3 6 10"/></svg>';

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (ch) => ESCAPES[ch]!);

function normalizeQuery(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u0591-\u05c7]/g, '')
    .replace(/["'״׳`’]/g, '')
    .trim();
}

function formatDate(iso: string, uiLang: ReviewUiLang): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toLocaleDateString(uiLang === 'he' ? 'he-IL' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function loadDraftsFromStorage(): Record<ReviewLang, Record<string, DraftRecord>> {
  const empty: Record<ReviewLang, Record<string, DraftRecord>> = {
    en: {},
    he: {},
    yi: {},
    fr: {},
    ru: {},
    es: {},
  };
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    for (const lang of REVIEW_LANGS) {
      const bucket = (parsed as Record<string, unknown>)[lang];
      if (!bucket || typeof bucket !== 'object') continue;
      for (const [id, item] of Object.entries(bucket as Record<string, unknown>)) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        if (typeof rec.suggestedText === 'string') {
          empty[lang][id] = {
            suggestedText: rec.suggestedText,
            note: typeof rec.note === 'string' ? rec.note : '',
          };
        }
      }
    }
  } catch {
    // Ignore storage errors (private mode / quota).
  }
  return empty;
}

function saveDraftsToStorage(drafts: Record<ReviewLang, Record<string, DraftRecord>>): void {
  try {
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore storage errors.
  }
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy.
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

function downloadJson(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 15_000);
}

class LanguageReviewApp {
  private readonly root: HTMLElement;
  private readonly listeners = new AbortController();
  private uiLang: ReviewUiLang = 'en';
  private targetLang: ReviewLang = 'fr';
  private tab: TabId = 'translate';
  private section: ReviewSection | 'all' = 'all';
  private statusFilter: StatusFilter = 'all';
  private approvalFilter: ApprovalFilter = 'all';
  private query = '';
  private page = 0;
  private batchSummary = '';
  private submitting = false;

  private coreCatalog: readonly CatalogEntry[] = [];
  private sourcesCatalog: readonly CatalogEntry[] = [];
  private catalogLoading = true;
  private sourcesLoading = false;
  private sourcesLoaded = false;

  private authState: 'pending' | 'ok' | 'local' | 'signed_out' | 'unavailable' = 'pending';
  private signingOut = false;
  private reviewerEmail = '';
  private isAdmin = false;
  private allowedLangs: ReviewLang[] = [...TARGET_LANG_ORDER];
  private dbConfigured = true;
  private canManageReviewers = false;

  private batches: StoredBatch[] = [];
  private batchesLoaded = false;
  private batchSelections = new Map<number, Set<string>>();
  private batchComments = new Map<number, string>();
  private pendingConfirm: { kind: 'clear-drafts' | 'reject-batch' | 'remove-reviewer'; batchId?: number; email?: string } | null = null;
  private hadConfirm = false;
  private decidingBatchId: number | null = null;

  private adminsList: string[] = [];
  private reviewersList: ManagedReviewerEntry[] = [];
  private reviewerFormEmail = '';
  private reviewerFormPassword = '';
  private reviewerFormLangs = new Set<ReviewLang>();
  private savingReviewer = false;
  private creatingInviteFor = '';
  private lastInvite: { email: string; url: string } | null = null;

  private passwordPanelOpen = false;
  private mustChangePassword = false;
  private currentPasswordInput = '';
  private newPasswordInput = '';
  private confirmPasswordInput = '';
  private savingPassword = false;

  private drafts: Record<ReviewLang, Record<string, DraftRecord>> = loadDraftsFromStorage();
  private banner: { kind: 'ok' | 'error'; text: string } | null = null;
  private bannerTimer = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get('lang');
    if (paramLang && (REVIEW_LANGS as readonly string[]).includes(paramLang)) {
      this.targetLang = paramLang as ReviewLang;
    }
    const uiParam = params.get('ui');
    if (uiParam === 'he' || uiParam === 'en') {
      this.uiLang = uiParam;
    } else if (this.targetLang === 'he') {
      this.uiLang = 'he';
    }
    this.bindEvents();
    this.render();
    void this.bootstrap();
  }

  dispose(): void {
    this.listeners.abort();
    window.clearTimeout(this.bannerTimer);
  }

  private async bootstrap(): Promise<void> {
    await Promise.all([
      this.loadCatalog(),
      this.loadReviewer(),
    ]);
    if (!this.mustChangePassword) {
      await this.loadSuggestions();
    }
  }

  private async loadCatalog(): Promise<void> {
    try {
      this.coreCatalog = await loadCoreCatalog();
    } catch (error) {
      console.error('translate: failed to load catalog', error);
      this.setBanner('error', reviewText(this.uiLang, 'authUnavailable'));
    } finally {
      this.catalogLoading = false;
      this.render();
      // Hydrate the Torah sources catalog immediately in the background so untranslated
      // counts per language cover all 14 sections (including sources) right away.
      void this.ensureSourcesCatalog();
    }
  }

  private async ensureSourcesCatalog(): Promise<void> {
    if (this.sourcesLoaded || this.sourcesLoading) return;
    this.sourcesLoading = true;
    this.render();
    try {
      this.sourcesCatalog = await loadSourcesCatalog();
      this.sourcesLoaded = true;
    } catch (error) {
      console.error('translate: failed to load sources catalog', error);
      this.setBanner('error', reviewText(this.uiLang, 'authUnavailable'));
    } finally {
      this.sourcesLoading = false;
      this.render();
    }
  }

  private async loadReviewer(): Promise<void> {
    try {
      const resp = await fetch('/translate/api/me', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
      });
      if (!resp.ok) {
        if (resp.status === 401) {
          this.authState = 'signed_out';
          this.render();
          return;
        }
        const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        this.authState = isLocal ? 'local' : 'unavailable';
        this.allowedLangs = [...TARGET_LANG_ORDER];
        this.render();
        return;
      }
      const data = (await resp.json()) as {
        ok?: boolean;
        reviewer?: { email?: string; isAdmin?: boolean; allowedLangs?: ReviewLang[] };
        mustChangePassword?: boolean;
        dbConfigured?: boolean;
        canManageReviewers?: boolean;
        autoPrConfigured?: boolean;
      };
      if (data.ok && data.reviewer?.email) {
        this.reviewerEmail = data.reviewer.email;
        this.isAdmin = Boolean(data.reviewer.isAdmin);
        this.mustChangePassword = Boolean(data.mustChangePassword);
        this.allowedLangs = Array.isArray(data.reviewer.allowedLangs)
          ? data.reviewer.allowedLangs
          : (this.isAdmin ? [...TARGET_LANG_ORDER] : []);
        this.dbConfigured = data.dbConfigured !== false;
        this.canManageReviewers = Boolean(data.canManageReviewers);
        this.authState = 'ok';
        if (this.allowedLangs.length > 0 && !this.allowedLangs.includes(this.targetLang)) {
          this.targetLang = this.allowedLangs[0]!;
        }
        if (this.mustChangePassword) {
          this.passwordPanelOpen = true;
        } else if (this.isAdmin) {
          this.approvalFilter = 'pending';
          void this.loadReviewers();
        }
      } else {
        this.authState = 'unavailable';
      }
    } catch {
      const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      this.authState = isLocal ? 'local' : 'unavailable';
      this.allowedLangs = [...TARGET_LANG_ORDER];
    }
    this.render();
  }

  private async loadSuggestions(): Promise<void> {
    try {
      const resp = await fetch('/translate/api/suggestions?state=all', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        ok?: boolean;
        dbConfigured?: boolean;
        autoPrConfigured?: boolean;
        batches?: StoredBatch[];
      };
      if (data.ok && Array.isArray(data.batches)) {
        this.batches = data.batches.map((b) => ({
          ...b,
          approvalStatus: b.approvalStatus ?? (b.state === 'closed' ? 'rejected' : 'pending'),
        }));
        for (const batch of this.batches) {
          if (!this.batchSelections.has(batch.id)) {
            this.batchSelections.set(batch.id, new Set(batch.items.map((it) => `${it.section}:${it.key}`)));
          }
        }
        this.dbConfigured = data.dbConfigured !== false;
        this.batchesLoaded = true;
        this.render();
      }
    } catch {
      // Leave existing batches untouched when offline or in local static mode.
    }
  }

  private async loadReviewers(): Promise<void> {
    if (!this.isAdmin) return;
    try {
      const resp = await fetch('/translate/api/reviewers', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        ok?: boolean;
        canManage?: boolean;
        admins?: string[];
        reviewers?: ManagedReviewerEntry[];
      };
      if (data.ok) {
        this.canManageReviewers = Boolean(data.canManage);
        this.adminsList = Array.isArray(data.admins) ? data.admins : [];
        this.reviewersList = Array.isArray(data.reviewers) ? data.reviewers : [];
        this.render();
      }
    } catch {
      // Ignore network errors while loading reviewer list.
    }
  }

  private visibleLangs(): readonly ReviewLang[] {
    if (this.authState === 'local' || this.isAdmin) return TARGET_LANG_ORDER;
    if (this.authState === 'ok') return this.allowedLangs;
    return TARGET_LANG_ORDER;
  }

  private hasNoAssignedLangs(): boolean {
    return this.authState === 'ok' && !this.isAdmin && this.allowedLangs.length === 0;
  }

  private allEntries(): readonly CatalogEntry[] {
    return this.sourcesLoaded ? [...this.coreCatalog, ...this.sourcesCatalog] : this.coreCatalog;
  }

  private entryMap(): Map<string, CatalogEntry> {
    const map = new Map<string, CatalogEntry>();
    for (const entry of this.allEntries()) map.set(entry.id, entry);
    return map;
  }

  private pendingIndex(lang: ReviewLang): Map<string, PendingMatch[]> {
    const map = new Map<string, PendingMatch[]>();
    for (const batch of this.batches) {
      if (batch.lang !== lang || batch.approvalStatus === 'rejected') continue;
      for (const item of batch.items) {
        const id = `${item.section}:${item.key}`;
        if (batch.decision?.itemDecisions[id] === 'rejected') continue;
        const list = map.get(id) ?? [];
        list.push({
          batchId: batch.id,
          reviewer: batch.reviewer,
          createdAt: batch.createdAt,
          approvalStatus: batch.decision?.itemDecisions[id] === 'approved' ? 'approved' : batch.approvalStatus,
          suggestedText: item.suggestedText,
          note: item.note,
        });
        map.set(id, list);
      }
    }
    return map;
  }

  private validateEntry(entry: CatalogEntry, lang: ReviewLang, draft: DraftRecord): readonly ValidationIssue[] {
    return validateTranslationSuggestion({
      lang,
      currentText: entry.values[lang],
      suggestedText: draft.suggestedText,
      englishText: entry.values.en,
    });
  }

  private draftCounts(lang: ReviewLang): { total: number; valid: number; errors: number } {
    const bucket = this.drafts[lang];
    const byId = this.entryMap();
    let total = 0;
    let valid = 0;
    let errors = 0;
    for (const [id, draft] of Object.entries(bucket)) {
      if (!draft.suggestedText.trim() && !draft.note.trim()) continue;
      total++;
      const entry = byId.get(id);
      if (!entry) continue;
      const issues = this.validateEntry(entry, lang, draft);
      if (issues.length === 0) valid++;
      else errors++;
    }
    return { total, valid, errors };
  }

  private submittedCount(lang: ReviewLang): number {
    return this.batches.filter((b) => b.lang === lang && (this.isAdmin ? b.approvalStatus === 'pending' : true)).length;
  }

  private missingCount(lang: ReviewLang): number {
    const entries = this.allEntries();
    let missing = 0;
    for (const entry of entries) {
      if (!entry.values[lang].trim()) missing++;
    }
    return missing;
  }

  private filteredEntries(): CatalogEntry[] {
    const entries = this.allEntries();
    const pending = this.pendingIndex(this.targetLang);
    const bucket = this.drafts[this.targetLang];
    const q = normalizeQuery(this.query);

    return entries.filter((entry) => {
      if (this.section !== 'all' && entry.section !== this.section) return false;
      const draft = bucket[entry.id];
      const hasDraft = Boolean(draft && (draft.suggestedText.trim() || draft.note.trim()));
      const hasPending = pending.has(entry.id);
      const isMissing = !entry.values[this.targetLang].trim();
      const hasError = hasDraft && this.validateEntry(entry, this.targetLang, draft!).length > 0;

      if (this.statusFilter === 'drafts' && !hasDraft) return false;
      if (this.statusFilter === 'pending' && !hasPending) return false;
      if (this.statusFilter === 'missing' && !isMissing) return false;
      if (this.statusFilter === 'errors' && !hasError) return false;

      if (q) {
        const hay = normalizeQuery([
          entry.key,
          entry.label,
          entry.values.en,
          entry.values.he,
          entry.values[this.targetLang],
          draft?.suggestedText ?? '',
        ].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  private setBanner(kind: 'ok' | 'error', text: string, ms = 7000): void {
    this.banner = { kind, text };
    window.clearTimeout(this.bannerTimer);
    if (ms > 0) {
      this.bannerTimer = window.setTimeout(() => {
        this.banner = null;
        this.syncBanner();
      }, ms);
    }
    this.syncBanner();
  }

  private syncBanner(): void {
    const node = this.root.querySelector<HTMLElement>('[data-rv="banner"]');
    if (!node) return;
    if (!this.banner) {
      node.hidden = true;
      node.textContent = '';
      node.dataset.kind = '';
      return;
    }
    node.hidden = false;
    node.dataset.kind = this.banner.kind;
    node.textContent = this.banner.text;
  }

  private setDraft(id: string, next: Partial<DraftRecord>): void {
    const bucket = this.drafts[this.targetLang];
    const current = bucket[id] ?? { suggestedText: '', note: '' };
    const merged: DraftRecord = {
      suggestedText: next.suggestedText ?? current.suggestedText,
      note: next.note ?? current.note,
    };
    if (!merged.suggestedText.trim() && !merged.note.trim()) {
      delete bucket[id];
    } else {
      bucket[id] = merged;
    }
    saveDraftsToStorage(this.drafts);
  }

  private syncCardInPlace(card: HTMLElement, entry: CatalogEntry): void {
    const draft = this.drafts[this.targetLang][entry.id];
    const hasDraft = Boolean(draft && (draft.suggestedText.trim() || draft.note.trim()));
    const issues = hasDraft ? this.validateEntry(entry, this.targetLang, draft!) : [];
    const hasError = issues.length > 0;

    card.classList.toggle('has-draft', hasDraft);
    card.classList.toggle('has-error', hasError);

    const statusBadge = card.querySelector<HTMLElement>('[data-rv="card-status"]');
    if (statusBadge) {
      if (!hasDraft) {
        statusBadge.hidden = true;
      } else {
        statusBadge.hidden = false;
        statusBadge.className = `rv-badge ${hasError ? 'is-error' : 'is-ok'}`;
        statusBadge.textContent = reviewText(this.uiLang, hasError ? 'badgeError' : 'badgeValid');
      }
    }

    const errList = card.querySelector<HTMLUListElement>('[data-rv="card-errors"]');
    if (errList) {
      errList.innerHTML = issues.map((issue) =>
        `<li>${escapeHtml(reviewValidationMessage(this.uiLang, issue.code, issue.expected, issue.actual))}</li>`,
      ).join('');
    }

    const submitBtn = card.querySelector<HTMLButtonElement>('[data-rv-action="submit-one"]');
    if (submitBtn) {
      submitBtn.disabled = !hasDraft || hasError || this.submitting;
    }
    const resetBtn = card.querySelector<HTMLButtonElement>('[data-rv-action="reset-draft"]');
    if (resetBtn) {
      resetBtn.disabled = !hasDraft;
    }

    this.syncCountersAndStickyBar();
  }

  private syncCountersAndStickyBar(): void {
    const counts = this.draftCounts(this.targetLang);
    const draftTabCount = this.root.querySelector<HTMLElement>('[data-rv="tab-drafts-count"]');
    if (draftTabCount) draftTabCount.textContent = String(counts.total);

    const sticky = this.root.querySelector<HTMLElement>('[data-rv="sticky"]');
    if (sticky) {
      const show = this.tab === 'translate' && counts.total > 0 && !this.hasNoAssignedLangs();
      sticky.hidden = !show;
      sticky.inert = !show;
      if (show) {
        const status = sticky.querySelector<HTMLElement>('[data-rv="sticky-status"]');
        if (status) {
          const draftLabel = counts.total === 1
            ? reviewText(this.uiLang, 'stickyDraftOne')
            : reviewText(this.uiLang, 'stickyDrafts', counts.total);
          status.innerHTML = `<span class="rv-badge is-draft">${escapeHtml(draftLabel)}</span>`
            + (counts.errors > 0
              ? ` <span class="rv-badge is-error">${escapeHtml(reviewText(this.uiLang, 'stickyErrors', counts.errors))}</span>`
              : '');
        }
        const submitAll = sticky.querySelector<HTMLButtonElement>('[data-rv-action="submit-batch"]');
        if (submitAll) {
          submitAll.disabled = this.submitting || counts.valid === 0 || counts.errors > 0;
          submitAll.textContent = this.submitting
            ? reviewText(this.uiLang, 'submitting')
            : counts.total === 1
              ? reviewText(this.uiLang, 'submitBatchOne')
              : reviewText(this.uiLang, 'submitBatch', counts.total);
        }
      }
    }
  }

  private buildSubmissionPayload(ids?: readonly string[]): {
    lang: ReviewLang;
    summary: string;
    items: StoredSuggestionItem[];
    errors: number;
  } {
    const byId = this.entryMap();
    const bucket = this.drafts[this.targetLang];
    const targetIds = ids ?? Object.keys(bucket);
    const items: StoredSuggestionItem[] = [];
    let errors = 0;

    for (const id of targetIds) {
      const draft = bucket[id];
      const entry = byId.get(id);
      if (!draft || !entry) continue;
      if (!draft.suggestedText.trim() && !draft.note.trim()) continue;
      const issues = this.validateEntry(entry, this.targetLang, draft);
      if (issues.length > 0) {
        errors++;
        continue;
      }
      items.push({
        section: entry.section,
        key: entry.key,
        currentText: entry.values[this.targetLang],
        suggestedText: draft.suggestedText.trim(),
        englishText: entry.values.en,
        note: draft.note.trim(),
      });
    }
    return {
      lang: this.targetLang,
      summary: this.batchSummary.trim(),
      items,
      errors,
    };
  }

  private async submitItems(ids?: readonly string[]): Promise<void> {
    if (this.submitting) return;
    const payload = this.buildSubmissionPayload(ids);
    if (payload.errors > 0 || payload.items.length === 0) {
      this.setBanner('error', reviewText(this.uiLang, 'submitFixErrors'));
      return;
    }
    this.submitting = true;
    this.syncCountersAndStickyBar();
    this.render();
    try {
      const resp = await fetch('/translate/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          lang: payload.lang,
          summary: payload.summary,
          items: payload.items,
        }),
      });
      const data = (await resp.json().catch(() => null)) as { ok?: boolean; id?: number; count?: number; error?: string } | null;
      if (!resp.ok || !data?.ok) {
        this.setBanner('error', reviewText(this.uiLang, 'submitFailed'));
        return;
      }
      const bucket = this.drafts[this.targetLang];
      for (const item of payload.items) {
        delete bucket[`${item.section}:${item.key}`];
      }
      if (!ids) this.batchSummary = '';
      saveDraftsToStorage(this.drafts);
      this.setBanner('ok', reviewText(this.uiLang, 'submitSuccess', data.count ?? payload.items.length, data.id ?? '—'));
      await this.loadSuggestions();
    } catch {
      this.setBanner('error', reviewText(this.uiLang, 'submitFailed'));
    } finally {
      this.submitting = false;
      this.render();
    }
  }

  private async decideBatch(batchId: number, decision: 'approved' | 'rejected'): Promise<void> {
    if (!this.isAdmin || this.decidingBatchId !== null) return;
    const batch = this.batches.find((b) => b.id === batchId);
    if (!batch) return;

    const selected = this.batchSelections.get(batchId) ?? new Set(batch.items.map((it) => `${it.section}:${it.key}`));
    const approvedKeys = decision === 'approved' ? [...selected] : undefined;
    if (decision === 'approved' && approvedKeys && approvedKeys.length === 0) {
      this.setBanner('error', reviewText(this.uiLang, 'decisionFailed'));
      return;
    }
    const comment = (this.batchComments.get(batchId) ?? '').trim();

    this.decidingBatchId = batchId;
    this.render();
    try {
      const resp = await fetch(`/translate/api/suggestions/${batchId}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          decision,
          ...(approvedKeys ? { approvedKeys } : {}),
          comment,
        }),
      });
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        approvalStatus?: ApprovalStatus;
        prDispatched?: boolean;
        prDispatchStatus?: string;
      } | null;
      if (resp.status === 409 || data?.error === 'already_decided') {
        this.setBanner('error', reviewText(this.uiLang, 'decisionAlreadyDecided'));
        await this.loadSuggestions();
        return;
      }
      if (!resp.ok || !data?.ok) {
        this.setBanner('error', reviewText(this.uiLang, 'decisionFailed'));
        return;
      }
      if (decision === 'rejected') {
        this.setBanner('ok', reviewText(this.uiLang, 'decisionRejectedOk', batchId));
      } else {
        const statusLabel = this.approvalStatusLabel(data.approvalStatus ?? 'approved');
        const msgKey = data.prDispatchStatus === 'dispatched' || data.prDispatched
          ? 'decisionApprovedPrOk'
          : data.prDispatchStatus === 'manual_required'
            ? 'decisionApprovedManualOk'
            : data.prDispatchStatus === 'too_large'
              ? 'decisionApprovedTooLargeOk'
              : data.prDispatchStatus === 'failed'
                ? 'decisionApprovedPrFailedOk'
                : 'decisionApprovedOk';
        this.setBanner('ok', reviewText(this.uiLang, msgKey, batchId, statusLabel));
      }
      this.batchComments.delete(batchId);
      await this.loadSuggestions();
    } catch {
      this.setBanner('error', reviewText(this.uiLang, 'decisionFailed'));
    } finally {
      this.decidingBatchId = null;
      this.render();
    }
  }

  private async saveReviewerAssignment(email: string, langs: ReviewLang[], isRemove: boolean): Promise<void> {
    if (!this.isAdmin || this.savingReviewer) return;
    const domEmail = isRemove ? '' : (this.root.querySelector<HTMLInputElement>('#rv-reviewer-email')?.value ?? '');
    const domPassword = isRemove ? '' : (this.root.querySelector<HTMLInputElement>('#rv-reviewer-password')?.value ?? '');
    const normalized = (email || domEmail).trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      this.setBanner('error', reviewText(this.uiLang, 'reviewerInvalidEmail'));
      this.render();
      return;
    }
    if (!isRemove && langs.length === 0) {
      this.setBanner('error', reviewText(this.uiLang, 'reviewerSelectLang'));
      this.render();
      return;
    }
    const password = isRemove ? '' : (this.reviewerFormPassword || domPassword);
    if (password.length > 0 && password.length < 10) {
      this.setBanner('error', reviewText(this.uiLang, 'reviewerPasswordTooShort'));
      this.render();
      return;
    }
    this.savingReviewer = true;
    this.render();
    try {
      const resp = await fetch('/translate/api/reviewers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: normalized,
          langs,
          ...(password.length > 0 ? { password } : {}),
        }),
      });
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        canManage?: boolean;
        admins?: string[];
        reviewers?: ManagedReviewerEntry[];
      } | null;
      if (!resp.ok || !data?.ok) {
        const errCode = data?.error ?? '';
        const msgKey = errCode === 'invalid_email' ? 'reviewerInvalidEmail'
          : errCode === 'password_too_short' ? 'reviewerPasswordTooShort'
          : errCode === 'password_too_long' ? 'reviewerPasswordTooLong'
          : errCode === 'password_too_weak' ? 'passwordTooWeak'
          : errCode === 'password_change_required' ? 'mustChangePasswordBody'
          : errCode === 'yiddish_migration_required' ? 'reviewerYiddishMigrationRequired'
          : errCode === 'db_not_configured' ? 'reviewersUnavailable'
          : 'reviewerSaveFailed';
        this.setBanner('error', reviewText(this.uiLang, msgKey));
        return;
      }
      this.canManageReviewers = Boolean(data.canManage);
      this.adminsList = Array.isArray(data.admins) ? data.admins : this.adminsList;
      this.reviewersList = Array.isArray(data.reviewers) ? data.reviewers : this.reviewersList;
      this.reviewerFormEmail = '';
      this.reviewerFormPassword = '';
      this.reviewerFormLangs.clear();
      this.setBanner('ok', reviewText(this.uiLang, isRemove ? 'reviewerRemoved' : 'reviewerSaved', normalized));
    } catch {
      this.setBanner('error', reviewText(this.uiLang, 'reviewerSaveFailed'));
    } finally {
      this.savingReviewer = false;
      this.render();
    }
  }

  private async createInviteLink(email: string): Promise<void> {
    if (!this.isAdmin || this.creatingInviteFor) return;
    const normalized = email.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      this.setBanner('error', reviewText(this.uiLang, 'reviewerInvalidEmail'));
      this.render();
      return;
    }
    this.creatingInviteFor = normalized;
    this.render();
    try {
      const resp = await fetch('/translate/api/reviewers/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: normalized }),
      });
      const data = (await resp.json().catch(() => null)) as { ok?: boolean; inviteUrl?: string } | null;
      if (!resp.ok || !data?.ok || !data.inviteUrl) {
        this.setBanner('error', reviewText(this.uiLang, 'inviteFailedMsg'));
        return;
      }
      this.lastInvite = { email: normalized, url: data.inviteUrl };
      const copied = await copyToClipboard(data.inviteUrl);
      this.setBanner('ok', reviewText(this.uiLang, copied ? 'inviteCopiedMsg' : 'inviteCreatedMsg', normalized));
    } catch {
      this.setBanner('error', reviewText(this.uiLang, 'inviteFailedMsg'));
    } finally {
      this.creatingInviteFor = '';
      this.render();
    }
  }

  private approvalStatusLabel(status: ApprovalStatus): string {
    if (status === 'approved') return reviewText(this.uiLang, 'statusApproved');
    if (status === 'partial') return reviewText(this.uiLang, 'statusPartial');
    if (status === 'rejected') return reviewText(this.uiLang, 'statusRejected');
    return reviewText(this.uiLang, 'statusPendingApproval');
  }

  private exportDraftsJson(): void {
    const payload = this.buildSubmissionPayload();
    if (payload.items.length === 0) {
      this.setBanner('error', reviewText(this.uiLang, 'submitFixErrors'));
      return;
    }
    downloadJson(`mikdash-translations-${this.targetLang}-drafts.json`, {
      lang: payload.lang,
      summary: payload.summary,
      exportedAt: new Date().toISOString(),
      items: payload.items,
    });
    this.setBanner('ok', reviewText(this.uiLang, 'exported'));
  }

  private async copyDraftsMarkdown(): Promise<void> {
    const payload = this.buildSubmissionPayload();
    if (payload.items.length === 0) {
      this.setBanner('error', reviewText(this.uiLang, 'submitFixErrors'));
      return;
    }
    const lines = [
      `# Translation Suggestions (${this.targetLang.toUpperCase()})`,
      '',
      ...(payload.summary ? [`**Summary:** ${payload.summary}`, ''] : []),
      '| Section | Key | Current | Suggested | Note |',
      '| --- | --- | --- | --- | --- |',
      ...payload.items.map((item) =>
        `| \`${item.section}\` | \`${item.key}\` | ${item.currentText.replace(/\|/g, '\\|')} | ${item.suggestedText.replace(/\|/g, '\\|')} | ${item.note.replace(/\|/g, '\\|')} |`,
      ),
    ];
    const ok = await copyToClipboard(lines.join('\n'));
    this.setBanner(ok ? 'ok' : 'error', reviewText(this.uiLang, ok ? 'copied' : 'copyFailed'));
  }

  private exportApprovedSuggestions(): void {
    const approved = this.batches.filter((b) => b.approvalStatus === 'approved' || b.approvalStatus === 'partial');
    downloadJson('mikdash-translation-suggestions-approved.json', {
      exportedAt: new Date().toISOString(),
      batches: approved,
    });
    this.setBanner('ok', reviewText(this.uiLang, 'exported'));
  }

  private bindEvents(): void {
    const { signal } = this.listeners;

    this.root.addEventListener('click', (event) => {
      const btn = (event.target as Element | null)?.closest<HTMLElement>('[data-rv-action]');
      if (!btn) return;
      const action = btn.dataset.rvAction;
      const id = btn.dataset.id ?? '';

      switch (action) {
        case 'set-ui-lang': {
          const next = btn.dataset.lang;
          if (next === 'en' || next === 'he') {
            this.uiLang = next;
            this.render();
          }
          break;
        }
        case 'set-target-lang': {
          const next = btn.dataset.lang;
          if (next && (REVIEW_LANGS as readonly string[]).includes(next) && this.visibleLangs().includes(next as ReviewLang)) {
            this.targetLang = next as ReviewLang;
            this.page = 0;
            this.render();
          }
          break;
        }
        case 'set-tab': {
          const next = btn.dataset.tab as TabId | undefined;
          if (next === 'translate' || next === 'drafts' || next === 'submitted' || (next === 'reviewers' && this.isAdmin)) {
            this.tab = next;
            if (next === 'reviewers' && this.isAdmin) void this.loadReviewers();
            this.render();
          }
          break;
        }
        case 'set-section': {
          const next = btn.dataset.section as ReviewSection | 'all' | undefined;
          if (next) {
            this.section = next;
            this.page = 0;
            if (next === 'sources') void this.ensureSourcesCatalog();
            this.render();
          }
          break;
        }
        case 'toggle-missing-only': {
          this.statusFilter = this.statusFilter === 'missing' ? 'all' : 'missing';
          this.page = 0;
          if (!this.sourcesLoaded) void this.ensureSourcesCatalog();
          this.render();
          break;
        }
        case 'prev-page':
          this.page = Math.max(0, this.page - 1);
          this.render();
          window.scrollTo({ top: 0, behavior: 'smooth' });
          break;
        case 'next-page':
          this.page += 1;
          this.render();
          window.scrollTo({ top: 0, behavior: 'smooth' });
          break;
        case 'copy-current': {
          const entry = this.entryMap().get(id);
          if (!entry) return;
          this.setDraft(id, { suggestedText: entry.values[this.targetLang] });
          const area = this.root.querySelector<HTMLTextAreaElement>(`textarea[data-rv-input="suggested"][data-id="${CSS.escape(id)}"]`);
          if (area) {
            area.value = entry.values[this.targetLang];
            area.focus({ preventScroll: true });
            const card = area.closest<HTMLElement>('.rv-card');
            if (card) this.syncCardInPlace(card, entry);
          } else {
            this.render();
          }
          break;
        }
        case 'use-suggestion': {
          const text = btn.dataset.text ?? '';
          const entry = this.entryMap().get(id);
          if (!entry) return;
          this.setDraft(id, { suggestedText: text });
          const area = this.root.querySelector<HTMLTextAreaElement>(`textarea[data-rv-input="suggested"][data-id="${CSS.escape(id)}"]`);
          if (area) {
            area.value = text;
            area.focus({ preventScroll: true });
            const card = area.closest<HTMLElement>('.rv-card');
            if (card) this.syncCardInPlace(card, entry);
          } else {
            this.render();
          }
          break;
        }
        case 'reset-draft':
        case 'remove-draft': {
          delete this.drafts[this.targetLang][id];
          saveDraftsToStorage(this.drafts);
          this.render();
          break;
        }
        case 'edit-draft': {
          const entry = this.entryMap().get(id);
          if (!entry) return;
          this.tab = 'translate';
          this.section = entry.section;
          this.statusFilter = 'drafts';
          this.query = entry.key;
          this.page = 0;
          this.render();
          break;
        }
        case 'submit-one':
          void this.submitItems([id]);
          break;
        case 'submit-batch':
          void this.submitItems();
          break;
        case 'export-json':
          this.exportDraftsJson();
          break;
        case 'copy-markdown':
          void this.copyDraftsMarkdown();
          break;
        case 'clear-drafts':
          this.pendingConfirm = { kind: 'clear-drafts' };
          this.render();
          break;
        case 'confirm-pending': {
          const pending = this.pendingConfirm;
          this.pendingConfirm = null;
          if (!pending) break;
          if (pending.kind === 'clear-drafts') {
            this.drafts[this.targetLang] = {};
            saveDraftsToStorage(this.drafts);
            this.render();
          } else if (pending.kind === 'reject-batch' && pending.batchId !== undefined) {
            void this.decideBatch(pending.batchId, 'rejected');
          } else if (pending.kind === 'remove-reviewer' && pending.email) {
            void this.saveReviewerAssignment(pending.email, [], true);
          }
          break;
        }
        case 'cancel-pending':
          this.pendingConfirm = null;
          this.render();
          break;
        case 'refresh-batches':
          void this.loadSuggestions();
          break;
        case 'export-approved':
          this.exportApprovedSuggestions();
          break;
        case 'set-approval-filter': {
          const next = btn.dataset.approval as ApprovalFilter | undefined;
          if (next === 'pending' || next === 'approved' || next === 'rejected' || next === 'all') {
            this.approvalFilter = next;
            this.render();
          }
          break;
        }
        case 'approve-batch': {
          const batchId = Number(btn.dataset.batchId);
          if (Number.isSafeInteger(batchId)) void this.decideBatch(batchId, 'approved');
          break;
        }
        case 'reject-batch': {
          const batchId = Number(btn.dataset.batchId);
          if (Number.isSafeInteger(batchId)) {
            this.pendingConfirm = { kind: 'reject-batch', batchId };
            this.render();
          }
          break;
        }
        case 'toggle-reviewer-lang': {
          const lang = btn.dataset.lang as ReviewLang | undefined;
          if (lang && (REVIEW_LANGS as readonly string[]).includes(lang)) {
            if (this.reviewerFormLangs.has(lang)) this.reviewerFormLangs.delete(lang);
            else this.reviewerFormLangs.add(lang);
            this.render();
          }
          break;
        }
        case 'save-reviewer':
          void this.saveReviewerAssignment(this.reviewerFormEmail, [...this.reviewerFormLangs], false);
          break;
        case 'edit-reviewer': {
          const email = btn.dataset.email ?? '';
          const entry = this.reviewersList.find((r) => r.email === email);
          if (entry) {
            this.reviewerFormEmail = entry.email;
            this.reviewerFormLangs = new Set(entry.managedLangs.length ? entry.managedLangs : entry.langs);
            this.render();
            this.root.querySelector<HTMLInputElement>('#rv-reviewer-email')?.focus();
          }
          break;
        }
        case 'remove-reviewer': {
          const email = btn.dataset.email ?? '';
          if (email) {
            this.pendingConfirm = { kind: 'remove-reviewer', email };
            this.render();
          }
          break;
        }
        case 'invite-reviewer': {
          const email = btn.dataset.email ?? this.reviewerFormEmail;
          if (email) void this.createInviteLink(email);
          break;
        }
        case 'sign-out': {
          if (this.signingOut) break;
          this.signingOut = true;
          this.render();
          void fetch('/auth/logout', { method: 'POST', credentials: 'same-origin' })
            .catch(() => undefined)
            .finally(() => {
              window.location.href = '/translate';
            });
          break;
        }
        case 'sign-out-all': {
          if (this.signingOut) break;
          this.signingOut = true;
          this.render();
          void fetch('/auth/logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ allSessions: true }),
          })
            .catch(() => undefined)
            .finally(() => {
              window.location.href = '/translate';
            });
          break;
        }
        case 'toggle-password-panel': {
          this.passwordPanelOpen = !this.passwordPanelOpen;
          if (!this.passwordPanelOpen) {
            this.currentPasswordInput = '';
            this.newPasswordInput = '';
            this.confirmPasswordInput = '';
          }
          this.render();
          if (this.passwordPanelOpen) {
            this.root.querySelector<HTMLInputElement>('#rv-pw-current')?.focus();
          }
          break;
        }
        case 'save-password': {
          void this.submitPasswordChange();
          break;
        }
      }
    }, { signal });

    this.root.addEventListener('input', (event) => {
      const target = event.target as HTMLInputElement | HTMLTextAreaElement | null;
      if (!target) return;
      const role = target.dataset.rvInput;
      if (!role) return;

      if (role === 'search') {
        this.query = target.value;
        this.page = 0;
        this.renderTranslateListOnly();
        return;
      }
      if (role === 'summary') {
        this.batchSummary = target.value;
        return;
      }
      if (role === 'reviewer-email') {
        this.reviewerFormEmail = target.value;
        return;
      }
      if (role === 'reviewer-password') {
        this.reviewerFormPassword = target.value;
        return;
      }
      if (role === 'pw-current') {
        this.currentPasswordInput = target.value;
        return;
      }
      if (role === 'pw-new') {
        this.newPasswordInput = target.value;
        return;
      }
      if (role === 'pw-confirm') {
        this.confirmPasswordInput = target.value;
        return;
      }
      if (role === 'decision-comment') {
        const batchId = Number(target.dataset.batchId);
        if (Number.isSafeInteger(batchId)) this.batchComments.set(batchId, target.value);
        return;
      }
      const id = target.dataset.id ?? '';
      if (!id) return;
      const entry = this.entryMap().get(id);
      if (!entry) return;

      if (role === 'suggested') {
        this.setDraft(id, { suggestedText: target.value });
      } else if (role === 'note') {
        this.setDraft(id, { note: target.value });
      }
      const card = target.closest<HTMLElement>('.rv-card');
      if (card) this.syncCardInPlace(card, entry);
    }, { signal });

    this.root.addEventListener('change', (event) => {
      const target = event.target as HTMLInputElement | HTMLSelectElement | null;
      if (!target) return;
      if (target.dataset.rvInput === 'status-filter') {
        this.statusFilter = target.value as StatusFilter;
        this.page = 0;
        this.render();
        return;
      }
      if (target.dataset.rvInput === 'approve-item') {
        const batchId = Number(target.dataset.batchId);
        const itemKey = target.dataset.itemKey ?? '';
        const checked = (target as HTMLInputElement).checked;
        if (!Number.isSafeInteger(batchId) || !itemKey) return;
        const set = this.batchSelections.get(batchId) ?? new Set<string>();
        if (checked) set.add(itemKey);
        else set.delete(itemKey);
        this.batchSelections.set(batchId, set);
        const approveBtn = this.root.querySelector<HTMLButtonElement>(`[data-rv-action="approve-batch"][data-batch-id="${batchId}"]`);
        const batch = this.batches.find((b) => b.id === batchId);
        if (approveBtn && batch) {
          approveBtn.disabled = set.size === 0 || this.decidingBatchId === batchId;
          approveBtn.textContent = set.size === batch.items.length
            ? reviewText(this.uiLang, 'approveBatch')
            : reviewText(this.uiLang, 'approveSelected', set.size);
        }
      }
    }, { signal });

    this.root.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest?.('.rv-tabs[role="tablist"]')) return;
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const tabs = [...this.root.querySelectorAll<HTMLButtonElement>('.rv-tabs [role="tab"]')];
      const cur = tabs.indexOf(target.closest<HTMLButtonElement>('[role="tab"]')!);
      if (cur < 0 || tabs.length === 0) return;
      event.preventDefault();
      event.stopPropagation();
      const dir = this.uiLang === 'he' ? -1 : 1;
      const nextIdx = event.key === 'Home' ? 0
        : event.key === 'End' ? tabs.length - 1
          : (cur + (event.key === 'ArrowRight' ? dir : -dir) + tabs.length) % tabs.length;
      const nextTab = tabs[nextIdx]?.dataset.tab as TabId | undefined;
      if (nextTab && (nextTab === 'translate' || nextTab === 'drafts' || nextTab === 'submitted' || (nextTab === 'reviewers' && this.isAdmin))) {
        this.tab = nextTab;
        if (nextTab === 'reviewers' && this.isAdmin) void this.loadReviewers();
        this.render();
        this.root.querySelector<HTMLButtonElement>(`.rv-tabs [data-tab="${nextTab}"]`)?.focus({ preventScroll: true });
      }
    }, { signal });
  }

  private async submitPasswordChange(): Promise<void> {
    if (this.savingPassword) return;
    if (this.newPasswordInput.length < 10) {
      this.setBanner('error', reviewText(this.uiLang, 'reviewerPasswordTooShort'));
      return;
    }
    if (this.newPasswordInput !== this.confirmPasswordInput) {
      this.setBanner('error', reviewText(this.uiLang, 'passwordMismatch'));
      return;
    }
    this.savingPassword = true;
    this.render();
    try {
      const resp = await fetch('/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          currentPassword: this.currentPasswordInput,
          newPassword: this.newPasswordInput,
        }),
      });
      const data = (await resp.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!resp.ok || !data?.ok) {
        const key = data?.error === 'password_too_weak'
          ? 'passwordTooWeak'
          : data?.error === 'password_unchanged'
            ? 'passwordUnchanged'
            : data?.error === 'password_too_short'
              ? 'reviewerPasswordTooShort'
              : 'passwordChangeFailed';
        this.setBanner('error', reviewText(this.uiLang, key));
        return;
      }
      const wasForced = this.mustChangePassword;
      this.currentPasswordInput = '';
      this.newPasswordInput = '';
      this.confirmPasswordInput = '';
      this.mustChangePassword = false;
      this.passwordPanelOpen = false;
      this.setBanner('ok', reviewText(this.uiLang, 'passwordUpdated'));
      if (wasForced) {
        void this.loadSuggestions();
        if (this.isAdmin) void this.loadReviewers();
      }
    } catch {
      this.setBanner('error', reviewText(this.uiLang, 'passwordChangeFailed'));
    } finally {
      this.savingPassword = false;
      this.render();
    }
  }

  private renderPasswordPanel(): string {
    if (this.authState !== 'ok' || (!this.passwordPanelOpen && !this.mustChangePassword)) return '';
    const u = this.uiLang;
    const forcedBanner = this.mustChangePassword
      ? `<div class="rv-note-strip" role="alert"><strong>${escapeHtml(reviewText(u, 'mustChangePasswordTitle'))}:</strong> ${escapeHtml(reviewText(u, 'mustChangePasswordBody'))}</div>`
      : '';
    return `<section class="rv-password-panel" aria-label="${escapeHtml(reviewText(u, this.mustChangePassword ? 'mustChangePasswordTitle' : 'changePassword'))}">
      ${forcedBanner}
      <div class="rv-password-grid">
        <div>
          <label class="rv-editor-label" for="rv-pw-current">${escapeHtml(reviewText(u, 'currentPasswordLabel'))}</label>
          <input id="rv-pw-current" type="password" class="rv-input" dir="ltr" autocomplete="current-password" data-rv-input="pw-current" value="${escapeHtml(this.currentPasswordInput)}" />
        </div>
        <div>
          <label class="rv-editor-label" for="rv-pw-new">${escapeHtml(reviewText(u, 'newPasswordLabel'))}</label>
          <input id="rv-pw-new" type="password" class="rv-input" dir="ltr" autocomplete="new-password" data-rv-input="pw-new" value="${escapeHtml(this.newPasswordInput)}" />
        </div>
        <div>
          <label class="rv-editor-label" for="rv-pw-confirm">${escapeHtml(reviewText(u, 'confirmPasswordLabel'))}</label>
          <input id="rv-pw-confirm" type="password" class="rv-input" dir="ltr" autocomplete="new-password" data-rv-input="pw-confirm" value="${escapeHtml(this.confirmPasswordInput)}" />
        </div>
      </div>
      <div class="rv-action-group">
        <button type="button" class="rv-btn rv-btn-primary" data-rv-action="save-password"${this.savingPassword ? ' disabled' : ''}>${escapeHtml(reviewText(u, this.savingPassword ? 'updatingPassword' : 'updatePassword'))}</button>
        ${this.mustChangePassword ? '' : `<button type="button" class="rv-btn" data-rv-action="toggle-password-panel"${this.savingPassword ? ' disabled' : ''}>${escapeHtml(reviewText(u, 'cancel'))}</button>`}
        <button type="button" class="rv-btn rv-btn-danger" data-rv-action="sign-out-all"${this.signingOut ? ' disabled' : ''}>${escapeHtml(reviewText(u, 'signOutAll'))}</button>
      </div>
    </section>`;
  }

  private renderAuthRow(): string {
    const u = this.uiLang;
    if (this.authState === 'ok') {
      const roleBadge = this.isAdmin
        ? `<span class="rv-badge is-role-admin">${escapeHtml(reviewText(u, 'roleApprover'))}</span>`
        : `<span class="rv-badge is-pending">${escapeHtml(reviewText(u, 'roleReviewer'))}</span>`;
      const langsBadge = !this.isAdmin && this.allowedLangs.length > 0
        ? `<span class="rv-auth-meta">${escapeHtml(reviewText(u, 'assignedLangsLabel'))}: ${this.allowedLangs.map((code) => `<span class="rv-badge" dir="ltr">${LANG_META[code].short}</span>`).join('')}</span>`
        : '';
      const repoMsg = this.dbConfigured
        ? ''
        : ` · ${escapeHtml(reviewText(u, 'storageNotConfigured'))}`;
      return `<div class="rv-auth-row" data-state="ok" role="status">
        <span class="rv-auth-dot" aria-hidden="true"></span>
        <span>${escapeHtml(reviewText(u, 'signedInAs'))}:</span>
        <span class="rv-auth-email" dir="ltr">${escapeHtml(this.reviewerEmail)}</span>${repoMsg}
        <span class="rv-auth-spacer"></span>
        <span class="rv-auth-meta">${roleBadge}${langsBadge}</span>
      </div>`;
    }
    if (this.authState === 'local') {
      return `<div class="rv-auth-row" data-state="warn" role="status">
        <span class="rv-auth-dot" aria-hidden="true"></span>
        <span>${escapeHtml(reviewText(u, 'authLocal'))}</span>
      </div>`;
    }
    if (this.authState === 'signed_out') {
      return `<div class="rv-auth-row" data-state="warn" role="status">
        <span class="rv-auth-dot" aria-hidden="true"></span>
        <span>${escapeHtml(reviewText(u, 'signInRequired'))}</span>
        <span class="rv-auth-spacer"></span>
        <a class="rv-btn rv-btn-primary" href="/translate${escapeHtml(window.location.search)}">${escapeHtml(reviewText(u, 'signInAction'))}</a>
      </div>`;
    }
    if (this.authState === 'unavailable') {
      return `<div class="rv-auth-row" data-state="warn" role="status">
        <span class="rv-auth-dot" aria-hidden="true"></span>
        <span>${escapeHtml(reviewText(u, 'authUnavailable'))}</span>
      </div>`;
    }
    return `<div class="rv-auth-row" data-state="pending" role="status">
      <span class="rv-auth-dot" aria-hidden="true"></span>
      <span>${escapeHtml(reviewText(u, 'authPending'))}</span>
    </div>`;
  }

  private renderCard(entry: CatalogEntry, pending: Map<string, PendingMatch[]>): string {
    const u = this.uiLang;
    const lang = this.targetLang;
    const targetMeta = LANG_META[lang];
    const draft = this.drafts[lang][entry.id];
    const hasDraft = Boolean(draft && (draft.suggestedText.trim() || draft.note.trim()));
    const issues = hasDraft ? this.validateEntry(entry, lang, draft!) : [];
    const hasError = issues.length > 0;
    const matches = pending.get(entry.id) ?? [];
    const currentText = entry.values[lang];
    const isMissing = !currentText.trim();
    const previewUrl = buildPreviewUrl(entry, lang);

    const statusBadgeHtml = hasDraft
      ? `<span class="rv-badge ${hasError ? 'is-error' : 'is-ok'}" data-rv="card-status">${escapeHtml(reviewText(u, hasError ? 'badgeError' : 'badgeValid'))}</span>`
      : `<span class="rv-badge" data-rv="card-status" hidden></span>`;

    const pendingBadge = matches.length > 0
      ? `<span class="rv-badge is-pending">${escapeHtml(reviewText(u, 'badgePending', matches.length))}</span>`
      : '';

    const missingBadge = isMissing
      ? `<span class="rv-badge is-missing">${escapeHtml(reviewText(u, 'badgeMissing'))}</span>`
      : '';

    const hebrewRefBox = lang !== 'he' && lang !== 'en'
      ? `<div class="rv-ref-box">
          <div class="rv-ref-label"><span>${escapeHtml(reviewText(u, 'hebrewRef'))}</span><span dir="ltr">HE</span></div>
          <p class="rv-ref-text is-he" lang="he" dir="rtl">${escapeHtml(entry.values.he || '—')}</p>
        </div>`
      : '';

    const currentBox = `<div class="rv-ref-box">
      <div class="rv-ref-label">
        <span>${escapeHtml(reviewText(u, 'currentText'))}</span>
        <span dir="ltr">${targetMeta.short}</span>
      </div>
      <p class="rv-ref-text${targetMeta.dir === 'rtl' ? ' is-he' : ''}${isMissing ? ' is-empty' : ''}" lang="${lang}" dir="${targetMeta.dir}">${escapeHtml(isMissing ? reviewText(u, 'emptyCurrent') : currentText)}</p>
    </div>`;

    const placeholderHint = entry.placeholders.length > 0
      ? `<span class="rv-placeholders">${escapeHtml(reviewText(u, 'placeholdersLabel'))}: <code dir="ltr">${escapeHtml(entry.placeholders.join(' '))}</code></span>`
      : '';

    const pendingBlock = matches.length > 0
      ? `<details class="rv-pending">
          <summary>${escapeHtml(reviewText(u, 'pendingTitle', matches.length))}</summary>
          ${matches.map((m) => `
            <div class="rv-pending-item">
              <div class="rv-pending-body">
                <p class="rv-ref-text${targetMeta.dir === 'rtl' ? ' is-he' : ''}" lang="${lang}" dir="${targetMeta.dir}">${escapeHtml(m.suggestedText)}</p>
                <div class="rv-pending-meta">
                  <span class="rv-badge ${m.approvalStatus === 'approved' ? 'is-approved' : 'is-pending'}">${escapeHtml(this.approvalStatusLabel(m.approvalStatus))}</span>
                  <span dir="ltr">#${m.batchId}</span> · <span dir="ltr">${escapeHtml(m.reviewer || '—')}</span> · ${escapeHtml(formatDate(m.createdAt, u))}
                  ${m.note ? ` · ${escapeHtml(m.note)}` : ''}
                </div>
              </div>
              <button type="button" class="rv-btn" data-rv-action="use-suggestion" data-id="${escapeHtml(entry.id)}" data-text="${escapeHtml(m.suggestedText)}">${escapeHtml(reviewText(u, 'copySuggestion'))}</button>
            </div>`).join('')}
        </details>`
      : '';

    return `<article class="rv-card${hasDraft ? ' has-draft' : ''}${hasError ? ' has-error' : ''}" data-card-id="${escapeHtml(entry.id)}">
      <div class="rv-card-head">
        <div class="rv-card-id">
          <span class="rv-badge">${escapeHtml(reviewSectionLabel(u, entry.section))}</span>
          <code class="rv-key" dir="ltr">${escapeHtml(entry.key)}</code>
          ${missingBadge}
          ${pendingBadge}
          ${statusBadgeHtml}
        </div>
        <a class="rv-link" href="${escapeHtml(previewUrl)}" target="_blank" rel="noopener">${escapeHtml(reviewText(u, 'openIn3d'))} ${OPEN_3D_ICON}</a>
      </div>

      <div class="rv-refs">
        <div class="rv-ref-box">
          <div class="rv-ref-label"><span>${escapeHtml(reviewText(u, 'englishRef'))}</span><span dir="ltr">EN</span></div>
          <p class="rv-ref-text" lang="en" dir="ltr">${escapeHtml(entry.values.en || '—')}</p>
        </div>
        ${hebrewRefBox}
        ${currentBox}
      </div>

      <div class="rv-editor-grid">
        <label class="rv-editor-label" for="sug-${escapeHtml(entry.id)}">
          <span>${escapeHtml(reviewText(u, 'suggestedText'))} (<span dir="ltr">${targetMeta.short}</span>)</span>
          ${placeholderHint}
        </label>
        <textarea
          id="sug-${escapeHtml(entry.id)}"
          class="rv-textarea"
          data-rv-input="suggested"
          data-id="${escapeHtml(entry.id)}"
          lang="${lang}"
          dir="${targetMeta.dir}"
          placeholder="${escapeHtml(reviewText(u, 'suggestedPlaceholder'))}"
        >${escapeHtml(draft?.suggestedText ?? '')}</textarea>
        <ul class="rv-errors" data-rv="card-errors" role="alert">${issues.map((issue) =>
          `<li>${escapeHtml(reviewValidationMessage(u, issue.code, issue.expected, issue.actual))}</li>`,
        ).join('')}</ul>
        <input
          type="text"
          class="rv-input"
          data-rv-input="note"
          data-id="${escapeHtml(entry.id)}"
          dir="${u === 'he' ? 'rtl' : 'ltr'}"
          aria-label="${escapeHtml(reviewText(u, 'reviewerNote'))}"
          placeholder="${escapeHtml(reviewText(u, 'reviewerNotePlaceholder'))}"
          value="${escapeHtml(draft?.note ?? '')}"
        />
      </div>

      <div class="rv-card-actions">
        <div class="rv-action-group">
          <button type="button" class="rv-btn" data-rv-action="copy-current" data-id="${escapeHtml(entry.id)}">${escapeHtml(reviewText(u, 'copyCurrent'))}</button>
          <button type="button" class="rv-btn" data-rv-action="reset-draft" data-id="${escapeHtml(entry.id)}"${hasDraft ? '' : ' disabled'}>${escapeHtml(reviewText(u, 'resetDraft'))}</button>
        </div>
        <div class="rv-action-group">
          <button type="button" class="rv-btn rv-btn-primary" data-rv-action="submit-one" data-id="${escapeHtml(entry.id)}"${!hasDraft || hasError || this.submitting ? ' disabled' : ''}>${escapeHtml(reviewText(u, 'submitOne'))}</button>
        </div>
      </div>

      ${pendingBlock}
    </article>`;
  }

  private renderTranslateListOnly(): void {
    const container = this.root.querySelector<HTMLElement>('[data-rv="translate-results"]');
    if (!container) {
      this.render();
      return;
    }
    container.innerHTML = this.renderTranslateResults();
  }

  private renderTranslateResults(): string {
    const u = this.uiLang;
    if (this.catalogLoading) {
      return `<div class="rv-empty" role="status">${escapeHtml(reviewText(u, 'loadingCatalog'))}</div>`;
    }
    if (this.section === 'sources' && this.sourcesLoading) {
      return `<div class="rv-empty" role="status">${escapeHtml(reviewText(u, 'loadingSources'))}</div>`;
    }

    const filtered = this.filteredEntries();
    const total = filtered.length;
    const maxPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
    if (this.page > maxPage) this.page = maxPage;

    const start = this.page * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);
    const pending = this.pendingIndex(this.targetLang);

    const hint = !this.sourcesLoaded && this.section === 'all'
      ? `<p class="rv-note-strip">${escapeHtml(reviewText(u, 'sourcesHint'))}</p>`
      : '';

    const pager = total > 0
      ? `<div class="rv-meta-bar">
          <span dir="ltr">${escapeHtml(reviewText(u, 'pageSummary', start + 1, start + slice.length, total))}</span>
          <div class="rv-pager">
            <button type="button" class="rv-btn" data-rv-action="prev-page"${this.page <= 0 ? ' disabled' : ''}>${escapeHtml(reviewText(u, 'prevPage'))}</button>
            <button type="button" class="rv-btn" data-rv-action="next-page"${this.page >= maxPage ? ' disabled' : ''}>${escapeHtml(reviewText(u, 'nextPage'))}</button>
          </div>
        </div>`
      : '';

    if (slice.length === 0) {
      return `${hint}<div class="rv-empty">${escapeHtml(reviewText(u, 'noEntries'))}</div>`;
    }

    return `${hint}${pager}<div class="rv-list">${slice.map((entry) => this.renderCard(entry, pending)).join('')}</div>${pager}`;
  }

  private renderTranslatePanel(): string {
    const u = this.uiLang;
    const lang = this.targetLang;
    const entries = this.allEntries();
    const sectionCounts = new Map<ReviewSection, number>();
    const sectionMissing = new Map<ReviewSection, number>();
    let totalMissing = 0;
    for (const entry of entries) {
      sectionCounts.set(entry.section, (sectionCounts.get(entry.section) ?? 0) + 1);
      if (!entry.values[lang].trim()) {
        totalMissing++;
        sectionMissing.set(entry.section, (sectionMissing.get(entry.section) ?? 0) + 1);
      }
    }
    const totalEntries = entries.length;
    const translated = totalEntries - totalMissing;
    const pct = totalEntries > 0 ? Math.round((translated / totalEntries) * 100) : 100;
    const coverageBar = totalEntries > 0
      ? `<div class="rv-coverage-bar" role="region" aria-label="${escapeHtml(reviewText(u, 'coverageSummary', translated, totalEntries, pct))}">
          <div class="rv-coverage-stats">
            <strong>${escapeHtml(LANG_META[lang].native)}</strong>
            <span>${escapeHtml(reviewText(u, 'coverageSummary', translated, totalEntries, pct))}</span>
            <div class="rv-coverage-track" aria-hidden="true"><div class="rv-coverage-fill" style="width:${pct}%"></div></div>
            ${totalMissing > 0
              ? `<span class="rv-badge is-missing">${escapeHtml(reviewText(u, 'untranslatedCount', totalMissing))}</span>`
              : `<span class="rv-badge is-ok">${escapeHtml(reviewText(u, 'allTranslated'))}</span>`}
          </div>
          ${totalMissing > 0
            ? `<button type="button" class="rv-pill" data-rv-action="toggle-missing-only" aria-pressed="${this.statusFilter === 'missing'}">
                ${escapeHtml(reviewText(u, 'showUntranslatedOnly'))}
                <span class="rv-count is-missing">${totalMissing}</span>
              </button>`
            : ''}
        </div>`
      : '';

    const sectionButtons = [
      `<button type="button" class="rv-pill" data-rv-action="set-section" data-section="all" aria-pressed="${this.section === 'all'}">${escapeHtml(reviewText(u, 'allSections'))} <span class="rv-count">${entries.length}</span>${totalMissing > 0 ? `<span class="rv-count is-missing" title="${escapeHtml(reviewText(u, 'sectionMissingTooltip', totalMissing))}">${totalMissing}</span>` : ''}</button>`,
      ...SECTION_ORDER.map((sec) => {
        const count = sectionCounts.get(sec);
        const miss = sectionMissing.get(sec) ?? 0;
        const countHtml = count !== undefined ? `<span class="rv-count">${count}</span>` : '';
        const missHtml = miss > 0
          ? `<span class="rv-count is-missing" title="${escapeHtml(reviewText(u, 'sectionMissingTooltip', miss))}">${miss}</span>`
          : '';
        return `<button type="button" class="rv-pill" data-rv-action="set-section" data-section="${sec}" aria-pressed="${this.section === sec}">${escapeHtml(reviewSectionLabel(u, sec))} ${countHtml}${missHtml}</button>`;
      }),
    ].join('');

    return `${coverageBar}<div class="rv-controls">
      <div class="rv-sections" role="group" aria-label="${escapeHtml(reviewText(u, 'allSections'))}">${sectionButtons}</div>
      <div class="rv-filter-row">
        <div class="rv-field-grow">
          <input
            type="search"
            class="rv-input"
            data-rv-input="search"
            aria-label="${escapeHtml(reviewText(u, 'searchLabel'))}"
            placeholder="${escapeHtml(reviewText(u, 'searchPlaceholder'))}"
            value="${escapeHtml(this.query)}"
          />
        </div>
        <div class="rv-field-select">
          <select class="rv-select" data-rv-input="status-filter" aria-label="${escapeHtml(reviewText(u, 'statusFilterLabel'))}">
            <option value="all"${this.statusFilter === 'all' ? ' selected' : ''}>${escapeHtml(reviewText(u, 'statusAll'))}</option>
            <option value="drafts"${this.statusFilter === 'drafts' ? ' selected' : ''}>${escapeHtml(reviewText(u, 'statusDrafts'))}</option>
            <option value="pending"${this.statusFilter === 'pending' ? ' selected' : ''}>${escapeHtml(reviewText(u, 'statusPending'))}</option>
            <option value="missing"${this.statusFilter === 'missing' ? ' selected' : ''}>${escapeHtml(reviewText(u, 'statusMissing'))}</option>
            <option value="errors"${this.statusFilter === 'errors' ? ' selected' : ''}>${escapeHtml(reviewText(u, 'statusErrors'))}</option>
          </select>
        </div>
      </div>
    </div>
    <div data-rv="translate-results">${this.renderTranslateResults()}</div>`;
  }

  private renderDraftsPanel(): string {
    const u = this.uiLang;
    const lang = this.targetLang;
    const targetMeta = LANG_META[lang];
    const bucket = this.drafts[lang];
    const byId = this.entryMap();
    const rows = Object.entries(bucket)
      .filter(([, d]) => d.suggestedText.trim() || d.note.trim())
      .map(([id, draft]) => ({ id, draft, entry: byId.get(id) }));

    const counts = this.draftCounts(lang);
    const submitLabel = this.submitting
      ? reviewText(u, 'submitting')
      : counts.total === 1
        ? reviewText(u, 'submitBatchOne')
        : reviewText(u, 'submitBatch', counts.total);

    if (rows.length === 0) {
      return `<div class="rv-panel-head"><h2>${escapeHtml(reviewText(u, 'draftsTitle', 0))}</h2></div>
      <div class="rv-empty">${escapeHtml(reviewText(u, 'draftsEmpty'))}</div>`;
    }

    const listHtml = rows.map(({ id, draft, entry }) => {
      if (!entry) return '';
      const issues = this.validateEntry(entry, lang, draft);
      const hasError = issues.length > 0;
      return `<article class="rv-card${hasError ? ' has-error' : ' has-draft'}">
        <div class="rv-card-head">
          <div class="rv-card-id">
            <span class="rv-badge">${escapeHtml(reviewSectionLabel(u, entry.section))}</span>
            <code class="rv-key" dir="ltr">${escapeHtml(entry.key)}</code>
            <span class="rv-badge ${hasError ? 'is-error' : 'is-ok'}">${escapeHtml(reviewText(u, hasError ? 'badgeError' : 'badgeValid'))}</span>
          </div>
          <div class="rv-action-group">
            <button type="button" class="rv-btn" data-rv-action="edit-draft" data-id="${escapeHtml(id)}">${escapeHtml(reviewText(u, 'editDraft'))}</button>
            <button type="button" class="rv-btn rv-btn-danger" data-rv-action="remove-draft" data-id="${escapeHtml(id)}">${escapeHtml(reviewText(u, 'removeDraft'))}</button>
          </div>
        </div>
        <div class="rv-diff-pair">
          <div class="rv-ref-box">
            <div class="rv-ref-label"><span>${escapeHtml(reviewText(u, 'currentText'))}</span></div>
            <p class="rv-ref-text${targetMeta.dir === 'rtl' ? ' is-he' : ''}" lang="${lang}" dir="${targetMeta.dir}">${escapeHtml(entry.values[lang] || reviewText(u, 'emptyCurrent'))}</p>
          </div>
          <div class="rv-ref-box">
            <div class="rv-ref-label"><span>${escapeHtml(reviewText(u, 'suggestedText'))}</span></div>
            <p class="rv-ref-text${targetMeta.dir === 'rtl' ? ' is-he' : ''}" lang="${lang}" dir="${targetMeta.dir}">${escapeHtml(draft.suggestedText)}</p>
          </div>
        </div>
        ${draft.note ? `<p class="rv-subtitle">${escapeHtml(reviewText(u, 'reviewerNote'))}: ${escapeHtml(draft.note)}</p>` : ''}
        ${issues.length > 0
          ? `<ul class="rv-errors">${issues.map((i) => `<li>${escapeHtml(reviewValidationMessage(u, i.code, i.expected, i.actual))}</li>`).join('')}</ul>`
          : ''}
      </article>`;
    }).join('');

    return `<div class="rv-panel-head">
      <h2>${escapeHtml(reviewText(u, 'draftsTitle', rows.length))}</h2>
    </div>
    <div class="rv-batch-tools">
      <label class="rv-editor-label" for="rv-batch-summary">${escapeHtml(reviewText(u, 'batchSummaryLabel'))}</label>
      <input
        id="rv-batch-summary"
        type="text"
        class="rv-input"
        data-rv-input="summary"
        maxlength="400"
        placeholder="${escapeHtml(reviewText(u, 'batchSummaryPlaceholder'))}"
        value="${escapeHtml(this.batchSummary)}"
      />
      <div class="rv-action-group">
        <button type="button" class="rv-btn rv-btn-primary" data-rv-action="submit-batch"${this.submitting || counts.valid === 0 || counts.errors > 0 ? ' disabled' : ''}>${escapeHtml(submitLabel)}</button>
        <button type="button" class="rv-btn" data-rv-action="export-json">${escapeHtml(reviewText(u, 'exportJson'))}</button>
        <button type="button" class="rv-btn" data-rv-action="copy-markdown">${escapeHtml(reviewText(u, 'copyMarkdown'))}</button>
        <button type="button" class="rv-btn rv-btn-danger" data-rv-action="clear-drafts">${escapeHtml(reviewText(u, 'clearDrafts'))}</button>
      </div>
      ${this.pendingConfirm?.kind === 'clear-drafts'
        ? `<div class="rv-confirm-bar" role="alertdialog" aria-label="${escapeHtml(reviewText(u, 'confirmClearDrafts'))}">
            <span>${escapeHtml(reviewText(u, 'confirmClearDrafts'))}</span>
            <div class="rv-action-group">
              <button type="button" class="rv-btn rv-btn-danger" data-rv-action="confirm-pending">${escapeHtml(reviewText(u, 'confirmActionBtn'))}</button>
              <button type="button" class="rv-btn" data-rv-action="cancel-pending">${escapeHtml(reviewText(u, 'cancel'))}</button>
            </div>
          </div>`
        : ''}
    </div>
    <div class="rv-list">${listHtml}</div>`;
  }

  private renderSubmittedPanel(): string {
    const u = this.uiLang;
    const filtered = this.batches.filter((b) => {
      if (b.lang !== this.targetLang) return false;
      if (this.approvalFilter === 'pending' && b.approvalStatus !== 'pending') return false;
      if (this.approvalFilter === 'approved' && b.approvalStatus !== 'approved' && b.approvalStatus !== 'partial') return false;
      if (this.approvalFilter === 'rejected' && b.approvalStatus !== 'rejected') return false;
      return true;
    });

    const hasApproved = this.batchesLoaded && this.batches.some((b) => b.approvalStatus === 'approved' || b.approvalStatus === 'partial');
    const filterBar = `<div class="rv-action-group" role="group">
      ${([
        ['pending', 'filterPending'],
        ['approved', 'filterApproved'],
        ['rejected', 'filterRejected'],
        ['all', 'filterAll'],
      ] as const).map(([state, labelKey]) => `
        <button type="button" class="rv-pill" data-rv-action="set-approval-filter" data-approval="${state}" aria-pressed="${this.approvalFilter === state}">
          ${escapeHtml(reviewText(u, labelKey))}
        </button>`).join('')}
      <button type="button" class="rv-btn" data-rv-action="refresh-batches">${escapeHtml(reviewText(u, 'refresh'))}</button>
      <button type="button" class="rv-btn" data-rv-action="export-approved"${hasApproved ? '' : ' disabled'}>${escapeHtml(reviewText(u, 'exportApprovedJson'))}</button>
    </div>`;

    const body = filtered.length === 0
      ? `<div class="rv-empty">${escapeHtml(reviewText(u, 'submittedEmpty'))}</div>`
      : `<div class="rv-list">${filtered.map((batch) => {
          const langMeta = LANG_META[batch.lang];
          const statusCls = batch.approvalStatus === 'approved'
            ? 'is-approved'
            : batch.approvalStatus === 'partial'
              ? 'is-partial'
              : batch.approvalStatus === 'rejected'
                ? 'is-rejected'
                : 'is-pending';
          const selected = this.batchSelections.get(batch.id) ?? new Set(batch.items.map((it) => `${it.section}:${it.key}`));
          const isDeciding = this.decidingBatchId === batch.id;
          const canDecide = this.isAdmin;
          const approveLabel = isDeciding
            ? reviewText(u, 'deciding')
            : selected.size === batch.items.length
              ? reviewText(u, 'approveBatch')
              : reviewText(u, 'approveSelected', selected.size);

          const decisionSummaryHtml = batch.decision
            ? `<div class="rv-decision-summary">
                <strong>${escapeHtml(reviewText(u, 'decidedByMeta'))}:</strong> <span dir="ltr">${escapeHtml(batch.decision.decidedBy || '—')}</span> · ${escapeHtml(formatDate(batch.decision.decidedAt, u))}
                ${batch.decision.comment ? ` — ${escapeHtml(batch.decision.comment)}` : ''}
              </div>`
            : (!this.isAdmin && batch.approvalStatus === 'pending'
              ? `<p class="rv-awaiting-note">${escapeHtml(reviewText(u, 'awaitingApproval'))}</p>`
              : '');

          const adminControlsHtml = canDecide
            ? `<div class="rv-decision-bar">
                <input
                  type="text"
                  class="rv-input"
                  data-rv-input="decision-comment"
                  data-batch-id="${batch.id}"
                  maxlength="600"
                  aria-label="${escapeHtml(reviewText(u, 'decisionCommentLabel'))}"
                  placeholder="${escapeHtml(reviewText(u, 'decisionCommentPlaceholder'))}"
                  value="${escapeHtml(this.batchComments.get(batch.id) ?? '')}"
                />
                <div class="rv-action-group">
                  <button type="button" class="rv-btn rv-btn-primary" data-rv-action="approve-batch" data-batch-id="${batch.id}"${isDeciding || selected.size === 0 ? ' disabled' : ''}>${escapeHtml(approveLabel)}</button>
                  <button type="button" class="rv-btn rv-btn-danger" data-rv-action="reject-batch" data-batch-id="${batch.id}"${isDeciding ? ' disabled' : ''}>${escapeHtml(reviewText(u, 'rejectBatch'))}</button>
                </div>
                ${this.pendingConfirm?.kind === 'reject-batch' && this.pendingConfirm.batchId === batch.id
                  ? `<div class="rv-confirm-bar" role="alertdialog" aria-label="${escapeHtml(reviewText(u, 'confirmRejectBatch', batch.id))}">
                      <span>${escapeHtml(reviewText(u, 'confirmRejectBatch', batch.id))}</span>
                      <div class="rv-action-group">
                        <button type="button" class="rv-btn rv-btn-danger" data-rv-action="confirm-pending">${escapeHtml(reviewText(u, 'confirmActionBtn'))}</button>
                        <button type="button" class="rv-btn" data-rv-action="cancel-pending">${escapeHtml(reviewText(u, 'cancel'))}</button>
                      </div>
                    </div>`
                  : ''}
              </div>`
            : '';

          return `<details class="rv-batch-card" open>
            <summary>
              <div class="rv-card-id">
                <span class="rv-badge ${statusCls}">${escapeHtml(this.approvalStatusLabel(batch.approvalStatus))}</span>
                <code class="rv-key" dir="ltr">#${batch.id}</code>
                <strong>${escapeHtml(batch.summary || reviewText(u, 'batchItemsCount', batch.items.length))}</strong>
              </div>
              <span class="rv-pending-meta">
                <span dir="ltr">${escapeHtml(batch.reviewer || '—')}</span> · ${escapeHtml(formatDate(batch.createdAt, u))} · ${escapeHtml(reviewText(u, 'batchItemsCount', batch.items.length))}
              </span>
            </summary>
            <div class="rv-batch-details">
              ${batch.items.map((item) => {
                const itemKey = `${item.section}:${item.key}`;
                const itemStatus = batch.decision?.itemDecisions[itemKey];
                const itemBadge = itemStatus === 'approved'
                  ? `<span class="rv-badge is-approved">${escapeHtml(reviewText(u, 'itemApproved'))}</span>`
                  : itemStatus === 'rejected'
                    ? `<span class="rv-badge is-rejected">${escapeHtml(reviewText(u, 'itemRejected'))}</span>`
                    : '';
                const checkbox = canDecide
                  ? `<label class="rv-check-item">
                      <input type="checkbox" data-rv-input="approve-item" data-batch-id="${batch.id}" data-item-key="${escapeHtml(itemKey)}"${selected.has(itemKey) ? ' checked' : ''} />
                      <span>${escapeHtml(reviewText(u, 'selectItemToApprove'))}</span>
                    </label>`
                  : '';
                return `<div class="rv-ref-box">
                  <div class="rv-ref-label">
                    <span class="rv-card-id">
                      ${checkbox}
                      <span class="rv-badge">${escapeHtml(reviewSectionLabel(u, item.section))}</span>
                      <code class="rv-key" dir="ltr">${escapeHtml(item.key)}</code>
                      ${itemBadge}
                    </span>
                    <span>${escapeHtml(reviewText(u, 'currentArrowSuggested'))}</span>
                  </div>
                  <div class="rv-diff-pair">
                    <p class="rv-ref-text${langMeta.dir === 'rtl' ? ' is-he' : ''}" lang="${batch.lang}" dir="${langMeta.dir}">${escapeHtml(item.currentText || reviewText(u, 'emptyCurrent'))}</p>
                    <p class="rv-ref-text${langMeta.dir === 'rtl' ? ' is-he' : ''}" lang="${batch.lang}" dir="${langMeta.dir}">${escapeHtml(item.suggestedText)}</p>
                  </div>
                  ${item.note ? `<p class="rv-pending-meta">${escapeHtml(item.note)}</p>` : ''}
                </div>`;
              }).join('')}
              ${decisionSummaryHtml}
              ${adminControlsHtml}
            </div>
          </details>`;
        }).join('')}</div>`;

    return `<div class="rv-panel-head">
      <h2>${escapeHtml(reviewText(u, 'submittedTitle'))}</h2>
      ${filterBar}
    </div>
    ${body}`;
  }

  private renderReviewersPanel(): string {
    const u = this.uiLang;
    const adminsHtml = this.adminsList.length > 0
      ? `<div class="rv-admins-box">
          <h3>${escapeHtml(reviewText(u, 'adminsHeading'))}</h3>
          <div class="rv-reviewer-langs">
            ${this.adminsList.map((email) => `<span class="rv-key" dir="ltr">${escapeHtml(email)}</span>`).join('')}
          </div>
        </div>`
      : '';

    const unavailableNote = !this.canManageReviewers
      ? `<p class="rv-note-strip">${escapeHtml(reviewText(u, 'reviewersUnavailable'))}</p>`
      : '';

    const langToggles = TARGET_LANG_ORDER.map((code) => {
      const meta = LANG_META[code];
      const active = this.reviewerFormLangs.has(code);
      return `<button type="button" class="rv-pill" data-rv-action="toggle-reviewer-lang" data-lang="${code}" aria-pressed="${active}">
        <span>${escapeHtml(meta.native)}</span>
        <span dir="ltr">${meta.short}</span>
      </button>`;
    }).join('');

    const formHtml = `<div class="rv-reviewer-form">
      <div class="rv-field-grow">
        <label class="rv-editor-label" for="rv-reviewer-email">${escapeHtml(reviewText(u, 'reviewerEmailLabel'))}</label>
        <input
          id="rv-reviewer-email"
          type="email"
          class="rv-input"
          dir="ltr"
          data-rv-input="reviewer-email"
          placeholder="${escapeHtml(reviewText(u, 'reviewerEmailPlaceholder'))}"
          value="${escapeHtml(this.reviewerFormEmail)}"
        />
      </div>
      <div class="rv-field-grow">
        <label class="rv-editor-label" for="rv-reviewer-password">${escapeHtml(reviewText(u, 'reviewerPasswordLabel'))}</label>
        <input
          id="rv-reviewer-password"
          type="password"
          class="rv-input"
          dir="ltr"
          autocomplete="new-password"
          data-rv-input="reviewer-password"
          placeholder="${escapeHtml(reviewText(u, 'reviewerPasswordPlaceholder'))}"
          value="${escapeHtml(this.reviewerFormPassword)}"
        />
        <small class="rv-subtitle">${escapeHtml(reviewText(u, 'reviewerPasswordFirstSignInHint'))}</small>
      </div>
      <div>
        <div class="rv-editor-label">${escapeHtml(reviewText(u, 'reviewerLangsLabel'))}</div>
        <div class="rv-reviewer-langs">${langToggles}</div>
      </div>
      <div class="rv-action-group">
        <button type="button" class="rv-btn rv-btn-primary" data-rv-action="save-reviewer"${this.savingReviewer || !this.canManageReviewers ? ' disabled' : ''}>
          ${escapeHtml(reviewText(u, this.savingReviewer ? 'savingReviewer' : 'saveReviewer'))}
        </button>
      </div>
    </div>`;

    const listHtml = this.reviewersList.length === 0
      ? `<div class="rv-empty">${escapeHtml(reviewText(u, 'reviewersEmpty'))}</div>`
      : `<div class="rv-list">${this.reviewersList.map((entry) => `
          <article class="rv-reviewer-card">
            <div class="rv-reviewer-info">
              <strong class="rv-key" dir="ltr">${escapeHtml(entry.email)}</strong>
              <div class="rv-reviewer-langs">
                ${entry.langs.map((code) => `<span class="rv-badge is-draft">${escapeHtml(LANG_META[code].native)} <span dir="ltr">${LANG_META[code].short}</span></span>`).join('')}
                ${entry.envLangs.length > 0 ? `<span class="rv-badge">${escapeHtml(reviewText(u, 'envManagedTag'))}</span>` : ''}
              </div>
            </div>
            <div class="rv-action-group">
              <button type="button" class="rv-btn" data-rv-action="invite-reviewer" data-email="${escapeHtml(entry.email)}"${this.creatingInviteFor || !this.canManageReviewers ? ' disabled' : ''}>${escapeHtml(reviewText(u, 'createInviteBtn'))}</button>
              <button type="button" class="rv-btn" data-rv-action="edit-reviewer" data-email="${escapeHtml(entry.email)}">${escapeHtml(reviewText(u, 'editReviewer'))}</button>
              <button type="button" class="rv-btn rv-btn-danger" data-rv-action="remove-reviewer" data-email="${escapeHtml(entry.email)}"${this.savingReviewer || !this.canManageReviewers || entry.managedLangs.length === 0 ? ' disabled' : ''}>${escapeHtml(reviewText(u, 'removeReviewer'))}</button>
            </div>
            ${this.pendingConfirm?.kind === 'remove-reviewer' && this.pendingConfirm.email === entry.email
              ? `<div class="rv-confirm-bar" role="alertdialog" aria-label="${escapeHtml(reviewText(u, 'confirmRemoveReviewer', entry.email))}">
                  <span>${escapeHtml(reviewText(u, 'confirmRemoveReviewer', entry.email))}</span>
                  <div class="rv-action-group">
                    <button type="button" class="rv-btn rv-btn-danger" data-rv-action="confirm-pending">${escapeHtml(reviewText(u, 'confirmActionBtn'))}</button>
                    <button type="button" class="rv-btn" data-rv-action="cancel-pending">${escapeHtml(reviewText(u, 'cancel'))}</button>
                  </div>
                </div>`
              : ''}
          </article>`).join('')}</div>`;

    const inviteBoxHtml = this.lastInvite
      ? `<div class="rv-note-strip">
          <strong>${escapeHtml(reviewText(u, 'inviteLinkLabel'))} (<span dir="ltr">${escapeHtml(this.lastInvite.email)}</span>):</strong>
          <input type="text" class="rv-input" dir="ltr" readonly value="${escapeHtml(this.lastInvite.url)}" aria-label="${escapeHtml(reviewText(u, 'inviteLinkLabel'))}" />
        </div>`
      : '';

    return `<div class="rv-panel-head">
      <div>
        <h2>${escapeHtml(reviewText(u, 'reviewersTitle'))}</h2>
        <p class="rv-subtitle">${escapeHtml(reviewText(u, 'reviewersSubtitle'))}</p>
      </div>
    </div>
    <p class="rv-note-strip">${escapeHtml(reviewText(u, 'accessPolicyReminder'))}</p>
    ${unavailableNote}
    ${inviteBoxHtml}
    ${adminsHtml}
    ${formHtml}
    ${listHtml}`;
  }

  private render(): void {
    const u = this.uiLang;
    document.documentElement.lang = u;
    document.documentElement.dir = u === 'he' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('translate', 'no');
    document.documentElement.classList.add('notranslate');
    document.title = `${reviewText(u, 'pageTitle')} · ${reviewText(u, 'kicker')}`;
    const skipLink = document.querySelector<HTMLAnchorElement>('.rv-skip-link');
    if (skipLink) skipLink.textContent = reviewText(u, 'skipToMain');

    const prevFocus = document.activeElement instanceof HTMLElement && this.root.contains(document.activeElement)
      ? document.activeElement
      : null;
    const prevSelector = (() => {
      if (!prevFocus) return '';
      if (prevFocus.id) return `#${CSS.escape(prevFocus.id)}`;
      if (prevFocus.dataset.rvInput) {
        let sel = `[data-rv-input="${CSS.escape(prevFocus.dataset.rvInput)}"]`;
        if (prevFocus.dataset.id) sel += `[data-id="${CSS.escape(prevFocus.dataset.id)}"]`;
        if (prevFocus.dataset.batchId) sel += `[data-batch-id="${CSS.escape(prevFocus.dataset.batchId)}"]`;
        if (prevFocus.dataset.itemKey) sel += `[data-item-key="${CSS.escape(prevFocus.dataset.itemKey)}"]`;
        return sel;
      }
      if (prevFocus.dataset.rvAction) {
        let sel = `[data-rv-action="${CSS.escape(prevFocus.dataset.rvAction)}"]`;
        for (const key of ['id', 'lang', 'tab', 'section', 'approval', 'batchId', 'email'] as const) {
          const val = prevFocus.dataset[key];
          if (val) {
            const attr = key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
            sel += `[data-${attr}="${CSS.escape(val)}"]`;
          }
        }
        return sel;
      }
      return '';
    })();
    const prevSelStart = prevFocus instanceof HTMLInputElement || prevFocus instanceof HTMLTextAreaElement ? prevFocus.selectionStart : null;
    const prevSelEnd = prevFocus instanceof HTMLInputElement || prevFocus instanceof HTMLTextAreaElement ? prevFocus.selectionEnd : null;
    const confirmOpened = this.pendingConfirm !== null && !this.hadConfirm;
    this.hadConfirm = this.pendingConfirm !== null;

    const visibleLangs = this.visibleLangs();
    const noLangs = this.hasNoAssignedLangs();
    const counts = this.draftCounts(this.targetLang);
    const pendingTotal = this.submittedCount(this.targetLang);
    const showSticky = !this.mustChangePassword && !noLangs && this.tab === 'translate' && counts.total > 0;

    const targetLangButtons = visibleLangs.map((code) => {
      const meta = LANG_META[code];
      const dc = this.draftCounts(code).total;
      const pc = this.submittedCount(code);
      const mc = !this.catalogLoading ? this.missingCount(code) : 0;
      const missingTitle = mc > 0
        ? reviewText(u, 'langUntranslatedTooltip', mc, meta.native)
        : reviewText(u, 'langCompleteTooltip', meta.native);
      return `<button type="button" class="rv-pill" data-rv-action="set-target-lang" data-lang="${code}" aria-pressed="${this.targetLang === code}" title="${escapeHtml(missingTitle)}">
        <span>${escapeHtml(meta.native)}</span>
        <span dir="ltr">${meta.short}</span>
        ${mc > 0 ? `<span class="rv-count is-missing" title="${escapeHtml(missingTitle)}">${mc}</span>` : ''}
        ${dc > 0 ? `<span class="rv-count is-gold">${dc}</span>` : ''}
        ${pc > 0 ? `<span class="rv-count is-ok">${pc}</span>` : ''}
      </button>`;
    }).join('');

    const langBarHtml = !this.mustChangePassword && visibleLangs.length > 0
      ? `<div class="rv-lang-bar" role="group" aria-label="${escapeHtml(reviewText(u, 'targetLangLabel'))}">
          <span class="rv-lang-bar-label">${escapeHtml(reviewText(u, 'targetLangLabel'))}:</span>
          ${targetLangButtons}
        </div>`
      : '';

    const mainContent = this.mustChangePassword
      ? '<main id="rv-main" tabindex="-1"></main>'
      : noLangs
      ? `<main id="rv-main" tabindex="-1"><div class="rv-empty">
          <h2>${escapeHtml(reviewText(u, 'noLangsTitle'))}</h2>
          <p>${escapeHtml(reviewText(u, 'noLangsBody'))}</p>
        </div></main>`
      : `<nav class="rv-tabs" role="tablist" aria-label="${escapeHtml(reviewText(u, 'pageTitle'))}">
          <button type="button" role="tab" class="rv-tab" id="tab-translate" aria-controls="panel-translate" aria-selected="${this.tab === 'translate'}" tabindex="${this.tab === 'translate' ? 0 : -1}" data-rv-action="set-tab" data-tab="translate">
            ${escapeHtml(reviewText(u, 'tabTranslate'))}
          </button>
          <button type="button" role="tab" class="rv-tab" id="tab-drafts" aria-controls="panel-drafts" aria-selected="${this.tab === 'drafts'}" tabindex="${this.tab === 'drafts' ? 0 : -1}" data-rv-action="set-tab" data-tab="drafts">
            ${escapeHtml(reviewText(u, 'tabDrafts'))}
            <span class="rv-count is-gold" data-rv="tab-drafts-count">${counts.total}</span>
          </button>
          <button type="button" role="tab" class="rv-tab" id="tab-submitted" aria-controls="panel-submitted" aria-selected="${this.tab === 'submitted'}" tabindex="${this.tab === 'submitted' ? 0 : -1}" data-rv-action="set-tab" data-tab="submitted">
            ${escapeHtml(reviewText(u, 'tabSubmitted'))}
            <span class="rv-count is-ok">${pendingTotal}</span>
          </button>
          ${this.isAdmin ? `<button type="button" role="tab" class="rv-tab" id="tab-reviewers" aria-controls="panel-reviewers" aria-selected="${this.tab === 'reviewers'}" tabindex="${this.tab === 'reviewers' ? 0 : -1}" data-rv-action="set-tab" data-tab="reviewers">
            ${escapeHtml(reviewText(u, 'tabReviewers'))}
            <span class="rv-count">${this.reviewersList.length}</span>
          </button>` : ''}
        </nav>

        <main id="rv-main" tabindex="-1">
          <section id="panel-translate" role="tabpanel" aria-labelledby="tab-translate"${this.tab === 'translate' ? '' : ' hidden inert'}>
            ${this.tab === 'translate' ? this.renderTranslatePanel() : ''}
          </section>
          <section id="panel-drafts" role="tabpanel" aria-labelledby="tab-drafts"${this.tab === 'drafts' ? '' : ' hidden inert'}>
            ${this.tab === 'drafts' ? this.renderDraftsPanel() : ''}
          </section>
          <section id="panel-submitted" role="tabpanel" aria-labelledby="tab-submitted"${this.tab === 'submitted' ? '' : ' hidden inert'}>
            ${this.tab === 'submitted' ? this.renderSubmittedPanel() : ''}
          </section>
          ${this.isAdmin ? `<section id="panel-reviewers" role="tabpanel" aria-labelledby="tab-reviewers"${this.tab === 'reviewers' ? '' : ' hidden inert'}>
            ${this.tab === 'reviewers' ? this.renderReviewersPanel() : ''}
          </section>` : ''}
        </main>`;

    this.root.innerHTML = `<div class="rv-shell">
      <header class="rv-header">
        <div class="rv-header-top">
          <div class="rv-brand">
            <p class="rv-kicker">${escapeHtml(reviewText(u, 'kicker'))}</p>
            <h1 class="rv-title">${escapeHtml(reviewText(u, 'pageTitle'))}</h1>
            <p class="rv-subtitle">${escapeHtml(reviewText(u, 'subtitle'))}</p>
          </div>
          <div class="rv-header-actions">
            <div class="rv-action-group" role="group" aria-label="${escapeHtml(reviewText(u, 'uiLangLabel'))}">
              <button type="button" class="rv-pill" data-rv-action="set-ui-lang" data-lang="en" aria-pressed="${u === 'en'}">EN</button>
              <button type="button" class="rv-pill" data-rv-action="set-ui-lang" data-lang="he" aria-pressed="${u === 'he'}">עברית</button>
            </div>
            <a class="rv-btn" href="/?lang=${encodeURIComponent(this.targetLang)}">${escapeHtml(reviewText(u, 'backToApp'))}</a>
            ${this.authState === 'ok' && !this.mustChangePassword ? `<button type="button" class="rv-btn" data-rv-action="toggle-password-panel" aria-expanded="${this.passwordPanelOpen}">${escapeHtml(reviewText(u, 'changePassword'))}</button>` : ''}
            ${this.authState === 'ok' ? `<button type="button" class="rv-btn" data-rv-action="sign-out"${this.signingOut ? ' disabled' : ''}>${escapeHtml(reviewText(u, this.signingOut ? 'signingOut' : 'signOut'))}</button>` : ''}
          </div>
        </div>

        ${this.renderAuthRow()}
        ${this.renderPasswordPanel()}
        ${langBarHtml}
      </header>

      <div class="rv-banner" data-rv="banner" role="status" aria-live="polite"${this.banner ? ` data-kind="${this.banner.kind}"` : ' hidden'}>${this.banner ? escapeHtml(this.banner.text) : ''}</div>
      ${mainContent}
      <footer class="rv-footer" aria-label="Legal">
        <a class="rv-link" href="/terms" target="_blank" rel="noopener">${escapeHtml(reviewText(u, 'termsOfService'))}</a>
        <span aria-hidden="true">·</span>
        <a class="rv-link" href="/privacy" target="_blank" rel="noopener">${escapeHtml(reviewText(u, 'privacyPolicy'))}</a>
        <span aria-hidden="true">·</span>
        <a class="rv-link" href="/LICENSE" target="_blank" rel="noopener">GNU GPL v3.0</a>
      </footer>
    </div>

    <div class="rv-sticky-bar" data-rv="sticky"${showSticky ? '' : ' hidden inert'}>
      <div class="rv-sticky-status" data-rv="sticky-status">
        <span class="rv-badge is-draft">${escapeHtml(counts.total === 1 ? reviewText(u, 'stickyDraftOne') : reviewText(u, 'stickyDrafts', counts.total))}</span>
        ${counts.errors > 0 ? `<span class="rv-badge is-error">${escapeHtml(reviewText(u, 'stickyErrors', counts.errors))}</span>` : ''}
      </div>
      <div class="rv-action-group">
        <button type="button" class="rv-btn" data-rv-action="set-tab" data-tab="drafts">${escapeHtml(reviewText(u, 'reviewDrafts'))}</button>
        <button type="button" class="rv-btn rv-btn-primary" data-rv-action="submit-batch"${this.submitting || counts.valid === 0 || counts.errors > 0 ? ' disabled' : ''}>
          ${escapeHtml(this.submitting
            ? reviewText(u, 'submitting')
            : counts.total === 1
              ? reviewText(u, 'submitBatchOne')
              : reviewText(u, 'submitBatch', counts.total))}
        </button>
      </div>
    </div>`;

    if (confirmOpened) {
      this.root.querySelector<HTMLElement>('.rv-confirm-bar [data-rv-action="cancel-pending"]')?.focus({ preventScroll: true });
    } else if (prevSelector) {
      const next = this.root.querySelector<HTMLElement>(prevSelector);
      if (next && !next.hasAttribute('disabled') && !next.closest('[hidden], [inert]')) {
        next.focus({ preventScroll: true });
        if ((next instanceof HTMLInputElement || next instanceof HTMLTextAreaElement)
          && prevSelStart !== null && prevSelEnd !== null) {
          try { next.setSelectionRange(prevSelStart, prevSelEnd); } catch { /* unsupported input type */ }
        }
      }
    }
  }
}

const root = document.getElementById('review-root');
if (root) {
  const app = new LanguageReviewApp(root);
  window.addEventListener('beforeunload', () => app.dispose(), { once: true });
}
