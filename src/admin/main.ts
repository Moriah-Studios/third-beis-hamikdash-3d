import { fmtDate, fmtDateTime, replyErrorText, syncErrorText, syncSummary, utcTitle, type FeedbackSyncResponse } from './format';

interface AdminUserRow {
  id: number;
  email: string;
  displayName: string;
  provider: string;
  role: string;
  emailVerified: boolean;
  marketingEmailsOptIn: boolean;
  emailConsentAt: string;
  tourCount: number;
  bookmarkCount: number;
  presetCount: number;
  createdAt: string;
  lastLoginAt: string;
}

interface AdminUsersStats {
  totalUsers: number;
  verifiedUsers: number;
  optedInUsers: number;
  googleUsers: number;
  totalTours: number;
  totalBookmarks: number;
  totalPresets: number;
}

interface AdminUsersResponse {
  ok: boolean;
  error?: string;
  adminEmail?: string;
  migration0006Applied?: boolean;
  stats?: AdminUsersStats;
  totalMatching?: number;
  limit?: number;
  offset?: number;
  users?: AdminUserRow[];
}

interface AdminFeedbackRow {
  id: number;
  userId: number | null;
  name: string;
  email: string;
  accountEmail: string;
  category: string;
  title: string;
  excerpt: string;
  publicIssueNumber: number | null;
  publicIssueUrl: string;
  sourceId: string;
  era: string;
  pageUrl: string;
  status: 'open' | 'replied' | 'archived';
  createdAt: string;
  lastRepliedAt: string;
  lastReplySubject: string;
  lastReplyBody: string;
  repliedBy: string;
  hasScreenshot: boolean;
  screenshotMime: string;
  consoleLogs: string;
  consoleLogCount: number;
}

interface AdminFeedbackStats {
  total: number;
  open: number;
  replied: number;
  archived: number;
  withEmail: number;
  signedIn: number;
}

interface AdminFeedbackResponse {
  ok: boolean;
  error?: string;
  adminEmail?: string;
  emailSendingConfigured?: boolean;
  stats?: AdminFeedbackStats;
  totalMatching?: number;
  limit?: number;
  offset?: number;
  items?: AdminFeedbackRow[];
}

type FeedbackStatus = AdminFeedbackRow['status'];

/** An unsent reply. Drafts live in memory only, one per feedback record. */
interface ReplyDraft {
  subject: string;
  message: string;
  replyTo: string;
}

type AdminTab = 'users' | 'feedback' | 'analytics';
type UserFilter = 'all' | 'opted_in' | 'verified' | 'unverified' | 'google' | 'password' | 'admins';
type FeedbackFilter = 'all' | 'open' | 'replied' | 'archived' | 'with_email' | 'signed_in';

const USER_FILTERS: ReadonlyArray<{ id: UserFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'opted_in', label: 'Email Opt-In' },
  { id: 'verified', label: 'Verified' },
  { id: 'unverified', label: 'Unverified' },
  { id: 'google', label: 'Google' },
  { id: 'password', label: 'Password' },
  { id: 'admins', label: 'Admins' },
];

const FEEDBACK_FILTERS: ReadonlyArray<{ id: FeedbackFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'replied', label: 'Replied' },
  { id: 'archived', label: 'Archived' },
  { id: 'with_email', label: 'With Email' },
  { id: 'signed_in', label: 'Signed-In' },
];

const FEEDBACK_STATUSES: ReadonlyArray<{ id: FeedbackStatus; label: string }> = [
  { id: 'open', label: 'Open' },
  { id: 'replied', label: 'Replied' },
  { id: 'archived', label: 'Archived' },
];

const PAGE_SIZE = 50;
/** The reply dialog cannot close while a reply is on its way, so a lost connection must end the wait. */
const REPLY_TIMEOUT_MS = 45_000;
/** A sync reads up to ten pages from GitHub. */
const SYNC_TIMEOUT_MS = 90_000;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string>,
  ...children: Array<Node | string | null | undefined>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  }
  for (const child of children) {
    if (child == null) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function safeHttpUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

/** `disabled` would drop keyboard focus from a control that is in use, so busy and end-of-list controls stay focusable. */
function setOff(control: HTMLElement, off: boolean): void {
  if (off) control.setAttribute('aria-disabled', 'true');
  else control.removeAttribute('aria-disabled');
}

const isOff = (control: HTMLElement): boolean => control.getAttribute('aria-disabled') === 'true';

function statCard(label: string, value: string): HTMLElement {
  return el('div', { class: 'adm-stat' }, el('p', { class: 'adm-stat-label' }, label), el('p', { class: 'adm-stat-val', dir: 'ltr' }, value));
}

/**
 * The screenshot, with a link to its full size and a download. When it can't be loaded, both links would lead to the same error,
 * so plain text and a button to try again take their place.
 */
function feedbackScreenshot(item: AdminFeedbackRow): HTMLElement {
  const href = `/api/admin/feedback/${item.id}/screenshot`;
  const ext = item.screenshotMime === 'image/webp' ? 'webp' : item.screenshotMime === 'image/png' ? 'png' : 'jpg';
  const view = el('div', { class: 'adm-screenshot' });
  const newImage = (): HTMLImageElement => el('img', { alt: `Screenshot for feedback #${item.id}` });
  let tries = 0;

  const showImage = (image: HTMLImageElement): HTMLAnchorElement => {
    const link = el('a', {
      href, target: '_blank', rel: 'noopener noreferrer', 'data-control': 'screenshot',
      'aria-label': 'Open full-size screenshot in a new tab',
    }, image);
    view.replaceChildren(
      link,
      el('a', { href, download: `feedback-${item.id}.${ext}`, class: 'adm-link-btn', 'data-control': 'download' }, 'Download screenshot'),
    );
    return link;
  };

  const showFailure = (): void => {
    const held = view.contains(document.activeElement);
    const status = el('p', { role: 'alert' }, 'Could not load this screenshot. It may have expired.');
    const retry = el('button', { type: 'button', class: 'adm-btn', 'data-control': 'retry-screenshot' }, 'Try again');
    retry.addEventListener('click', () => {
      if (isOff(retry)) return;
      setOff(retry, true);
      status.textContent = 'Loading screenshot…';
      const image = newImage();
      image.addEventListener('load', () => {
        const focused = document.activeElement === retry;
        const link = showImage(image);
        if (focused) link.focus();
      });
      image.addEventListener('error', () => {
        setOff(retry, false);
        status.textContent = 'Could not load this screenshot. It may have expired.';
      });
      // A new address, so that the browser asks the server again.
      image.src = `${href}?retry=${++tries}`;
    });
    view.replaceChildren(status, retry);
    if (held) retry.focus();
  };

  const image = newImage();
  image.addEventListener('error', showFailure);
  image.src = href;
  showImage(image);
  return view;
}

/** Attachments stay in the selected row. Don't request a private image until expanded. */
export function feedbackAttachments(item: AdminFeedbackRow): HTMLDetailsElement {
  const heading = el('summary', { 'data-control': 'attachments' },
    item.hasScreenshot ? el('span', { class: 'adm-badge is-gold' }, 'Screenshot') : null,
    item.consoleLogs ? el('span', { class: 'adm-badge' }, `Console (${item.consoleLogCount})`) : null,
  );
  const panel = el('details', { class: 'adm-attachments' }, heading);
  panel.addEventListener('toggle', () => {
    if (!panel.open || panel.childElementCount > 1) return;
    if (item.hasScreenshot) panel.append(feedbackScreenshot(item));
    if (item.consoleLogs) {
      const copy = el('button', { type: 'button', class: 'adm-btn', 'data-control': 'copy-log' }, 'Copy');
      const status = el('span', { role: 'status' });
      const text = el('pre', { tabindex: '0', 'data-control': 'log-text' }, item.consoleLogs);
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(item.consoleLogs);
          status.textContent = 'Copied';
        } catch {
          status.textContent = 'Copy unavailable. Select the text below.';
          text.focus();
        }
      });
      panel.append(el('details', { class: 'adm-console' },
        el('summary', { 'data-control': 'console' }, 'Private Console Output'),
        el('div', { class: 'adm-badges' }, copy, status), text,
      ));
    }
  });
  return panel;
}

function mountAdmin(): void {
  const root = document.getElementById('admin-root');
  if (!root) return;

  const tab = new URLSearchParams(window.location.search).get('tab');
  let activeTab: AdminTab = tab === 'feedback' || tab === 'analytics' ? tab : 'users';
  let adminEmail = '';

  // Users state
  let userQuery = '';
  let userFilter: UserFilter = 'all';
  let userOffset = 0;
  let userLoading = true;
  let userError = '';
  let userData: AdminUsersResponse | null = null;
  let userSearchTimer: number | undefined;
  let userFetchToken = 0;

  // Feedback state
  let fbQuery = '';
  let fbFilter: FeedbackFilter = 'all';
  let fbOffset = 0;
  let fbLoading = true;
  let fbError = '';
  let fbStatusNotice = '';
  /** The last action worked, but its note also names a problem. */
  let fbNoticeWarns = false;
  let fbSyncing = false;
  let fbData: AdminFeedbackResponse | null = null;
  let fbSearchTimer: number | undefined;
  let fbFetchToken = 0;

  // Reply modal state
  let replyTarget: AdminFeedbackRow | null = null;
  let replySending = false;
  let replyError = '';
  /** Where the record stood in the table, in case it leaves the list while the dialog is open. */
  let replyRowIndex = 0;
  const replyDrafts = new Map<number, ReplyDraft>();

  // Row actions
  /** Statuses chosen in the table but not saved yet, so a refresh does not drop them. */
  const pendingStatus = new Map<number, FeedbackStatus>();
  const busyRows = new Set<number>();

  const shell = el('div', { class: 'adm-shell' });
  const headerSub = el('p', { class: 'adm-sub' }, 'Loading administrator session…');
  const signOutBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Sign out');
  signOutBtn.addEventListener('click', () => {
    signOutBtn.disabled = true;
    void fetch('/auth/logout', { method: 'POST', credentials: 'same-origin' })
      .finally(() => { window.location.assign('/admin'); });
  });

  const head = el(
    'header',
    { class: 'adm-head' },
    el(
      'div',
      {},
      el('p', { class: 'adm-kicker' }, 'The Third Beis HaMikdash 3D'),
      el('h1', {}, 'Admin Console'),
      headerSub,
    ),
    el(
      'nav',
      { class: 'adm-nav', 'aria-label': 'Admin navigation' },
      el('a', { class: 'adm-link-btn', href: '/' }, '3D Viewer'),
      el('a', { class: 'adm-link-btn', href: '/translate' }, 'Translations'),
      signOutBtn,
    ),
  );

  const usersCountBadge = el('span', { class: 'adm-tab-badge' }, '0');
  const fbOpenBadge = el('span', { class: 'adm-tab-badge is-gold' }, '0');
  const tabs: AdminTab[] = ['users', 'feedback', 'analytics'];
  const makeTab = (id: AdminTab, label: string, badge?: HTMLElement) => el('button', {
    type: 'button', role: 'tab', id: 'adm-tab-' + id, class: 'adm-tab', 'aria-controls': 'adm-panel-' + id,
  }, label, badge);
  const buttons = {
    users: makeTab('users', 'User Accounts ', usersCountBadge),
    feedback: makeTab('feedback', 'Feedback ', fbOpenBadge),
    analytics: makeTab('analytics', 'Analytics'),
  };
  const tabList = el('div', { class: 'adm-tabs', role: 'tablist', 'aria-label': 'Admin sections' }, ...Object.values(buttons));
  const analytics = analyticsPanel();

  function setActiveTab(next: AdminTab): void {
    if (activeTab === next) return;
    activeTab = next;
    const url = new URL(window.location.href);
    if (next !== 'users') url.searchParams.set('tab', next);
    else url.searchParams.delete('tab');
    window.history.replaceState(null, '', url.toString());
    renderTabs();
    if (next === 'analytics') analytics.open();
  }

  for (const id of tabs) buttons[id].addEventListener('click', () => setActiveTab(id));
  tabList.addEventListener('keydown', (event) => {
    const { key } = event;
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    const forward = (key === 'ArrowRight') !== (getComputedStyle(tabList).direction === 'rtl');
    const next = key === 'Home' ? tabs[0] : key === 'End' ? tabs[tabs.length - 1]
      : tabs[(tabs.indexOf(activeTab) + (forward ? 1 : -1) + tabs.length) % tabs.length];
    setActiveTab(next);
    buttons[next].focus();
  });

  // -------------------------------------------------------------------------
  // Panel 1: Users
  // -------------------------------------------------------------------------
  const userBannerSlot = el('div', {});
  const userStatsGrid = el('section', { class: 'adm-stats', 'aria-label': 'Account totals' });

  const userSearchInput = el('input', {
    type: 'search',
    class: 'adm-search',
    placeholder: 'Search by email or display name…',
    'aria-label': 'Search users by email or display name',
  });
  userSearchInput.addEventListener('input', () => {
    userQuery = userSearchInput.value.trim();
    userOffset = 0;
    if (userSearchTimer !== undefined) window.clearTimeout(userSearchTimer);
    userSearchTimer = window.setTimeout(() => { void loadUsers(); }, 220);
  });

  const userFilterRow = el('div', { class: 'adm-filters', role: 'group', 'aria-label': 'Filter users' });
  const userFilterButtons = new Map<UserFilter, HTMLButtonElement>();
  for (const item of USER_FILTERS) {
    const btn = el('button', {
      type: 'button',
      class: 'adm-chip',
      'aria-pressed': String(item.id === userFilter),
    }, item.label);
    btn.addEventListener('click', () => {
      if (userFilter === item.id) return;
      userFilter = item.id;
      userOffset = 0;
      for (const [id, b] of userFilterButtons) b.setAttribute('aria-pressed', String(id === userFilter));
      void loadUsers();
    });
    userFilterButtons.set(item.id, btn);
    userFilterRow.append(btn);
  }

  const userRefreshBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Refresh');
  userRefreshBtn.addEventListener('click', () => { if (!isOff(userRefreshBtn)) void loadUsers(); });

  const exportOptInLink = el('a', {
    class: 'adm-link-btn adm-btn-primary',
    href: '/api/admin/users/export.csv?opted_in=1',
    download: 'mikdash-subscribers.csv',
  }, 'Export Subscribers CSV');

  const exportAllLink = el('a', {
    class: 'adm-link-btn',
    href: '/api/admin/users/export.csv?opted_in=0',
    download: 'mikdash-users.csv',
  }, 'Export All CSV');

  const userToolbar = el(
    'div',
    { class: 'adm-toolbar' },
    userSearchInput,
    el('div', { class: 'adm-actions' }, userRefreshBtn, exportOptInLink, exportAllLink),
  );

  const userTbody = el('tbody', {});
  const userTableWrap = el(
    'div',
    { class: 'adm-table-wrap' },
    el(
      'table',
      { class: 'adm-table' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          el('th', { scope: 'col' }, 'User'),
          el('th', { scope: 'col' }, 'Auth & Status'),
          el('th', { scope: 'col' }, 'Email Updates'),
          el('th', { scope: 'col' }, 'Tours / Views / Presets'),
          el('th', { scope: 'col' }, 'Joined'),
          el('th', { scope: 'col' }, 'Last Sign-In'),
        ),
      ),
      userTbody,
    ),
  );

  const userPagerInfo = el('span', { role: 'status' });
  const userPrevBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Previous');
  const userNextBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Next');
  userPrevBtn.addEventListener('click', () => {
    if (isOff(userPrevBtn) || userOffset <= 0) return;
    userOffset = Math.max(0, userOffset - PAGE_SIZE);
    void loadUsers();
  });
  userNextBtn.addEventListener('click', () => {
    const total = userData?.totalMatching ?? 0;
    if (isOff(userNextBtn) || userOffset + PAGE_SIZE >= total) return;
    userOffset += PAGE_SIZE;
    void loadUsers();
  });
  const userPager = el('div', { class: 'adm-pager' }, userPagerInfo, el('div', { class: 'adm-pager-btns' }, userPrevBtn, userNextBtn));

  const usersPanel = el(
    'section',
    { id: 'adm-panel-users', role: 'tabpanel', 'aria-labelledby': 'adm-tab-users' },
    userBannerSlot,
    userStatsGrid,
    userToolbar,
    userFilterRow,
    userTableWrap,
    userPager,
  );

  // -------------------------------------------------------------------------
  // Panel 2: All Feedback (anonymous + contact info + signed-in + email reply)
  // -------------------------------------------------------------------------
  const fbErrorSlot = el('div', {});
  const fbNoticeSlot = el('div', { role: 'status' });
  const fbStatsGrid = el('section', { class: 'adm-stats', 'aria-label': 'Feedback totals' });

  const fbSearchInput = el('input', {
    type: 'search',
    class: 'adm-search',
    placeholder: 'Search by name, email, subject, details, or #issue…',
    'aria-label': 'Search feedback submissions',
  });
  fbSearchInput.addEventListener('input', () => {
    clearFbNotice();
    fbQuery = fbSearchInput.value.trim();
    fbOffset = 0;
    if (fbSearchTimer !== undefined) window.clearTimeout(fbSearchTimer);
    fbSearchTimer = window.setTimeout(() => { void loadFeedback(); }, 220);
  });

  const fbFilterRow = el('div', { class: 'adm-filters', role: 'group', 'aria-label': 'Filter feedback' });
  const fbFilterButtons = new Map<FeedbackFilter, HTMLButtonElement>();
  for (const item of FEEDBACK_FILTERS) {
    const btn = el('button', {
      type: 'button',
      class: 'adm-chip',
      'aria-pressed': String(item.id === fbFilter),
    }, item.label);
    btn.addEventListener('click', () => {
      if (fbFilter === item.id) return;
      clearFbNotice();
      fbFilter = item.id;
      fbOffset = 0;
      for (const [id, b] of fbFilterButtons) b.setAttribute('aria-pressed', String(id === fbFilter));
      void loadFeedback();
    });
    fbFilterButtons.set(item.id, btn);
    fbFilterRow.append(btn);
  }

  const fbRefreshBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Refresh');
  fbRefreshBtn.addEventListener('click', () => {
    if (isOff(fbRefreshBtn)) return;
    clearFbNotice();
    void loadFeedback();
  });

  const fbSyncBtn = el('button', { type: 'button', class: 'adm-btn', title: 'Add the feedback issues on GitHub that are not in this list' }, 'Sync GitHub');
  fbSyncBtn.addEventListener('click', () => { if (!isOff(fbSyncBtn)) void syncGitHub(); });

  const fbExportLink = el('a', {
    class: 'adm-link-btn adm-btn-primary',
    href: '/api/admin/feedback/export.csv',
    download: 'mikdash-feedback.csv',
  }, 'Export Feedback CSV');

  const fbToolbar = el(
    'div',
    { class: 'adm-toolbar' },
    fbSearchInput,
    el('div', { class: 'adm-actions' }, fbRefreshBtn, fbSyncBtn, fbExportLink),
  );

  const fbTbody = el('tbody', {});
  const fbTableWrap = el(
    'div',
    { class: 'adm-table-wrap' },
    el(
      'table',
      { class: 'adm-table' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          el('th', { scope: 'col' }, 'Submitter'),
          el('th', { scope: 'col' }, 'Feedback & Linked Issue'),
          el('th', { scope: 'col' }, 'Status'),
          el('th', { scope: 'col' }, 'Received'),
          el('th', { scope: 'col' }, 'Actions'),
        ),
      ),
      fbTbody,
    ),
  );

  const fbPagerInfo = el('span', { role: 'status' });
  const fbPrevBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Previous');
  const fbNextBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Next');
  fbPrevBtn.addEventListener('click', () => {
    if (isOff(fbPrevBtn) || fbOffset <= 0) return;
    clearFbNotice();
    fbOffset = Math.max(0, fbOffset - PAGE_SIZE);
    void loadFeedback();
  });
  fbNextBtn.addEventListener('click', () => {
    const total = fbData?.totalMatching ?? 0;
    if (isOff(fbNextBtn) || fbOffset + PAGE_SIZE >= total) return;
    clearFbNotice();
    fbOffset += PAGE_SIZE;
    void loadFeedback();
  });
  const fbPager = el('div', { class: 'adm-pager' }, fbPagerInfo, el('div', { class: 'adm-pager-btns' }, fbPrevBtn, fbNextBtn));

  const feedbackPanel = el(
    'section',
    { id: 'adm-panel-feedback', role: 'tabpanel', 'aria-labelledby': 'adm-tab-feedback' },
    fbErrorSlot,
    fbNoticeSlot,
    fbStatsGrid,
    fbToolbar,
    fbFilterRow,
    fbTableWrap,
    fbPager,
  );

  // -------------------------------------------------------------------------
  // Reply Modal (sends via Cloudflare Email Service with Reply-To: info@ or feedback@)
  // -------------------------------------------------------------------------
  // A native modal dialog keeps the page behind it inert. The card fills it, so a click on the dialog itself is a click on the backdrop.
  const replyDialog = el('dialog', { class: 'adm-dialog', 'aria-labelledby': 'adm-reply-title' });
  const replyModalCard = el('div', { class: 'adm-modal' });
  const replyTitleEl = el('h2', { id: 'adm-reply-title' }, 'Reply to Feedback');
  const replyCloseBtn = el('button', { type: 'button', class: 'adm-btn', 'aria-label': 'Close reply dialog' }, 'Close');
  const replyMetaEl = el('div', { class: 'adm-reply-meta' });
  const replyOriginalEl = el('div', { class: 'adm-reply-orig' });
  const replyPrevEl = el('div', { class: 'adm-reply-prev' });
  const replyErrorSlot = el('div', {});
  const replyProgressEl = el('p', { class: 'adm-reply-progress', role: 'status' });

  const replyToSelect = el(
    'select',
    { id: 'adm-reply-to', class: 'adm-select adm-field-full' },
    el('option', { value: 'info@mikdash.app' }, 'info@mikdash.app'),
    el('option', { value: 'feedback@mikdash.app' }, 'feedback@mikdash.app'),
  );
  const replySubjectInput = el('input', {
    id: 'adm-reply-subject',
    type: 'text',
    class: 'adm-input adm-field-full',
    maxlength: '180',
    required: '',
  });
  const replyBodyInput = el('textarea', {
    id: 'adm-reply-body',
    class: 'adm-textarea adm-field-full',
    rows: '6',
    maxlength: '8000',
    placeholder: 'Write your reply…',
    required: '',
  });
  const replySendBtn = el('button', { type: 'submit', class: 'adm-btn adm-btn-primary' }, 'Send Email Reply');
  const replyMailtoFallback = el('a', { class: 'adm-link-btn', href: '#' }, 'Open in Mail App');
  const replyCancelBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Cancel');

  const replyForm = el(
    'form',
    { class: 'adm-reply-form' },
    el('label', { class: 'adm-field-label', for: 'adm-reply-to' }, 'Reply-To address'),
    replyToSelect,
    el('label', { class: 'adm-field-label', for: 'adm-reply-subject' }, 'Subject'),
    replySubjectInput,
    el('label', { class: 'adm-field-label', for: 'adm-reply-body' }, 'Message'),
    replyBodyInput,
    replyErrorSlot,
    replyProgressEl,
    el('div', { class: 'adm-modal-actions' }, replySendBtn, replyMailtoFallback, replyCancelBtn),
  );

  replyModalCard.append(
    el('div', { class: 'adm-modal-head' }, replyTitleEl, replyCloseBtn),
    replyMetaEl,
    replyOriginalEl,
    replyPrevEl,
    replyForm,
  );
  replyDialog.append(replyModalCard);

  const recipientOf = (item: AdminFeedbackRow): string => (item.email || item.accountEmail).trim();
  const defaultSubject = (item: AdminFeedbackRow): string => `Re: ${item.title || 'Your feedback'} · The Third Beis HaMikdash`;

  function keepReplyDraft(): void {
    if (!replyTarget) return;
    const draft: ReplyDraft = {
      subject: replySubjectInput.value,
      message: replyBodyInput.value,
      replyTo: replyToSelect.value,
    };
    if (draft.message.trim() || draft.subject !== defaultSubject(replyTarget)) replyDrafts.set(replyTarget.id, draft);
    else replyDrafts.delete(replyTarget.id);
  }

  /** Close the dialog and keep any unsent text. A reply that is being sent keeps the dialog open. */
  function closeReplyModal(): void {
    if (replySending) {
      replyProgressEl.textContent = 'Still sending. This dialog can close once the reply has been sent.';
      return;
    }
    if (replyDialog.open) replyDialog.close();
  }

  // Runs for every way the dialog can close, including one the browser forces.
  replyDialog.addEventListener('close', () => {
    const id = replyTarget?.id;
    replyTarget = null;
    replyError = '';
    renderFeedback();
    if (id !== undefined) focusFbRow({ id, control: 'reply', index: replyRowIndex });
  });

  function openReplyModal(item: AdminFeedbackRow): void {
    const recipient = recipientOf(item);
    if (!recipient || replySending || replyDialog.open) return;
    clearFbNotice();
    replyTarget = item;
    replyRowIndex = Math.max(0, fbData?.items?.indexOf(item) ?? 0);
    replyError = '';

    replyTitleEl.textContent = `Reply to ${item.name || recipient}`;
    replyMetaEl.replaceChildren(
      el('div', {}, el('strong', {}, 'To: '), item.name ? `${item.name} <${recipient}>` : recipient),
      item.publicIssueNumber
        ? el('div', {}, el('strong', {}, 'Linked Issue: '), `#${item.publicIssueNumber} — ${item.title}`)
        : el('div', {}, el('strong', {}, 'Topic: '), item.title || '—'),
    );
    replyOriginalEl.replaceChildren(
      el('div', { class: 'adm-reply-orig-label' }, 'Original feedback'),
      el('p', { class: 'adm-reply-orig-text' }, item.excerpt || '(No details provided)'),
    );
    if (item.lastRepliedAt) {
      replyPrevEl.hidden = false;
      replyPrevEl.replaceChildren(
        el('div', { class: 'adm-reply-orig-label' }, `Previous reply (${fmtDateTime(item.lastRepliedAt)}${item.repliedBy ? ` by ${item.repliedBy}` : ''})`),
        el('p', { class: 'adm-reply-orig-text' }, item.lastReplyBody || item.lastReplySubject),
      );
    } else {
      replyPrevEl.hidden = true;
      replyPrevEl.replaceChildren();
    }

    const draft = replyDrafts.get(item.id);
    replySubjectInput.value = draft?.subject ?? defaultSubject(item);
    replyBodyInput.value = draft?.message ?? '';
    replyToSelect.value = draft?.replyTo ?? 'info@mikdash.app';
    syncReplyMailto();
    renderReplyState();
    replyDialog.showModal();
    replyBodyInput.focus();
    replyProgressEl.textContent = draft ? 'Your unsent draft was restored.' : '';
  }

  function syncReplyMailto(): void {
    if (!replyTarget) return;
    const body = replyBodyInput.value ? `&body=${encodeURIComponent(replyBodyInput.value)}` : '';
    replyMailtoFallback.setAttribute(
      'href',
      `mailto:${encodeURIComponent(recipientOf(replyTarget))}?subject=${encodeURIComponent(replySubjectInput.value)}${body}`,
    );
  }

  function renderReplyState(): void {
    replyErrorSlot.replaceChildren();
    if (replyError) {
      replyErrorSlot.append(el('div', { class: 'adm-banner is-err', role: 'alert' }, replyError));
    } else if (fbData && fbData.emailSendingConfigured === false) {
      replyErrorSlot.append(
        el(
          'div',
          { class: 'adm-banner', role: 'status' },
          'Cloudflare Email Service is not enabled on this environment yet. You can still use "Open in Mail App", or run ',
          el('code', {}, 'npx wrangler email sending enable mikdash.app'),
          '.',
        ),
      );
    }
    for (const control of [replySendBtn, replyCloseBtn, replyCancelBtn]) setOff(control, replySending);
    replySubjectInput.readOnly = replySending;
    replyBodyInput.readOnly = replySending;
    replyToSelect.disabled = replySending;
    replySendBtn.textContent = replySending ? 'Sending…' : 'Send Email Reply';
    replyProgressEl.textContent = replySending ? 'Sending your reply…' : '';
  }

  replyForm.addEventListener('input', () => {
    keepReplyDraft();
    syncReplyMailto();
  });
  replyCloseBtn.addEventListener('click', closeReplyModal);
  replyCancelBtn.addEventListener('click', closeReplyModal);

  // A drag that starts on selected text and ends on the backdrop is not a request to close.
  let pressedBackdrop = false;
  replyDialog.addEventListener('pointerdown', (e) => { pressedBackdrop = e.target === replyDialog; });
  replyDialog.addEventListener('click', (e) => {
    if (e.target === replyDialog && pressedBackdrop) closeReplyModal();
  });
  // The system back gesture sends `cancel` without a key press.
  replyDialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeReplyModal();
  });
  replyDialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeReplyModal();
      return;
    }
    if (e.key !== 'Tab') return;
    const stops = [...replyDialog.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea')]
      .filter((node) => !node.matches(':disabled') && node.getClientRects().length > 0);
    const first = stops[0];
    const last = stops.at(-1);
    if (!first || !last) return;
    if (e.shiftKey ? document.activeElement === first : document.activeElement === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });

  window.addEventListener('beforeunload', (e) => {
    if (replyDrafts.size > 0 || replySending) e.preventDefault();
  });

  replyForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!replyTarget || replySending) return;
    const subject = replySubjectInput.value.trim();
    const message = replyBodyInput.value.trim();
    const replyTo = replyToSelect.value;
    if (!message) {
      replyError = 'Please write a reply message before sending.';
      renderReplyState();
      replyBodyInput.focus();
      return;
    }
    const target = replyTarget;
    keepReplyDraft();
    replySending = true;
    replyError = '';
    renderReplyState();
    /** The dialog shows the problem; if the browser forced it shut, the page does. The draft stays either way. */
    const fail = (text: string): void => {
      replySending = false;
      if (replyDialog.open) {
        replyError = text;
        renderReplyState();
      } else {
        fbError = text;
        renderFeedback();
      }
    };
    void fetch(`/api/admin/feedback/${target.id}/reply`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ subject, message, replyTo }),
      signal: AbortSignal.timeout(REPLY_TIMEOUT_MS),
    })
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
        if (!res.ok || !body?.ok) {
          fail(replyErrorText(body?.error, res.status));
          return;
        }
        replySending = false;
        replyDrafts.delete(target.id);
        pendingStatus.delete(target.id);
        fbStatusNotice = `Reply sent to ${recipientOf(target)} (Reply-To: ${replyTo}).`;
        fbNoticeWarns = false;
        closeReplyModal();
        await loadFeedback();
      })
      .catch((error: unknown) => {
        fail(error instanceof DOMException && error.name === 'TimeoutError'
          ? 'The server did not answer in time, so the reply may already have been sent. Check this record before you send it again.'
          : 'Network error while sending reply.');
      });
  });

  const panels = { users: usersPanel, feedback: feedbackPanel, analytics: analytics.panel };
  const mainEl = el('main', { id: 'adm-main', tabindex: '-1' }, tabList, ...Object.values(panels));
  shell.append(head, mainEl, replyDialog);
  root.replaceChildren(shell);

  function renderTabs(): void {
    for (const id of tabs) {
      const active = id === activeTab;
      buttons[id].setAttribute('aria-selected', String(active));
      buttons[id].tabIndex = active ? 0 : -1;
      panels[id].hidden = !active;
    }
    usersCountBadge.textContent = String(userData?.stats?.totalUsers ?? 0);
    fbOpenBadge.textContent = String(fbData?.stats?.open ?? 0);
    headerSub.textContent = adminEmail
      ? `Signed in as ${adminEmail}`
      : ((userLoading || fbLoading) ? 'Loading administrator session…' : 'Administrator access');
  }

  function renderUsers(): void {
    renderTabs();
    userBannerSlot.replaceChildren();
    if (userError) {
      userBannerSlot.append(el('div', { class: 'adm-banner is-err', role: 'alert' }, userError));
    } else if (userData && userData.migration0006Applied === false) {
      userBannerSlot.append(
        el(
          'div',
          { class: 'adm-banner', role: 'status' },
          'Database migration 0006 is not applied on this D1 database yet (email consent and custom tour counts require it). Run: ',
          el('br', {}),
          el('code', {}, 'npx wrangler d1 migrations apply mikdash-db --remote'),
        ),
      );
    }

    const st = userData?.stats;
    userStatsGrid.replaceChildren(
      statCard('Total Users', st ? String(st.totalUsers) : '—'),
      statCard('Email Subscribers', st ? String(st.optedInUsers) : '—'),
      statCard('Verified Emails', st ? String(st.verifiedUsers) : '—'),
      statCard('Google Accounts', st ? String(st.googleUsers) : '—'),
      statCard('Saved Tours', st ? String(st.totalTours) : '—'),
      statCard('Bookmarks & Presets', st ? `${st.totalBookmarks} / ${st.totalPresets}` : '—'),
    );

    userTbody.replaceChildren();
    if (userLoading && !userData) {
      userTbody.append(el('tr', {}, el('td', { colspan: '6', class: 'adm-empty' }, 'Loading users…')));
    } else if (!userData?.users || userData.users.length === 0) {
      userTbody.append(el('tr', {}, el('td', { colspan: '6', class: 'adm-empty' }, 'No matching users found.')));
    } else {
      for (const u of userData.users) {
        const authBadges = el(
          'div',
          { class: 'adm-badges' },
          el('span', { class: 'adm-badge' }, u.provider === 'google' ? 'Google' : 'Password'),
          el('span', { class: `adm-badge ${u.emailVerified ? 'is-ok' : 'is-warn'}` }, u.emailVerified ? 'Verified' : 'Unverified'),
          u.role === 'admin' ? el('span', { class: 'adm-badge is-gold' }, 'Admin') : null,
        );
        const emailCell = el(
          'div',
          { class: 'adm-badges' },
          el('span', { class: `adm-badge ${u.marketingEmailsOptIn ? 'is-ok' : ''}` }, u.marketingEmailsOptIn ? 'Opted In' : 'Opted Out'),
          u.emailConsentAt ? el('span', { class: 'adm-user-email' }, fmtDate(u.emailConsentAt)) : null,
        );
        userTbody.append(
          el(
            'tr',
            {},
            el('td', {}, el('div', { class: 'adm-user-name' }, u.displayName || '—'), el('div', { class: 'adm-user-email' }, u.email)),
            el('td', {}, authBadges),
            el('td', {}, emailCell),
            el('td', { class: 'adm-num' }, `${u.tourCount} / ${u.bookmarkCount} / ${u.presetCount}`),
            el('td', { class: 'adm-num', title: utcTitle(u.createdAt) }, fmtDate(u.createdAt)),
            el('td', { class: 'adm-num', title: utcTitle(u.lastLoginAt) }, fmtDateTime(u.lastLoginAt)),
          ),
        );
      }
    }

    const total = userData?.totalMatching ?? 0;
    const shown = userData?.users?.length ?? 0;
    const start = shown === 0 ? 0 : userOffset + 1;
    const end = userOffset + shown;
    userPagerInfo.textContent = total === 0
      ? '0 users'
      : `Showing ${start}–${end} of ${total} matching user${total === 1 ? '' : 's'}`;
    setOff(userPrevBtn, userLoading || userOffset <= 0);
    setOff(userNextBtn, userLoading || userOffset + PAGE_SIZE >= total);
    setOff(userRefreshBtn, userLoading);
  }

  interface FbFocus { id: number; control: string; index: number }

  /** The table is rebuilt after every change, so remember the focused control by its record, not by its element. */
  function heldFbFocus(): FbFocus | null {
    const active = document.activeElement;
    const row = active instanceof HTMLElement ? active.closest<HTMLTableRowElement>('tr[data-fb-id]') : null;
    if (!row || !fbTbody.contains(row)) return null;
    return {
      id: Number(row.dataset.fbId),
      control: (active as HTMLElement).dataset.control ?? 'status',
      index: [...fbTbody.children].indexOf(row),
    };
  }

  function focusFbRow({ id, control, index }: FbFocus): void {
    const row = fbTbody.querySelector<HTMLElement>(`tr[data-fb-id="${id}"]`);
    if (row) {
      (row.querySelector<HTMLElement>(`[data-control="${control}"]:not([hidden])`)
        ?? row.querySelector<HTMLElement>('[data-control="status"]'))?.focus();
      return;
    }
    // The record left this list: go to the one that took its place, on the harmless status menu.
    const rows = fbTbody.querySelectorAll<HTMLElement>('tr[data-fb-id]');
    (rows[Math.min(index, rows.length - 1)]?.querySelector<HTMLElement>('[data-control="status"]') ?? fbRefreshBtn).focus();
  }

  function restoreFbFocus(held: FbFocus | null): void {
    if (held && !replyDialog.open) focusFbRow(held);
  }

  /** "Reply sent" and similar notes describe the last action; the next action makes them out of date. */
  function clearFbNotice(): void {
    if (!fbStatusNotice && !fbError) return;
    fbStatusNotice = '';
    fbNoticeWarns = false;
    fbError = '';
    renderFbBanner();
  }

  function renderFbBanner(): void {
    const notice = fbError ? '' : fbStatusNotice;
    if (fbErrorSlot.textContent !== fbError) {
      fbErrorSlot.replaceChildren(...(fbError ? [el('div', { class: 'adm-banner is-err', role: 'alert' }, fbError)] : []));
    }
    if (fbNoticeSlot.textContent !== notice) {
      fbNoticeSlot.replaceChildren(...(notice ? [el('div', { class: fbNoticeWarns ? 'adm-banner' : 'adm-banner is-ok' }, notice)] : []));
    }
  }

  function renderFeedback(): void {
    const held = heldFbFocus();
    renderTabs();
    renderFbBanner();

    const st = fbData?.stats;
    fbStatsGrid.replaceChildren(
      statCard('Total Feedback', st ? String(st.total) : '—'),
      statCard('Open', st ? String(st.open) : '—'),
      statCard('Replied', st ? String(st.replied) : '—'),
      statCard('With Email', st ? String(st.withEmail) : '—'),
      statCard('Signed-In', st ? String(st.signedIn) : '—'),
    );

    fbTbody.replaceChildren();
    if (fbLoading && !fbData) {
      fbTbody.append(el('tr', {}, el('td', { colspan: '5', class: 'adm-empty' }, 'Loading feedback…')));
    } else if (!fbData?.items || fbData.items.length === 0) {
      fbTbody.append(el('tr', {}, el('td', { colspan: '5', class: 'adm-empty' }, 'No feedback submissions match this filter.')));
    } else {
      for (const item of fbData.items) {
        const replyEmail = (item.email || item.accountEmail).trim();
        const submitterCell = el('td', {});
        if (!item.name && !replyEmail) {
          submitterCell.append(el('span', { class: 'adm-badge' }, 'Anonymous'));
        } else {
          submitterCell.append(el('div', { class: 'adm-user-name' }, item.name || '—'));
          if (item.email) {
            submitterCell.append(
              el('div', { class: 'adm-user-email' }, el('a', { class: 'adm-issue-link', 'data-control': 'email', href: `mailto:${item.email}` }, item.email)),
            );
          }
          if (item.accountEmail) {
            const same = item.accountEmail.toLowerCase() === item.email.toLowerCase();
            submitterCell.append(
              el(
                'div',
                { class: 'adm-badges' },
                el('span', { class: 'adm-badge is-gold' }, same ? 'Signed-in account' : `Account: ${item.accountEmail}`),
              ),
            );
          }
        }

        const reportCell = el('td', {});
        const issueUrl = safeHttpUrl(item.publicIssueUrl);
        const topLine = el(
          'div',
          { class: 'adm-badges' },
          el('span', { class: 'adm-badge' }, item.category || 'feedback'),
          issueUrl
            ? el('a', { class: 'adm-issue-link', 'data-control': 'issue', href: issueUrl, target: '_blank', rel: 'noopener noreferrer' }, item.publicIssueNumber ? `Issue #${item.publicIssueNumber} ↗` : 'Public Issue ↗')
            : null,
          item.era ? el('span', { class: 'adm-user-email' }, item.era) : null,
        );
        reportCell.append(topLine, el('div', { class: 'adm-user-name adm-report-title' }, item.title || '—'));
        if (item.excerpt) {
          reportCell.append(el('p', { class: 'adm-excerpt' }, item.excerpt));
        }
        if (item.hasScreenshot || item.consoleLogs) reportCell.append(feedbackAttachments(item));
        if (item.lastRepliedAt) {
          reportCell.append(
            el('div', { class: 'adm-replied-note' }, `Replied ${fmtDateTime(item.lastRepliedAt)}${item.repliedBy ? ` · ${item.repliedBy}` : ''}`),
          );
        }

        const busy = busyRows.has(item.id);
        const statusSelect = el(
          'select',
          { class: 'adm-select', 'data-control': 'status', 'aria-label': `Status for feedback #${item.id}` },
          ...FEEDBACK_STATUSES.map(({ id, label }) => el('option', { value: id }, label)),
        );
        statusSelect.value = pendingStatus.get(item.id) ?? item.status;
        const statusSaveBtn = el(
          'button',
          { type: 'button', class: 'adm-btn adm-btn-primary', 'data-control': 'status-save', 'aria-label': `Save status for feedback #${item.id}` },
          busy ? 'Saving…' : 'Save',
        );
        statusSaveBtn.hidden = !pendingStatus.has(item.id);
        setOff(statusSaveBtn, busy);
        // Arrow keys change a closed menu one step at a time, so choosing a status never writes it. Save, or Enter, does.
        statusSelect.addEventListener('change', () => {
          const next = statusSelect.value as FeedbackStatus;
          if (next === item.status) pendingStatus.delete(item.id);
          else pendingStatus.set(item.id, next);
          statusSaveBtn.hidden = next === item.status;
        });
        const saveStatus = (): void => {
          const next = pendingStatus.get(item.id);
          if (!next || busyRows.has(item.id)) return;
          clearFbNotice();
          void updateFeedbackStatus(item.id, next);
        };
        statusSaveBtn.addEventListener('click', saveStatus);
        statusSelect.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter' || !pendingStatus.has(item.id)) return;
          e.preventDefault();
          saveStatus();
        });

        const actionBtns = el('div', { class: 'adm-row-actions' });
        if (replyEmail) {
          const hasDraft = replyDrafts.has(item.id);
          const label = hasDraft ? 'Continue Draft' : (item.lastRepliedAt ? 'Reply Again' : 'Reply');
          const replyBtn = el('button', {
            type: 'button',
            class: 'adm-btn adm-btn-primary',
            'data-control': 'reply',
            'aria-label': `${label} ${hasDraft ? 'for' : 'to'} feedback #${item.id}`,
            'aria-haspopup': 'dialog',
          }, label);
          replyBtn.addEventListener('click', () => openReplyModal(item));
          actionBtns.append(replyBtn);
        }
        const deleteBtn = el('button', {
          type: 'button',
          class: 'adm-btn adm-btn-danger',
          'data-control': 'delete',
          'aria-label': `Delete feedback #${item.id}`,
        }, 'Delete');
        setOff(deleteBtn, busy);
        deleteBtn.addEventListener('click', () => {
          if (busyRows.has(item.id)) return;
          clearFbNotice();
          if (!window.confirm(`Permanently delete feedback record #${item.id}?`)) return;
          void deleteFeedbackItem(item.id);
        });
        actionBtns.append(deleteBtn);

        fbTbody.append(
          el(
            'tr',
            { 'data-fb-id': String(item.id) },
            submitterCell,
            reportCell,
            el('td', {}, el('div', { class: 'adm-row-actions' }, statusSelect, statusSaveBtn)),
            el('td', { class: 'adm-num', title: utcTitle(item.createdAt) }, fmtDateTime(item.createdAt)),
            el('td', {}, actionBtns),
          ),
        );
      }
    }

    const total = fbData?.totalMatching ?? 0;
    const shown = fbData?.items?.length ?? 0;
    const start = shown === 0 ? 0 : fbOffset + 1;
    const end = fbOffset + shown;
    fbPagerInfo.textContent = total === 0
      ? '0 records'
      : `Showing ${start}–${end} of ${total} matching feedback record${total === 1 ? '' : 's'}`;
    setOff(fbPrevBtn, fbLoading || fbOffset <= 0);
    setOff(fbNextBtn, fbLoading || fbOffset + PAGE_SIZE >= total);
    setOff(fbRefreshBtn, fbLoading);
    setOff(fbSyncBtn, fbSyncing);
    fbSyncBtn.textContent = fbSyncing ? 'Syncing…' : 'Sync GitHub';
    restoreFbFocus(held);
  }

  async function loadUsers(): Promise<void> {
    const token = ++userFetchToken;
    userLoading = true;
    userError = '';
    renderUsers();
    try {
      const qs = new URLSearchParams({
        filter: userFilter,
        limit: String(PAGE_SIZE),
        offset: String(userOffset),
      });
      if (userQuery) qs.set('q', userQuery);
      const res = await fetch(`/api/admin/users?${qs.toString()}`, {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (token !== userFetchToken) return;
      if (res.status === 401) {
        window.location.assign('/admin');
        return;
      }
      const body = (await res.json().catch(() => null)) as AdminUsersResponse | null;
      if (!res.ok || !body?.ok) {
        userError = body?.error === 'admin_required'
          ? 'Administrator access is required to view user accounts.'
          : (body?.error ? `Could not load users (${body.error}).` : `Could not load users (HTTP ${res.status}).`);
        userLoading = false;
        renderUsers();
        return;
      }
      if (body.adminEmail) adminEmail = body.adminEmail;
      userData = body;
      userLoading = false;
      renderUsers();
    } catch {
      if (token !== userFetchToken) return;
      userError = 'Network error while loading user accounts.';
      userLoading = false;
      renderUsers();
    }
  }

  async function loadFeedback(): Promise<void> {
    const token = ++fbFetchToken;
    fbLoading = true;
    fbError = '';
    renderFeedback();
    try {
      const qs = new URLSearchParams({
        filter: fbFilter,
        limit: String(PAGE_SIZE),
        offset: String(fbOffset),
      });
      if (fbQuery) qs.set('q', fbQuery);
      const res = await fetch(`/api/admin/feedback?${qs.toString()}`, {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (token !== fbFetchToken) return;
      if (res.status === 401) {
        window.location.assign('/admin');
        return;
      }
      const body = (await res.json().catch(() => null)) as AdminFeedbackResponse | null;
      if (!res.ok || !body?.ok) {
        if (res.status === 403) fbData = null;
        fbError = body?.error === 'admin_required'
          ? 'Administrator access is required to view feedback.'
          : (body?.error ? `Could not load feedback (${body.error}).` : `Could not load feedback (HTTP ${res.status}).`);
        fbLoading = false;
        renderFeedback();
        return;
      }
      if (body.adminEmail) adminEmail = body.adminEmail;
      fbData = body;
      fbLoading = false;
      renderFeedback();
    } catch {
      if (token !== fbFetchToken) return;
      fbError = 'Network error while loading feedback.';
      fbLoading = false;
      renderFeedback();
    }
  }

  /** Copies missing feedback issues from GitHub into the list. The server never changes a status or a reply. */
  async function syncGitHub(): Promise<void> {
    fbSyncing = true;
    clearFbNotice();
    renderFeedback();
    let problem = '';
    try {
      const res = await fetch('/api/admin/feedback/sync-github', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(SYNC_TIMEOUT_MS),
      });
      if (res.status === 401) {
        window.location.assign('/admin');
        return;
      }
      const body = (await res.json().catch(() => null)) as FeedbackSyncResponse | null;
      if (res.ok && body?.ok) {
        fbStatusNotice = syncSummary(body);
        fbNoticeWarns = Boolean(body.warnings?.length);
      } else {
        problem = syncErrorText(body, res.status);
      }
    } catch {
      problem = 'Could not sync GitHub feedback: network error.';
    }
    fbSyncing = false;
    if (problem) {
      fbError = problem;
      renderFeedback();
    } else {
      await loadFeedback();
    }
    // On a phone in landscape the button can be in view while the banner is above the screen.
    (fbErrorSlot.children[0] ?? fbNoticeSlot.children[0])?.scrollIntoView({ block: 'nearest' });
  }

  /** Run one write for one row, then reload the list. A failed write keeps the row as it was and says why. */
  async function changeFbRow(id: number, init: RequestInit, failed: string, done: string, onDone: () => void): Promise<void> {
    if (busyRows.has(id)) return;
    busyRows.add(id);
    renderFeedback();
    let problem = '';
    try {
      const res = await fetch(`/api/admin/feedback/${id}`, { credentials: 'same-origin', ...init });
      if (!res.ok) problem = `${failed} (HTTP ${res.status}).`;
    } catch {
      problem = `${failed}: network error.`;
    }
    busyRows.delete(id);
    if (problem) {
      fbError = problem;
      renderFeedback();
      return;
    }
    onDone();
    fbStatusNotice = done;
    fbNoticeWarns = false;
    await loadFeedback();
  }

  const updateFeedbackStatus = (id: number, status: FeedbackStatus): Promise<void> => changeFbRow(
    id,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ status }),
    },
    `Could not update the status of feedback #${id}`,
    `Feedback #${id} is now ${FEEDBACK_STATUSES.find((s) => s.id === status)?.label.toLowerCase() ?? status}.`,
    () => { pendingStatus.delete(id); },
  );

  const deleteFeedbackItem = (id: number): Promise<void> => changeFbRow(
    id,
    { method: 'DELETE', headers: { Accept: 'application/json' } },
    `Could not delete feedback #${id}`,
    `Feedback #${id} was deleted.`,
    () => { pendingStatus.delete(id); replyDrafts.delete(id); },
  );

  renderUsers();
  renderFeedback();
  if (activeTab === 'analytics') analytics.open();
  void loadUsers();
  void loadFeedback();
}

interface TrafficDay {
  day: string;
  landings: number;
  visits: number;
  enters: number;
  sessions: number;
  bootMsAvg: number;
  bootSamples: number;
  bootErrors: number;
  webglLost: number;
}

interface Rank { key: string; count: number }
const rankings = {
  eras: 'Top eras', languages: 'Languages', countries: 'Countries',
  referrers: 'Referring sites', utms: 'Campaigns (UTM)', devices: 'Devices',
  renderers: 'Renderers', tiers: 'Quality tiers', modes: 'Viewing modes',
  avodah: 'Avodah sequences', vessels: 'Top Keilim vessels', shittahPresets: 'Top Shittah presets',
  shittahToggles: 'Shittah controls', sources: 'Top sources', zeroSearches: 'Zero-result searches',
};
const BOOT_BUCKET_LABELS: readonly [string, string][] = [
  ['lt_2s', 'Under 2 s'], ['2_5s', '2–5 s'], ['5_10s', '5–10 s'],
  ['10_20s', '10–20 s'], ['20s_plus', '20 s+'], ['bg_tab', 'Background tab'],
];
const STAY_BUCKET_LABELS: readonly [string, string][] = [
  ['lt_15s', 'Under 15 s'], ['15_60s', '15–60 s'], ['1_5m', '1–5 min'], ['5m_plus', '5+ min'],
];
type Report = {
  ok: boolean;
  daily: TrafficDay[];
  hourly: Rank[];
  bootBuckets: Rank[];
  stayBuckets: Rank[];
  bootMsAvg: number | null;
  storiesStarted: Rank[];
  storiesCompleted: Rank[];
  playthroughStarts: Rank[];
  playthroughSteps: Rank[];
  playthroughCompleted: Rank[];
} & Record<keyof typeof rankings, Rank[]>;

const formatNumber = (n: number) => n.toLocaleString('en-US');
const shortDate = (day: string) => new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', timeZone: 'UTC',
});
const share = (list: Rank[], keys: string[]) => {
  const total = list.reduce((n, r) => n + r.count, 0);
  const part = list.reduce((n, r) => keys.includes(r.key) ? n + r.count : n, 0);
  return total ? Math.round(100 * part / total) + '%' : '—';
};

function countTable(title: string, columns: string[], rows: (string | number)[][]): HTMLElement {
  if (!rows.length) return el('p', { class: 'adm-sub' }, 'No activity in this period.');
  return el('div', { class: 'adm-table-wrap' },
    el('table', { class: 'adm-counts', 'aria-label': title },
      el('thead', {}, el('tr', {}, ...columns.map(name => el('th', { scope: 'col' }, name)))),
      el('tbody', {}, ...rows.map(([name, ...numbers]) => el('tr', {},
        el('th', { scope: 'row' }, el('bdi', {}, String(name))),
        ...numbers.map(n => el('td', {}, el('bdi', { dir: 'ltr' }, typeof n === 'number' ? formatNumber(n) : n))),
      ))),
    ));
}

function visitsChart(days: TrafficDay[]): HTMLElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const peak = Math.max(2, ...days.map(day => Math.max(day.visits, day.sessions)));
  const max = Math.ceil(peak / 2) * 2;
  const caption = (d: TrafficDay) => `${d.day} UTC, ${d.visits} visits, ${d.sessions} sessions`;
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Daily visits and sessions in UTC. Exact counts follow in the daily table.');
  svg.setAttribute('viewBox', `0 0 ${days.length * 10} 100`);
  svg.setAttribute('preserveAspectRatio', 'none');
  days.forEach((day, i) => {
    const group = document.createElementNS(ns, 'g');
    const title = document.createElementNS(ns, 'title');
    title.textContent = caption(day);
    group.append(title);
    for (const metric of ['visits', 'sessions'] as const) {
      const rect = document.createElementNS(ns, 'rect');
      const height = day[metric] * 100 / max;
      rect.setAttribute('x', String(i * 10 + (metric === 'visits' ? 1 : 5.25)));
      rect.setAttribute('y', String(100 - height));
      rect.setAttribute('height', String(height));
      rect.setAttribute('width', '3.75');
      rect.setAttribute('class', 'adm-' + metric);
      group.append(rect);
    }
    svg.append(group);
  });
  const axis = el('div', { class: 'adm-axis', 'aria-hidden': 'true' },
    ...[max, max / 2, 0].map(n => el('span', {}, formatNumber(n))));
  const dates = el('div', { class: 'adm-dates', 'aria-hidden': 'true' },
    ...(days.length === 1
      ? [el('span', {}, shortDate(days[0].day))]
      : [0, Math.floor(days.length / 2), days.length - 1].map(i => el('span', {}, shortDate(days[i].day)))));
  const plot = el('div', { class: 'adm-plot', dir: 'ltr' }, axis, svg, dates);
  return el('section', { class: 'adm-report-card adm-traffic' },
    el('div', { class: 'adm-legend' }, el('h3', {}, 'Daily traffic'),
      el('span', { class: 'adm-visits' }, 'Visits'), el('span', { class: 'adm-sessions' }, 'Sessions')),
    !days.some(d => d.visits || d.sessions)
      ? el('p', { class: 'adm-sub' }, 'No visits or sessions recorded in this period.') : plot,
    el('details', {}, el('summary', {}, 'Daily counts'),
      countTable('Traffic by day', ['Date (UTC)', 'Landings', '3D Ready', 'Entered', 'Sessions', 'Avg load'],
        days.map(d => [d.day, d.landings ?? 0, d.visits, d.enters ?? 0, d.sessions, d.bootSamples ? formatNumber(d.bootMsAvg) + ' ms' : '—']))),
  );
}

function hourlyChart(hours: Rank[]): HTMLElement {
  const ns = 'http://www.w3.org/2000/svg';
  const slots = Array.from({ length: 24 }, (_, h) => {
    const key = String(h).padStart(2, '0');
    return { key, count: hours.find(item => item.key === key)?.count ?? 0 };
  });
  const peak = Math.max(2, ...slots.map(s => s.count));
  const max = Math.ceil(peak / 2) * 2;
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Hourly visits by UTC hour. Exact counts follow in the hourly table.');
  svg.setAttribute('viewBox', '0 0 240 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  slots.forEach((slot, i) => {
    const group = document.createElementNS(ns, 'g');
    const title = document.createElementNS(ns, 'title');
    title.textContent = `${slot.key}:00 UTC, ${slot.count} visits`;
    group.append(title);
    const rect = document.createElementNS(ns, 'rect');
    const height = slot.count * 100 / max;
    rect.setAttribute('x', String(i * 10 + 1.5));
    rect.setAttribute('y', String(100 - height));
    rect.setAttribute('height', String(height));
    rect.setAttribute('width', '7');
    rect.setAttribute('class', 'adm-visits');
    group.append(rect);
    svg.append(group);
  });
  const axis = el('div', { class: 'adm-axis', 'aria-hidden': 'true' },
    ...[max, max / 2, 0].map(n => el('span', {}, formatNumber(n))));
  const labels = el('div', { class: 'adm-dates', 'aria-hidden': 'true' },
    ...['00:00', '06:00', '12:00', '18:00', '23:00'].map(label => el('span', {}, label)));
  const plot = el('div', { class: 'adm-plot', dir: 'ltr' }, axis, svg, labels);
  return el('section', { class: 'adm-report-card adm-traffic' },
    el('div', { class: 'adm-legend' }, el('h3', {}, 'Hourly visits (UTC)'),
      el('span', { class: 'adm-visits' }, 'Visits')),
    !slots.some(s => s.count > 0)
      ? el('p', { class: 'adm-sub' }, 'No hourly visit counts recorded in this period.') : plot,
    el('details', {}, el('summary', {}, 'Hourly counts'),
      countTable('Visits by UTC hour', ['Hour (UTC)', 'Visits'],
        slots.map(s => [`${s.key}:00`, s.count]))),
  );
}

function orderedBucketCard(title: string, spec: readonly [string, string][], list: Rank[]): HTMLElement {
  const byKey = new Map(list.map(r => [r.key, r.count]));
  const total = spec.reduce((sum, [key]) => sum + (byKey.get(key) ?? 0), 0);
  const rows: (string | number)[][] = total
    ? spec.map(([key, label]) => {
        const count = byKey.get(key) ?? 0;
        return [label, count, Math.round(100 * count / total) + '%'];
      })
    : [];
  return el('section', { class: 'adm-report-card' }, el('h3', {}, title),
    countTable(title, ['Bucket', 'Count', 'Share'], rows));
}

function entryFunnelCard(days: TrafficDay[]): HTMLElement {
  const landings = days.reduce((n, r) => n + (r.landings ?? 0), 0);
  const visits = days.reduce((n, r) => n + r.visits, 0);
  const enters = days.reduce((n, r) => n + (r.enters ?? 0), 0);
  const sessions = days.reduce((n, r) => n + r.sessions, 0);
  const base = landings > 0 ? landings : visits;
  const pct = (n: number) => (base > 0 ? Math.round(100 * n / base) + '%' : '—');
  const rows: (string | number)[][] = base > 0
    ? [
        ['Page landings', landings, landings > 0 ? '100%' : '—'],
        ['3D first frame ready', visits, pct(visits)],
        ['Entered 3D viewer', enters, pct(enters)],
        ['Unique tab sessions', sessions, pct(sessions)],
      ]
    : [];
  return el('section', { class: 'adm-report-card' }, el('h3', {}, 'Welcome → 3D funnel'),
    countTable('Welcome to 3D conversion funnel', ['Stage', 'Count', 'Rate'], rows));
}

const labelOf = (key: string) => key.replaceAll('_', ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  .replace(/\b[a-z]/g, c => c.toUpperCase());
function engagementCard(title: string, starts: Rank[], finishes: Rank[], steps?: Rank[]): HTMLElement {
  const keys = [...new Set([...starts, ...finishes].map(r => r.key))].slice(0, 10);
  const count = (list: Rank[], key: string) => list.find(r => r.key === key)?.count ?? 0;
  const card = el('section', { class: 'adm-report-card' }, el('h3', {}, title),
    countTable(title, ['Activity', 'Starts', 'Finishes'], keys.map(key => [
      labelOf(key), count(starts, key), count(finishes, key),
    ])));
  if (steps?.length) {
    const rows = [...steps].sort((a, b) => a.key.localeCompare(b.key, 'en', { numeric: true }));
    card.append(el('details', {}, el('summary', {}, 'Step-by-step reach'),
      countTable('Steps reached', ['Playthrough', 'Step', 'Reached'], rows.map(({ key, count }) => {
        const [id, step] = key.split(':');
        return [labelOf(id), step ?? '—', count];
      }))));
  }
  return card;
}

function reportContent(data: Report): HTMLElement[] {
  const total = (key: 'landings' | 'visits' | 'enters' | 'sessions' | 'bootErrors' | 'webglLost') =>
    formatNumber(data.daily.reduce((n, row) => n + (row[key] ?? 0), 0));
  const stats = el('section', { class: 'adm-stats adm-kpis', 'aria-label': 'Usage totals' },
    statCard('Visits (3D ready)', total('visits')), statCard('Tab sessions', total('sessions')),
    statCard('Avg. first frame', data.bootMsAvg == null ? '—' : formatNumber(data.bootMsAvg) + ' ms'),
    statCard('WebGPU share', share(data.renderers, ['webgpu'])),
    statCard('Mobile share', share(data.devices, ['phone', 'tablet'])),
    statCard('Boot errors / WebGL losses', total('bootErrors') + ' / ' + total('webglLost')));
  const charts = el('div', { class: 'adm-report-grid adm-engagement' },
    visitsChart(data.daily), hourlyChart(data.hourly ?? []));
  const health = el('div', { class: 'adm-report-grid' },
    entryFunnelCard(data.daily),
    orderedBucketCard('Load speed (foreground)', BOOT_BUCKET_LABELS, data.bootBuckets ?? []),
    orderedBucketCard('Time on site', STAY_BUCKET_LABELS, data.stayBuckets ?? []));
  const engagement = el('div', { class: 'adm-report-grid adm-engagement' },
    engagementCard('Stories', data.storiesStarted, data.storiesCompleted),
    engagementCard('Playthrough drop-off', data.playthroughStarts, data.playthroughCompleted, data.playthroughSteps));
  const regions = new Intl.DisplayNames('en', { type: 'region' });
  const languages = new Intl.DisplayNames('en', { type: 'language' });
  const display = (field: keyof typeof rankings, key: string) => {
    if (field === 'countries' && /^[a-z]{2}$/.test(key)) return regions.of(key.toUpperCase()) ?? key;
    if (field === 'languages' && /^[a-z]{2}$/.test(key)) return languages.of(key) ?? key;
    if (field === 'renderers') return key === 'webgpu' ? 'WebGPU' : key === 'webgl2' ? 'WebGL 2' : labelOf(key);
    return ['referrers', 'utms', 'zeroSearches'].includes(field) ? key : labelOf(key);
  };
  const cards = (Object.keys(rankings) as (keyof typeof rankings)[]).map(field => {
    const rows = data[field].slice(0, 10).map(({ key, count }) => [display(field, key), count]);
    return el('section', { class: 'adm-report-card' }, el('h3', {}, rankings[field]),
      countTable(rankings[field], [field === 'utms' ? 'Source / medium / campaign' : 'Name', 'Count'], rows));
  });
  return [stats, charts, health, engagement, el('div', { class: 'adm-report-grid' }, ...cards)];
}

function analyticsPanel() {
  const range = el('select', { class: 'adm-select', dir: 'ltr', 'aria-label': 'Date range' },
    el('option', { value: '1' }, 'Today (UTC)'),
    ...[7, 30, 90].map(n => el('option', { value: String(n) }, n + ' days')));
  range.value = '30';
  const download = el('a', { class: 'adm-link-btn', download: '' }, 'Export CSV');
  const reload = el('button', { class: 'adm-btn adm-btn-primary', type: 'button' }, 'Refresh');
  const status = el('p', { class: 'adm-sub', role: 'status' });
  const content = el('div', { class: 'adm-report' });
  const panel = el('section', {
    id: 'adm-panel-analytics', role: 'tabpanel', 'aria-labelledby': 'adm-tab-analytics',
  }, el('div', { class: 'adm-toolbar' },
    el('div', {}, el('h2', {}, 'Visitor analytics'), status),
    el('div', { class: 'adm-actions' }, range, download, reload)),
  content);
  let token = 0;

  async function refresh() {
    const query = '?days=' + range.value;
    const current = ++token;
    download.href = '/api/admin/analytics/export.csv' + query;
    setOff(reload, true);
    status.textContent = 'Loading analytics…';
    content.setAttribute('aria-busy', 'true');
    content.replaceChildren();
    try {
      const response = await fetch('/api/admin/analytics' + query, {
        credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20_000),
      });
      if (current !== token) return;
      if (response.status === 401) { window.location.reload(); return; }
      if (!response.ok) throw Error();
      const report: Report = await response.json();
      if (current !== token) return;
      if (!report.ok || !report.daily?.length) throw Error();
      content.replaceChildren(...reportContent(report));
      status.textContent = `${shortDate(report.daily[0].day)} – ${shortDate(report.daily.at(-1)!.day)} UTC · Includes today`;
    } catch {
      if (current === token) status.textContent = 'Could not load analytics. Try Refresh.';
    } finally {
      if (current === token) {
        content.removeAttribute('aria-busy');
        setOff(reload, false);
      }
    }
  }
  range.addEventListener('change', () => { void refresh(); });
  reload.addEventListener('click', () => { if (!isOff(reload)) void refresh(); });
  return { panel, open() { if (!token) void refresh(); } };
}

mountAdmin();
