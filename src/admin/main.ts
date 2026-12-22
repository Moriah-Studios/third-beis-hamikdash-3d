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

type UserFilter = 'all' | 'opted_in' | 'verified' | 'unverified' | 'google' | 'password' | 'admins';

const FILTERS: ReadonlyArray<{ id: UserFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'opted_in', label: 'Email Opt-In' },
  { id: 'verified', label: 'Verified' },
  { id: 'unverified', label: 'Unverified' },
  { id: 'google', label: 'Google' },
  { id: 'password', label: 'Password' },
  { id: 'admins', label: 'Admins' },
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

function mountAdmin(): void {
  const root = document.getElementById('admin-root');
  if (!root) return;

  let query = '';
  let filter: UserFilter = 'all';
  let offset = 0;
  let loading = true;
  let errorText = '';
  let data: AdminUsersResponse | null = null;
  let searchTimer: number | undefined;
  let fetchToken = 0;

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
      el('p', { class: 'adm-kicker' }, 'The Third Beis HaMikdash 3D · Admin'),
      el('h1', {}, 'User Accounts'),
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

  const bannerSlot = el('div', {});
  const statsGrid = el('section', { class: 'adm-stats', 'aria-label': 'Account totals' });

  const searchInput = el('input', {
    type: 'search',
    class: 'adm-search',
    placeholder: 'Search by email or display name…',
    'aria-label': 'Search users by email or display name',
  });
  searchInput.addEventListener('input', () => {
    query = searchInput.value.trim();
    offset = 0;
    if (searchTimer !== undefined) window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => { void loadUsers(); }, 220);
  });

  const filterRow = el('div', { class: 'adm-filters', role: 'group', 'aria-label': 'Filter users' });
  const filterButtons = new Map<UserFilter, HTMLButtonElement>();
  for (const item of FILTERS) {
    const btn = el('button', {
      type: 'button',
      class: 'adm-chip',
      'aria-pressed': String(item.id === filter),
    }, item.label);
    btn.addEventListener('click', () => {
      if (filter === item.id) return;
      filter = item.id;
      offset = 0;
      for (const [id, b] of filterButtons) b.setAttribute('aria-pressed', String(id === filter));
      void loadUsers();
    });
    filterButtons.set(item.id, btn);
    filterRow.append(btn);
  }

  const refreshBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Refresh');
  refreshBtn.addEventListener('click', () => { void loadUsers(); });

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

  const toolbar = el(
    'div',
    { class: 'adm-toolbar' },
    searchInput,
    el('div', { class: 'adm-actions' }, refreshBtn, exportOptInLink, exportAllLink),
  );

  const tbody = el('tbody', {});
  const tableWrap = el(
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
      tbody,
    ),
  );

  const pagerInfo = el('span', {});
  const prevBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Previous');
  const nextBtn = el('button', { type: 'button', class: 'adm-btn' }, 'Next');
  prevBtn.addEventListener('click', () => {
    if (offset <= 0) return;
    offset = Math.max(0, offset - PAGE_SIZE);
    void loadUsers();
  });
  nextBtn.addEventListener('click', () => {
    const total = data?.totalMatching ?? 0;
    if (offset + PAGE_SIZE >= total) return;
    offset += PAGE_SIZE;
    void loadUsers();
  });
  const pager = el('div', { class: 'adm-pager' }, pagerInfo, el('div', { class: 'adm-pager-btns' }, prevBtn, nextBtn));

  const mainEl = el('main', { id: 'adm-main', tabindex: '-1' }, bannerSlot, statsGrid, toolbar, filterRow, tableWrap, pager);
  shell.append(head, mainEl);
  root.replaceChildren(shell);

  function render(): void {
    headerSub.textContent = data?.adminEmail
      ? `Signed in as ${data.adminEmail}`
      : (loading ? 'Loading administrator session…' : 'Administrator access');

    bannerSlot.replaceChildren();
    if (errorText) {
      bannerSlot.append(el('div', { class: 'adm-banner is-err', role: 'alert' }, errorText));
    } else if (data && data.migration0006Applied === false) {
      bannerSlot.append(
        el(
          'div',
          { class: 'adm-banner', role: 'status' },
          'Database migration 0006 is not applied on this D1 database yet (email consent and custom tour counts require it). Run: ',
          el('br', {}),
          el('code', {}, 'npx wrangler d1 migrations apply mikdash-db --remote'),
        ),
      );
    }

    const st = data?.stats;
    statsGrid.replaceChildren(
      statCard('Total Users', st ? String(st.totalUsers) : '—'),
      statCard('Email Subscribers', st ? String(st.optedInUsers) : '—'),
      statCard('Verified Emails', st ? String(st.verifiedUsers) : '—'),
      statCard('Google Accounts', st ? String(st.googleUsers) : '—'),
      statCard('Saved Tours', st ? String(st.totalTours) : '—'),
      statCard('Bookmarks & Presets', st ? `${st.totalBookmarks} / ${st.totalPresets}` : '—'),
    );

    tbody.replaceChildren();
    if (loading && !data) {
      tbody.append(el('tr', {}, el('td', { colspan: '6', class: 'adm-empty' }, 'Loading users…')));
    } else if (!data?.users || data.users.length === 0) {
      tbody.append(el('tr', {}, el('td', { colspan: '6', class: 'adm-empty' }, 'No matching users found.')));
    } else {
      for (const u of data.users) {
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
        tbody.append(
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

    const total = data?.totalMatching ?? 0;
    const shown = data?.users?.length ?? 0;
    const start = shown === 0 ? 0 : offset + 1;
    const end = offset + shown;
    pagerInfo.textContent = total === 0
      ? '0 users'
      : `Showing ${start}–${end} of ${total} matching user${total === 1 ? '' : 's'}`;
    prevBtn.disabled = loading || offset <= 0;
    nextBtn.disabled = loading || offset + PAGE_SIZE >= total;
    refreshBtn.disabled = loading;
  }

  function statCard(label: string, value: string): HTMLElement {
    return el('div', { class: 'adm-stat' }, el('p', { class: 'adm-stat-label' }, label), el('p', { class: 'adm-stat-val' }, value));
  }

  async function loadUsers(): Promise<void> {
    const token = ++fetchToken;
    loading = true;
    errorText = '';
    render();
    try {
      const qs = new URLSearchParams({
        filter,
        limit: String(PAGE_SIZE),
        offset: String(offset),
      });
      if (query) qs.set('q', query);
      const res = await fetch(`/api/admin/users?${qs.toString()}`, {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (token !== fetchToken) return;
      if (res.status === 401) {
        window.location.assign('/admin');
        return;
      }
      const body = (await res.json().catch(() => null)) as AdminUsersResponse | null;
      if (!res.ok || !body?.ok) {
        errorText = body?.error === 'admin_required'
          ? 'Administrator access is required to view user accounts.'
          : (body?.error ? `Could not load users (${body.error}).` : `Could not load users (HTTP ${res.status}).`);
        loading = false;
        render();
        return;
      }
      data = body;
      loading = false;
      render();
    } catch {
      if (token !== fetchToken) return;
      errorText = 'Network error while loading user accounts.';
      loading = false;
      render();
    }
  }

  render();
  void loadUsers();
}

mountAdmin();
