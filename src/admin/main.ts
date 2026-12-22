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

type AdminTab = 'users' | 'feedback';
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

const PAGE_SIZE = 50;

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

function fmtDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function fmtDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function safeHttpUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

function statCard(label: string, value: string): HTMLElement {
  return el('div', { class: 'adm-stat' }, el('p', { class: 'adm-stat-label' }, label), el('p', { class: 'adm-stat-val' }, value));
}

function mountAdmin(): void {
  const root = document.getElementById('admin-root');
  if (!root) return;

  const initialTab: AdminTab = new URLSearchParams(window.location.search).get('tab') === 'feedback' ? 'feedback' : 'users';
  let activeTab: AdminTab = initialTab;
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
  let fbData: AdminFeedbackResponse | null = null;
  let fbSearchTimer: number | undefined;
  let fbFetchToken = 0;

  // Reply modal state
  let replyTarget: AdminFeedbackRow | null = null;
  let replySending = false;
  let replyError = '';
  let lastTriggerEl: HTMLElement | null = null;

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
      el('p', { class: 'adm-kicker' }, 'The Third Beis HaMikdash 3D · Admin Console'),
      el('h1', {}, 'Users & Feedback'),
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

  // Top-level tabs: User Accounts | Feedback
  const usersCountBadge = el('span', { class: 'adm-tab-badge' }, '0');
  const fbOpenBadge = el('span', { class: 'adm-tab-badge is-gold' }, '0');
  const tabUsersBtn = el(
    'button',
    {
      type: 'button',
      role: 'tab',
      id: 'adm-tab-users',
      class: 'adm-tab',
      'aria-selected': String(activeTab === 'users'),
      'aria-controls': 'adm-panel-users',
    },
    'User Accounts ',
    usersCountBadge,
  );
  const tabFeedbackBtn = el(
    'button',
    {
      type: 'button',
      role: 'tab',
      id: 'adm-tab-feedback',
      class: 'adm-tab',
      'aria-selected': String(activeTab === 'feedback'),
      'aria-controls': 'adm-panel-feedback',
    },
    'Feedback ',
    fbOpenBadge,
  );
  const tabList = el('div', { class: 'adm-tabs', role: 'tablist', 'aria-label': 'Admin sections' }, tabUsersBtn, tabFeedbackBtn);

  function setActiveTab(next: AdminTab): void {
    if (activeTab === next) return;
    activeTab = next;
    const url = new URL(window.location.href);
    if (next === 'feedback') url.searchParams.set('tab', 'feedback');
    else url.searchParams.delete('tab');
    window.history.replaceState(null, '', url.toString());
    renderTabs();
  }

  tabUsersBtn.addEventListener('click', () => setActiveTab('users'));
  tabFeedbackBtn.addEventListener('click', () => setActiveTab('feedback'));
  tabList.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next: AdminTab = activeTab === 'users' ? 'feedback' : 'users';
      setActiveTab(next);
      (next === 'users' ? tabUsersBtn : tabFeedbackBtn).focus();
    }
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
  userRefreshBtn.addEventListener('click', () => { void loadUsers(); });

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

  const userPagerInfo = el('span', {});
  const userPrevBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Previous');
  const userNextBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Next');
  userPrevBtn.addEventListener('click', () => {
    if (userOffset <= 0) return;
    userOffset = Math.max(0, userOffset - PAGE_SIZE);
    void loadUsers();
  });
  userNextBtn.addEventListener('click', () => {
    const total = userData?.totalMatching ?? 0;
    if (userOffset + PAGE_SIZE >= total) return;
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
  const fbBannerSlot = el('div', {});
  const fbStatsGrid = el('section', { class: 'adm-stats', 'aria-label': 'Feedback totals' });

  const fbSearchInput = el('input', {
    type: 'search',
    class: 'adm-search',
    placeholder: 'Search by name, email, subject, details, or #issue…',
    'aria-label': 'Search feedback submissions',
  });
  fbSearchInput.addEventListener('input', () => {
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
      fbFilter = item.id;
      fbOffset = 0;
      for (const [id, b] of fbFilterButtons) b.setAttribute('aria-pressed', String(id === fbFilter));
      void loadFeedback();
    });
    fbFilterButtons.set(item.id, btn);
    fbFilterRow.append(btn);
  }

  const fbRefreshBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Refresh');
  fbRefreshBtn.addEventListener('click', () => { void loadFeedback(); });

  const fbExportLink = el('a', {
    class: 'adm-link-btn adm-btn-primary',
    href: '/api/admin/feedback/export.csv',
    download: 'mikdash-feedback.csv',
  }, 'Export Feedback CSV');

  const fbToolbar = el(
    'div',
    { class: 'adm-toolbar' },
    fbSearchInput,
    el('div', { class: 'adm-actions' }, fbRefreshBtn, fbExportLink),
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

  const fbPagerInfo = el('span', {});
  const fbPrevBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Previous');
  const fbNextBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Next');
  fbPrevBtn.addEventListener('click', () => {
    if (fbOffset <= 0) return;
    fbOffset = Math.max(0, fbOffset - PAGE_SIZE);
    void loadFeedback();
  });
  fbNextBtn.addEventListener('click', () => {
    const total = fbData?.totalMatching ?? 0;
    if (fbOffset + PAGE_SIZE >= total) return;
    fbOffset += PAGE_SIZE;
    void loadFeedback();
  });
  const fbPager = el('div', { class: 'adm-pager' }, fbPagerInfo, el('div', { class: 'adm-pager-btns' }, fbPrevBtn, fbNextBtn));

  const feedbackPanel = el(
    'section',
    { id: 'adm-panel-feedback', role: 'tabpanel', 'aria-labelledby': 'adm-tab-feedback' },
    fbBannerSlot,
    fbStatsGrid,
    fbToolbar,
    fbFilterRow,
    fbTableWrap,
    fbPager,
  );

  // -------------------------------------------------------------------------
  // Reply Modal (sends via Cloudflare Email Service with Reply-To: info@ or feedback@)
  // -------------------------------------------------------------------------
  const replyModalBackdrop = el('div', { class: 'adm-modal-backdrop', hidden: '' });
  const replyModalCard = el('div', {
    class: 'adm-modal',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'adm-reply-title',
  });
  const replyTitleEl = el('h2', { id: 'adm-reply-title' }, 'Reply to Feedback');
  const replyCloseBtn = el('button', { type: 'button', class: 'adm-btn', 'aria-label': 'Close reply dialog' }, 'Close');
  const replyMetaEl = el('div', { class: 'adm-reply-meta' });
  const replyOriginalEl = el('div', { class: 'adm-reply-orig' });
  const replyPrevEl = el('div', { class: 'adm-reply-prev' });
  const replyErrorSlot = el('div', {});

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
    el('div', { class: 'adm-modal-actions' }, replySendBtn, replyMailtoFallback, replyCancelBtn),
  );

  replyModalCard.append(
    el('div', { class: 'adm-modal-head' }, replyTitleEl, replyCloseBtn),
    replyMetaEl,
    replyOriginalEl,
    replyPrevEl,
    replyForm,
  );
  replyModalBackdrop.append(replyModalCard);

  function closeReplyModal(): void {
    replyTarget = null;
    replySending = false;
    replyError = '';
    replyModalBackdrop.hidden = true;
    lastTriggerEl?.focus();
    lastTriggerEl = null;
  }

  function openReplyModal(item: AdminFeedbackRow, trigger: HTMLElement): void {
    const recipient = (item.email || item.accountEmail).trim();
    if (!recipient) return;
    replyTarget = item;
    replySending = false;
    replyError = '';
    lastTriggerEl = trigger;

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

    replySubjectInput.value = `Re: ${item.title || 'Your feedback'} · The Third Beis HaMikdash`;
    replyBodyInput.value = '';
    replyMailtoFallback.setAttribute(
      'href',
      `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(replySubjectInput.value)}`,
    );
    renderReplyState();
    replyModalBackdrop.hidden = false;
    replyBodyInput.focus();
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
    replySendBtn.disabled = replySending;
    replySendBtn.textContent = replySending ? 'Sending…' : 'Send Email Reply';
  }

  replySubjectInput.addEventListener('input', () => {
    if (!replyTarget) return;
    const recipient = (replyTarget.email || replyTarget.accountEmail).trim();
    replyMailtoFallback.setAttribute(
      'href',
      `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(replySubjectInput.value)}&body=${encodeURIComponent(replyBodyInput.value)}`,
    );
  });
  replyBodyInput.addEventListener('input', () => {
    if (!replyTarget) return;
    const recipient = (replyTarget.email || replyTarget.accountEmail).trim();
    replyMailtoFallback.setAttribute(
      'href',
      `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(replySubjectInput.value)}&body=${encodeURIComponent(replyBodyInput.value)}`,
    );
  });

  replyCloseBtn.addEventListener('click', closeReplyModal);
  replyCancelBtn.addEventListener('click', closeReplyModal);
  replyModalBackdrop.addEventListener('click', (e) => {
    if (e.target === replyModalBackdrop) closeReplyModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !replyModalBackdrop.hidden) {
      e.preventDefault();
      closeReplyModal();
    }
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
      return;
    }
    replySending = true;
    replyError = '';
    renderReplyState();
    const targetId = replyTarget.id;
    const targetEmail = (replyTarget.email || replyTarget.accountEmail).trim();
    void fetch(`/api/admin/feedback/${targetId}/reply`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ subject, message, replyTo }),
    })
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
        if (!res.ok || !body?.ok) {
          replyError = body?.error === 'email_not_configured'
            ? 'Email sending is not enabled on this Cloudflare Worker yet. Use "Open in Mail App" below, or enable Email Sending in Wrangler.'
            : (body?.error ? `Could not send reply (${body.error}).` : `Could not send reply (HTTP ${res.status}).`);
          replySending = false;
          renderReplyState();
          return;
        }
        fbStatusNotice = `Reply sent to ${targetEmail} (Reply-To: ${replyTo}).`;
        closeReplyModal();
        await loadFeedback();
      })
      .catch(() => {
        replyError = 'Network error while sending reply.';
        replySending = false;
        renderReplyState();
      });
  });

  const mainEl = el('main', { id: 'adm-main', tabindex: '-1' }, tabList, usersPanel, feedbackPanel);
  shell.append(head, mainEl, replyModalBackdrop);
  root.replaceChildren(shell);

  function renderTabs(): void {
    const isUsers = activeTab === 'users';
    tabUsersBtn.setAttribute('aria-selected', String(isUsers));
    tabFeedbackBtn.setAttribute('aria-selected', String(!isUsers));
    usersPanel.hidden = !isUsers;
    feedbackPanel.hidden = isUsers;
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
            el('td', { class: 'adm-num', title: u.createdAt }, fmtDate(u.createdAt)),
            el('td', { class: 'adm-num', title: u.lastLoginAt }, fmtDateTime(u.lastLoginAt)),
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
    userPrevBtn.disabled = userLoading || userOffset <= 0;
    userNextBtn.disabled = userLoading || userOffset + PAGE_SIZE >= total;
    userRefreshBtn.disabled = userLoading;
  }

  function renderFeedback(): void {
    renderTabs();
    fbBannerSlot.replaceChildren();
    if (fbError) {
      fbBannerSlot.append(el('div', { class: 'adm-banner is-err', role: 'alert' }, fbError));
    } else if (fbStatusNotice) {
      fbBannerSlot.append(el('div', { class: 'adm-banner is-ok', role: 'status' }, fbStatusNotice));
    }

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
              el('div', { class: 'adm-user-email' }, el('a', { class: 'adm-issue-link', href: `mailto:${item.email}` }, item.email)),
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
            ? el('a', { class: 'adm-issue-link', href: issueUrl, target: '_blank', rel: 'noopener noreferrer' }, item.publicIssueNumber ? `Issue #${item.publicIssueNumber} ↗` : 'Public Issue ↗')
            : null,
          item.era ? el('span', { class: 'adm-user-email' }, item.era) : null,
        );
        reportCell.append(topLine, el('div', { class: 'adm-user-name adm-report-title' }, item.title || '—'));
        if (item.excerpt) {
          reportCell.append(el('p', { class: 'adm-excerpt' }, item.excerpt));
        }
        if (item.lastRepliedAt) {
          reportCell.append(
            el('div', { class: 'adm-replied-note' }, `Replied ${fmtDateTime(item.lastRepliedAt)}${item.repliedBy ? ` · ${item.repliedBy}` : ''}`),
          );
        }

        const statusSelect = el(
          'select',
          { class: 'adm-select', 'aria-label': `Status for feedback #${item.id}` },
          el('option', { value: 'open' }, 'Open'),
          el('option', { value: 'replied' }, 'Replied'),
          el('option', { value: 'archived' }, 'Archived'),
        );
        statusSelect.value = item.status;
        statusSelect.addEventListener('change', () => {
          const next = statusSelect.value as 'open' | 'replied' | 'archived';
          statusSelect.disabled = true;
          void updateFeedbackStatus(item.id, next).finally(() => { statusSelect.disabled = false; });
        });

        const actionBtns = el('div', { class: 'adm-row-actions' });
        if (replyEmail) {
          const replyBtn = el('button', { type: 'button', class: 'adm-btn adm-btn-primary' }, item.lastRepliedAt ? 'Reply Again' : 'Reply');
          replyBtn.addEventListener('click', () => openReplyModal(item, replyBtn));
          actionBtns.append(replyBtn);
        }
        const deleteBtn = el('button', { type: 'button', class: 'adm-btn adm-btn-danger' }, 'Delete');
        deleteBtn.addEventListener('click', () => {
          if (!window.confirm(`Permanently delete feedback record #${item.id}?`)) return;
          deleteBtn.disabled = true;
          void deleteFeedbackItem(item.id).finally(() => { deleteBtn.disabled = false; });
        });
        actionBtns.append(deleteBtn);

        fbTbody.append(
          el(
            'tr',
            {},
            submitterCell,
            reportCell,
            el('td', {}, statusSelect),
            el('td', { class: 'adm-num', title: item.createdAt }, fmtDateTime(item.createdAt)),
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
    fbPrevBtn.disabled = fbLoading || fbOffset <= 0;
    fbNextBtn.disabled = fbLoading || fbOffset + PAGE_SIZE >= total;
    fbRefreshBtn.disabled = fbLoading;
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

  async function updateFeedbackStatus(id: number, status: 'open' | 'replied' | 'archived'): Promise<void> {
    try {
      const res = await fetch(`/api/admin/feedback/${id}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        fbError = `Could not update status (HTTP ${res.status}).`;
        renderFeedback();
        return;
      }
      await loadFeedback();
    } catch {
      fbError = 'Network error while updating feedback status.';
      renderFeedback();
    }
  }

  async function deleteFeedbackItem(id: number): Promise<void> {
    try {
      const res = await fetch(`/api/admin/feedback/${id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        fbError = `Could not delete feedback record (HTTP ${res.status}).`;
        renderFeedback();
        return;
      }
      await loadFeedback();
    } catch {
      fbError = 'Network error while deleting feedback record.';
      renderFeedback();
    }
  }

  renderUsers();
  renderFeedback();
  void loadUsers();
  void loadFeedback();
}

mountAdmin();
