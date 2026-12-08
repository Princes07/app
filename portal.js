/* =====================================================================
   ELIVENT — STAFF PORTAL (staff.html only; the customer site never loads this file)
   ===================================================================== */
const state = { user: null, view: 'dashboard', cal: { y: new Date().getFullYear(), m: new Date().getMonth() }, f: {}, payTab: 'overview', pkgTab: 'all' };
const NAV = [
  ['dashboard', '🏠', 'Dashboard'], ['bookings', '📝', 'Bookings'], ['calendar', '📅', 'Event Calendar'],
  ['packages', '🎁', 'Packages & Services'], ['payments', '💳', 'Payments & Budget'], ['staff', '👥', 'Staff Assignment'],
  ['equipment', '🎛️', 'Equipment & Inventory'], ['clients', '📇', 'Clients'], ['reports', '📊', 'Reports'], ['users', '🔐', 'Users & Settings']
];
const role = () => ROLES[state.user.role];
const can = (m) => role().access.includes(m);
const canW = (m) => role().write.includes(m);
const seesMoney = () => role().money;

const head = (t, s, actions = '') => `<div class="page-head"><div><h1>${t}</h1><p>${s}</p></div><div class="head-actions">${actions}</div></div>`;
const btn = (action, label, cls = 'primary', extra = '') => `<button class="btn ${cls}" data-action="${action}" ${extra}>${label}</button>`;
const empty = (msg, icon = '📭') => `<div class="empty"><span>${icon}</span>${esc(msg)}</div>`;
const rowBtn = (action, id, icon, title) => `<button class="icon-btn" data-action="${action}" data-id="${id}" title="${title}">${icon}</button>`;

/* ----- reminders & notifications ----- */
function getReminders() {
  const out = []; const bks = DB.all('bookings').filter((b) => b.status !== 'Cancelled' && b.status !== 'Completed');
  bks.filter((b) => { const n = daysUntil(b.date); return n >= 0 && n <= 7; }).sort((a, b) => a.date.localeCompare(b.date)).forEach((b) => {
    const n = daysUntil(b.date);
    out.push({ icon: '⏰', level: n <= 2 ? 'bad' : 'warn', text: `${b.title} (${b.ref}) is ${n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days'} — ${fmtDate(b.date)}, ${b.venue}.` });
  });
  if (can('bookings')) {
    const p = DB.all('bookings').filter((b) => b.status === 'Pending').length;
    if (p) out.push({ icon: '📨', level: 'warn', text: `${p} booking request${p > 1 ? 's are' : ' is'} waiting for review.` });
  }
  if (can('payments')) {
    bks.filter((b) => balanceFor(b) > 0 && daysUntil(b.date) <= 14 && daysUntil(b.date) >= 0 && b.total > 0).forEach((b) => {
      out.push({ icon: '💳', level: 'bad', text: `Pending transaction: ${b.ref} has ${peso(balanceFor(b))} unpaid, event on ${fmtDate(b.date)}.` });
    });
  }
  if (can('bookings')) {
    DB.all('bookings').filter((b) => b.status === 'Awaiting payment').forEach((b) => out.push({ icon: '⏳', level: 'warn', text: `${b.ref} (${b.title}) is holding ${fmtDate(b.date)} — reservation fee unpaid, held until ${fmtDateTime(b.holdUntil)}.` }));
  }
  if (can('payments')) {
    const v = DB.all('payments').filter((p) => p.status === 'For verification').length;
    if (v) out.push({ icon: '🧾', level: 'warn', text: `${v} online payment${v > 1 ? 's are' : ' is'} waiting for verification (Payments & Budget).` });
  }
  if (can('clients')) {
    const q = DB.all('inquiries').filter((i) => i.status === 'New').length;
    if (q) out.push({ icon: '💬', level: 'warn', text: `${q} new website inquir${q > 1 ? 'ies' : 'y'} to answer.` });
  }
  return out;
}

/* ----- portal shell ----- */
function showPortal() {
  document.body.classList.add('in-portal'); window.scrollTo(0, 0); renderPortal();
}
function renderPortal() {
  const u = state.user;
  if (!can(state.view)) state.view = 'dashboard';
  const items = NAV.filter(([k]) => can(k));
  const title = (NAV.find(([k]) => k === state.view) || [])[2];
  $('#portal').innerHTML = `
    <aside class="sidebar" id="sidebar">
      <a class="brand light"><span class="brand-mark">✦</span> ELIVENT</a>
      <nav class="side-nav">${items.map(([k, i, l]) => `<button data-action="nav" data-view="${k}" class="${k === state.view ? 'on' : ''}"><span>${i}</span>${l}</button>`).join('')}</nav>
      <div class="side-foot"><small>Signed in as ${esc(u.name)}</small>${btn('logout', 'Sign out', 'ghost', 'style="color:#fff;border-color:rgba(255,255,255,.3)"')}</div>
    </aside>
    <div class="main-wrap">
      <header class="topbar">
        <button class="menu-btn" data-action="side-toggle" aria-label="Menu">☰</button>
        <h2>${esc(title)}</h2>
        <button class="bell" data-action="bell" title="Reminders" id="bell">🔔<b id="bell-count"></b></button>
        <div class="user-chip"><span class="avatar">${esc(u.name.charAt(0))}</span><div><b>${esc(u.name)}</b><small>${esc(u.role)}</small></div></div>
      </header>
      <main class="content" id="content">${VIEWS[state.view]()}</main>
    </div>`;
  updateBell();
}
function refresh() {
  const c = $('#content'); if (!c) return;
  const y = window.scrollY; c.innerHTML = VIEWS[state.view](); updateBell(); window.scrollTo(0, y);
}
function updateBell() {
  const n = getReminders().length; const b = $('#bell-count');
  if (b) { b.textContent = n; b.style.display = n ? 'grid' : 'none'; }
}
function refreshList() { const l = $('#list'); if (l && LISTS[state.view]) l.innerHTML = LISTS[state.view](); }

/* ---------------------------- VIEWS ---------------------------- */
const VIEWS = {}; const LISTS = {};

/* ===== Dashboard ===== */
VIEWS.dashboard = () => {
  const bks = DB.all('bookings'); const act = bks.filter((b) => b.status !== 'Cancelled');
  const up = act.filter((b) => b.date >= todayStr() && b.status !== 'Completed').sort((a, b) => a.date.localeCompare(b.date));
  const hr = new Date().getHours(); const part = hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening';
  const cards = [['📅', 'Upcoming events', up.length], ['⏳', 'Awaiting payment', bks.filter((b) => b.status === 'Awaiting payment').length], ['📨', 'Pending requests', bks.filter((b) => b.status === 'Pending').length], ['📇', 'Clients', DB.all('clients').length]];
  if (seesMoney()) {
    const rev = DB.all('payments').filter(countsAsPaid).reduce((s, p) => s + Number(p.amount), 0);
    const exp = DB.all('expenses').reduce((s, e) => s + Number(e.amount), 0);
    const out = act.reduce((s, b) => s + balanceFor(b), 0);
    cards.push(['💰', 'Payments received', peso(rev)], ['🧾', 'Outstanding balance', peso(out)], ['📉', 'Expenses', peso(exp)]);
  }
  const quick = [];
  if (canW('bookings')) quick.push(btn('book-new', '＋ New booking'));
  if (canW('payments')) quick.push(btn('pay-new', '＋ Record payment', 'ghost'));
  if (canW('staff')) quick.push(btn('asg-new', '＋ Assign staff', 'ghost'));
  if (canW('equipment')) quick.push(btn('alloc-new', '＋ Allocate equipment', 'ghost'));
  const rem = getReminders();
  return head(`Good ${part}, ${esc(state.user.name.split(' ')[0])} 👋`, `${esc(state.user.role)} — ${esc(role().desc)}`, `<div class="quick">${quick.join('')}</div>`) +
    `<div class="stats">${cards.map(([i, l, v]) => `<div class="stat"><div class="ico">${i}</div><div><b>${v}</b><small>${l}</small></div></div>`).join('')}</div>
    <div class="grid-2 wide-left">
      <section class="panel"><h3>Upcoming events</h3>${up.length ? `<div class="list">${up.slice(0, 6).map((b) => {
        const d = new Date(b.date + 'T00:00:00');
        return `<div class="list-item"><div class="date"><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-US', { month: 'short' })}</small></div>
          <div class="grow"><b>${esc(b.title)}</b><small>${esc(b.venue)} · ${esc(b.guests)} guests · ${esc(fmtTime(b.time))}</small></div>${badge(b.status)}
          ${can('bookings') || can('calendar') ? rowBtn('book-view', b.id, '👁', 'View') : ''}</div>`;
      }).join('')}</div>` : empty('No upcoming events.', '🎈')}</section>
      <section class="panel"><h3>Reminders</h3>${rem.length ? `<div class="list">${rem.map((r) => `<div class="reminder ${r.level}"><span>${r.icon}</span><span>${esc(r.text)}</span></div>`).join('')}</div>` : empty('You are all caught up.', '✅')}</section>
    </div>`;
};

/* ===== Bookings ===== */
LISTS.bookings = () => {
  const q = (state.f.bkq || '').toLowerCase(); const st = state.f.bkst || 'All';
  const rows = DB.all('bookings').filter((b) => (st === 'All' || b.status === st) &&
    (!q || [b.ref, b.title, b.venue, b.eventType, clientName(b.clientId)].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!rows.length) return empty('No bookings match your filters.');
  const w = canW('bookings'); const money = seesMoney();
  return `<div class="table-wrap"><table><thead><tr><th>Ref</th><th>Event</th><th>Client</th><th>Date</th><th>Venue</th><th class="num">Guests</th>${money ? '<th class="num">Balance</th>' : ''}<th>Status</th><th></th></tr></thead><tbody>
    ${rows.map((b) => `<tr><td><b>${esc(b.ref)}</b>${b.source === 'website' ? '<small>🌐 website</small>' : ''}</td>
      <td>${esc(b.title)}<small>${esc(b.eventType)}</small></td><td>${esc(clientName(b.clientId))}</td>
      <td>${fmtDate(b.date)}<small>${esc(fmtTime(b.time))}</small></td><td>${esc(b.venue)}</td><td class="num">${esc(b.guests)}</td>
      ${money ? `<td class="num">${b.total ? peso(balanceFor(b)) : '—'}</td>` : ''}
      <td>${w ? `<select class="status-select" data-change="status" data-id="${b.id}">${STATUSES.map((s) => `<option ${s === b.status ? 'selected' : ''}>${s}</option>`).join('')}</select>` : badge(b.status)}</td>
      <td class="actions">${rowBtn('book-view', b.id, '👁', 'View')}${w ? rowBtn('book-edit', b.id, '✎', 'Edit') + rowBtn('book-del', b.id, '🗑', 'Delete') : ''}</td></tr>`).join('')}
    </tbody></table></div>`;
};
VIEWS.bookings = () => head('Bookings', 'Client requests and event reservations.', canW('bookings') ? btn('book-new', '＋ New booking') : '') +
  `<div class="toolbar"><input type="search" placeholder="Search ref, event, client, venue…" data-filter="bkq" value="${esc(state.f.bkq || '')}">
   <select data-filter="bkst">${['All', ...STATUSES].map((s) => `<option ${s === (state.f.bkst || 'All') ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
   <div id="list">${LISTS.bookings()}</div>`;

function bookingModal(b) {
  const isNew = !b;
  b = b || { status: 'Confirmed', time: '14:00', guests: 50, eventType: 'Wedding', date: '', source: 'staff' };
  const clients = DB.all('clients');
  if (!clients.length) { toast('Add a client first (Clients page).', 'warn'); return; }
  const pk = DB.all('packages').filter((p) => p.type === 'package');
  openModal({
    title: isNew ? 'New booking' : `Edit booking ${b.ref}`, wide: true, submitText: isNew ? 'Create booking' : 'Save changes',
    body: `<div class="form-grid">
      ${field('clientId', 'Client', { options: clients.map((c) => [c.id, c.name]), value: b.clientId, required: true })}
      ${field('eventType', 'Event type', { options: EVENT_TYPES, value: b.eventType, required: true })}
      ${field('title', 'Event title', { value: b.title, required: true, span: 2, placeholder: 'e.g. Santos Wedding' })}
      ${field('date', 'Date', { type: 'date', value: b.date, required: true })}
      ${field('time', 'Start time', { type: 'time', value: b.time })}
      ${field('venue', 'Venue', { value: b.venue === TBD ? '' : b.venue, placeholder: 'Leave blank if to be decided' })}
      ${field('guests', 'Guests', { type: 'number', value: b.guests, required: true, attrs: 'min="1"' })}
      ${field('packageId', 'Package', { options: [['', 'Custom / none']].concat(pk.map((p) => [p.id, `${p.name} — ${peso(p.price)}`])), value: b.packageId || '' })}
      ${field('total', 'Contract amount (₱)', { type: 'number', value: b.total || 0, attrs: 'min="0"' })}
      ${field('estimatedBudget', 'Client est. budget (₱)', { type: 'number', value: b.estimatedBudget || 0, attrs: 'min="0"' })}
      ${field('status', 'Status', { options: STATUSES, value: b.status })}
      ${field('theme', 'Theme / preferences', { type: 'textarea', value: b.theme || '', span: 2 })}
      ${field('notes', 'Internal notes', { type: 'textarea', value: b.notes || '', span: 2 })}
    </div>`,
    onOpen: (f) => f.elements.packageId.addEventListener('change', () => { const p = DB.get('packages', f.elements.packageId.value); if (p) f.elements.total.value = p.price; }),
    onSubmit: (d) => {
      const venue = (d.venue || '').trim() || TBD;
      if (d.status !== 'Cancelled') {
        const c = findConflict(d.date, venue, b.id);
        if (c) { toast(`Conflict: ${c.title} (${c.ref}) already uses ${venue} on that date.`, 'err'); return false; }
      }
      const rec = { clientId: d.clientId, eventType: d.eventType, title: d.title.trim(), date: d.date, time: d.time, venue, guests: +d.guests,
        packageId: d.packageId, total: +d.total || 0, estimatedBudget: +d.estimatedBudget || 0, status: d.status, theme: d.theme, notes: d.notes };
      if (isNew) DB.insert('bookings', Object.assign({ ref: DB.nextRef(), source: 'staff', createdAt: new Date().toISOString() }, rec));
      else DB.update('bookings', b.id, rec);
      toast(isNew ? 'Booking created.' : 'Booking updated.'); refresh();
    }
  });
}

function bookingView(id) {
  const b = DB.get('bookings', id); if (!b) return;
  const c = DB.get('clients', b.clientId) || {}; const pkg = DB.get('packages', b.packageId);
  const asg = DB.all('assignments').filter((a) => a.bookingId === id);
  const al = DB.all('allocations').filter((a) => a.bookingId === id);
  const money = seesMoney(); const paid = paidFor(id);
  openModal({
    title: `${b.ref} · ${b.title}`, wide: true,
    body: `<p>${badge(b.status)} <span class="hint">${esc(b.eventType)}${b.source === 'website' ? ' · submitted via website' : ''}</span></p>
      <div class="kv" style="margin-top:1rem">
        <div><small>Client</small><b>${esc(c.name)}</b></div><div><small>Contact</small><b>${esc(c.phone || '—')}</b><br><span class="hint">${esc(c.email || '')}</span></div>
        <div><small>Date & time</small><b>${fmtDate(b.date)} ${esc(fmtTime(b.time))}</b></div><div><small>Venue</small><b>${esc(b.venue)}</b></div>
        <div><small>Guests</small><b>${esc(b.guests)}</b></div><div><small>Package</small><b>${esc(pkg ? pkg.name : 'Custom')}</b></div>
        ${money ? `<div><small>Contract</small><b>${peso(b.total)}</b></div><div><small>Paid</small><b>${peso(paid)}</b></div><div><small>Balance</small><b>${peso(balanceFor(b))}</b></div><div><small>Client budget</small><b>${peso(b.estimatedBudget)}</b></div>` : ''}
      </div>
      ${b.theme ? `<div class="section-title">Theme / preferences</div><p>${esc(b.theme)}</p>` : ''}
      ${b.notes ? `<div class="section-title">Notes</div><p>${esc(b.notes)}</p>` : ''}
      <div class="section-title">Assigned staff</div>
      ${asg.length ? `<div class="chips">${asg.map((a) => `<span>${esc((DB.get('users', a.userId) || {}).name || '—')} · ${esc(a.task)}</span>`).join('')}</div>` : '<p class="hint">No staff assigned yet.</p>'}
      <div class="section-title">Equipment reserved</div>
      ${al.length ? `<div class="chips">${al.map((a) => `<span>${esc(a.qty)} × ${esc((DB.get('equipment', a.equipmentId) || {}).name || '—')}</span>`).join('')}</div>` : '<p class="hint">No equipment reserved yet.</p>'}`
  });
}

/* ===== Calendar ===== */
VIEWS.calendar = () => {
  const { y, m } = state.cal; const first = new Date(y, m, 1); const lead = first.getDay(); const days = new Date(y, m + 1, 0).getDate();
  const bks = DB.all('bookings').filter((b) => b.status !== 'Cancelled');
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<div class="cal-cell empty"></div>';
  for (let day = 1; day <= days; day++) {
    const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const evs = bks.filter((b) => b.date === ds).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const count = {}; evs.forEach((b) => { const v = (b.venue || '').toLowerCase(); if (v !== TBD.toLowerCase()) count[v] = (count[v] || 0) + 1; });
    const clash = Object.values(count).some((n) => n > 1);
    const blk = DB.all('blocked').find((x) => x.date === ds);
    cells += `<div class="cal-cell ${ds === todayStr() ? 'today' : ''} ${clash ? 'clash' : ''} ${blk ? 'blocked' : ''}"><span class="cal-num">${day}</span>${blk ? `<span class="chip blk" title="${esc(blk.reason)}">⛔ ${esc(blk.reason || 'Blocked')}</span>` : ''}${clash ? '<span class="clash-flag" title="Booking conflict">⚠</span>' : ''}
      ${evs.map((b) => `<button class="chip ${stClass(b.status)}" data-action="book-view" data-id="${b.id}" title="${esc(b.title)} — ${esc(b.venue)}">${esc(fmtTime(b.time))} ${esc(b.title)}</button>`).join('')}</div>`;
  }
  const up = bks.filter((b) => b.date >= todayStr() && b.status !== 'Completed').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 7);
  return head('Event Calendar', 'Upcoming events and reservations. Days marked ⚠ have two bookings at the same venue.',
    `${canW('bookings') ? btn('block-new', '⛔ Block a date', 'ghost sm') : ''}${btn('cal-prev', '‹', 'ghost sm')}<b style="align-self:center;min-width:150px;text-align:center">${first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b>${btn('cal-next', '›', 'ghost sm')}${btn('cal-today', 'Today', 'ghost sm')}`) +
    `<div class="legend"><span class="badge st-awaiting-payment">Awaiting payment</span><span class="badge st-pending">Pending</span><span class="badge st-confirmed">Confirmed</span><span class="badge st-completed">Completed</span></div>
    <div class="grid-2 wide-left"><div class="cal"><div class="cal-head">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div>${d}</div>`).join('')}</div><div class="cal-grid">${cells}</div></div>
    <section class="panel"><h3>Next up</h3>${up.length ? `<div class="list">${up.map((b) => `<div class="list-item"><div class="grow"><b>${esc(b.title)}</b><small>${fmtDate(b.date)} · ${esc(fmtTime(b.time))} · ${esc(b.venue)}</small></div>${rowBtn('book-view', b.id, '👁', 'View')}</div>`).join('')}</div>` : empty('Nothing scheduled.', '🗓️')}
      <h3 style="margin-top:1.4rem">Blocked dates</h3>${(() => { const bl = DB.all('blocked').filter((x) => x.date >= todayStr()).sort((a, b) => a.date.localeCompare(b.date)); return bl.length ? `<div class="list">${bl.map((x) => `<div class="list-item"><div class="grow"><b>${fmtDate(x.date)}</b><small>${esc(x.reason || 'Not available')}</small></div>${canW('bookings') ? rowBtn('block-del', x.id, '✕', 'Unblock') : ''}</div>`).join('')}</div>` : '<p class="hint">No blocked dates. Customers can book any day that still has a free slot.</p>'; })()}</section></div>`;
};

/* ===== Packages & Services ===== */
VIEWS.packages = () => {
  const tab = state.pkgTab; const w = canW('packages');
  const rows = DB.all('packages').filter((p) => tab === 'all' || p.type === tab);
  const tabs = [['all', 'All'], ['package', 'Packages'], ['service', 'Services'], ['decoration', 'Decorations']];
  return head('Packages & Services', 'Event packages, services, and decorations shown to clients on the website.', w ? btn('pkg-new', '＋ Add item') : '') +
    `<div class="tabs">${tabs.map(([k, l]) => `<button data-action="pkg-tab" data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${rows.length ? `<div class="pk-grid">${rows.map((p) => `<article class="pk-card ${p.active === 'No' ? 'off' : ''}">
      <div class="row"><span class="tag">${esc(p.type)}</span>${p.active === 'No' ? '<span class="badge b-muted">Hidden</span>' : '<span class="badge b-ok">Visible</span>'}</div>
      <h3>${esc(p.name)}</h3><div class="price" style="font-size:1.4rem">${peso(p.price)}</div><p class="hint">${esc(p.description)}</p>
      ${p.inclusions ? `<ul>${p.inclusions.split('\n').filter(Boolean).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '<div style="flex:1"></div>'}
      <div class="row"><span class="hint">${esc(p.category)}</span>${w ? `<span>${rowBtn('pkg-edit', p.id, '✎', 'Edit')}${rowBtn('pkg-del', p.id, '🗑', 'Delete')}</span>` : ''}</div></article>`).join('')}</div>` : empty('Nothing here yet.')}`;
};
function packageModal(p) {
  const isNew = !p; p = p || { type: 'package', active: 'Yes', category: 'All events' };
  openModal({
    title: isNew ? 'Add package / service' : 'Edit item', wide: true,
    body: `<div class="form-grid">
      ${field('name', 'Name', { value: p.name, required: true, span: 2 })}
      ${field('type', 'Type', { options: [['package', 'Event package'], ['service', 'Service'], ['decoration', 'Decoration']], value: p.type })}
      ${field('category', 'Suited for', { options: ['All events', ...EVENT_TYPES], value: p.category })}
      ${field('price', 'Price (₱)', { type: 'number', value: p.price || '', required: true, attrs: 'min="0"' })}
      ${field('active', 'Shown on website', { options: [['Yes', 'Yes'], ['No', 'No (hidden)']], value: p.active })}
      ${field('description', 'Short description', { value: p.description, span: 2 })}
      ${field('inclusions', 'Inclusions (one per line)', { type: 'textarea', value: p.inclusions, span: 2 })}
    </div>`,
    onSubmit: (d) => {
      const rec = { name: d.name.trim(), type: d.type, category: d.category, price: +d.price, active: d.active, description: d.description, inclusions: d.inclusions };
      if (isNew) DB.insert('packages', rec); else DB.update('packages', p.id, rec);
      toast('Saved.'); refresh();
    }
  });
}

/* ===== Payments & Budget ===== */
VIEWS.payments = () => {
  const tab = state.payTab; const w = canW('payments');
  const tabs = [['overview', 'Budget overview'], ['payments', 'Client payments'], ['expenses', 'Expenses']];
  const actions = w ? (tab === 'expenses' ? btn('exp-new', '＋ Add expense') : btn('pay-new', '＋ Record payment')) : '';
  let body = '';
  const bks = DB.all('bookings').filter((b) => b.status !== 'Cancelled').sort((a, b) => a.date.localeCompare(b.date));
  if (tab === 'overview') {
    body = bks.length ? `<div class="table-wrap"><table><thead><tr><th>Event</th><th>Date</th><th class="num">Client budget</th><th class="num">Contract</th><th class="num">Paid</th><th class="num">Balance</th><th class="num">Expenses</th><th class="num">Net</th></tr></thead><tbody>
      ${bks.map((b) => { const paid = paidFor(b.id), sp = spentFor(b.id); return `<tr><td><b>${esc(b.ref)}</b><small>${esc(b.title)}</small></td><td>${fmtDate(b.date)}</td><td class="num">${peso(b.estimatedBudget)}</td><td class="num">${peso(b.total)}</td><td class="num">${peso(paid)}</td>
        <td class="num">${balanceFor(b) > 0 ? `<span class="badge b-warn">${peso(balanceFor(b))}</span>` : '<span class="badge b-ok">Settled</span>'}</td><td class="num">${peso(sp)}</td><td class="num"><b style="color:${paid - sp >= 0 ? 'var(--ok)' : 'var(--bad)'}">${peso(paid - sp)}</b></td></tr>`; }).join('')}</tbody></table></div>` : empty('No bookings yet.');
  } else if (tab === 'payments') {
    const rows = DB.all('payments').sort((a, b) => b.date.localeCompare(a.date));
    body = rows.length ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Booking</th><th>Client</th><th>Method</th><th>Details</th><th>Status</th><th class="num">Amount</th><th></th></tr></thead><tbody>
      ${rows.map((p) => { const b = DB.get('bookings', p.bookingId) || {}; return `<tr><td>${fmtDate(p.date)}</td><td><b>${esc(b.ref)}</b><small>${esc(b.title)}</small></td><td>${esc(clientName(b.clientId))}</td><td>${esc(p.method)}${p.source === 'online' ? `<small>🌐 online${p.test ? ' · <b>TEST</b>' : ''}</small>` : ''}</td><td style="max-width:260px">${esc(p.note)}${p.code ? `<small>${esc(p.code)}</small>` : ''}</td><td>${p.status === 'For verification' ? '<span class="badge b-warn">For verification</span>' : p.status === 'Rejected' ? '<span class="badge b-bad">Rejected</span>' : '<span class="badge b-ok">Verified</span>'}</td><td class="num"><b>${peso(p.amount)}</b></td><td class="actions">${w && p.status === 'For verification' ? rowBtn('pay-verify', p.id, '✔', 'Verify payment') + rowBtn('pay-reject', p.id, '✖', 'Reject') : ''}${w ? rowBtn('pay-del', p.id, '🗑', 'Delete') : ''}</td></tr>`; }).join('')}</tbody></table></div>` : empty('No payments recorded.', '💳');
  } else {
    const rows = DB.all('expenses').sort((a, b) => b.date.localeCompare(a.date));
    body = rows.length ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Event</th><th class="num">Amount</th><th></th></tr></thead><tbody>
      ${rows.map((e) => { const b = DB.get('bookings', e.bookingId); return `<tr><td>${fmtDate(e.date)}</td><td><span class="badge b-muted">${esc(e.category)}</span></td><td>${esc(e.description)}</td><td>${b ? esc(b.ref) : '<small>General</small>'}</td><td class="num"><b>${peso(e.amount)}</b></td><td class="actions">${w ? rowBtn('exp-del', e.id, '🗑', 'Delete') : ''}</td></tr>`; }).join('')}</tbody></table></div>` : empty('No expenses recorded.', '🧾');
  }
  return head('Payments & Budget Monitoring', 'Client payments, remaining balances, expenses, and estimated event budgets.', actions) +
    `<div class="tabs">${tabs.map(([k, l]) => `<button data-action="pay-tab" data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>${body}`;
};
function paymentModal() {
  const bks = DB.all('bookings').filter((b) => b.status !== 'Cancelled' && b.total > 0);
  if (!bks.length) { toast('No bookings with a contract amount yet.', 'warn'); return; }
  openModal({
    title: 'Record client payment', submitText: 'Save payment',
    body: `<div class="form-grid">
      ${field('bookingId', 'Booking', { options: bks.map((b) => [b.id, `${b.ref} · ${b.title} (balance ${peso(balanceFor(b))})`]), required: true, span: 2 })}
      ${field('amount', 'Amount (₱)', { type: 'number', required: true, attrs: 'min="1" step="0.01"' })}
      ${field('method', 'Method', { options: PAY_METHODS })}
      ${field('date', 'Date received', { type: 'date', value: todayStr(), required: true })}
      ${field('note', 'Note', { placeholder: 'e.g. 50% down payment' })}
    </div>`,
    onSubmit: (d) => {
      const b = DB.get('bookings', d.bookingId); const amt = +d.amount;
      if (amt > balanceFor(b) + 0.001) { toast(`Amount is more than the remaining balance (${peso(balanceFor(b))}).`, 'err'); return false; }
      DB.insert('payments', { bookingId: d.bookingId, amount: amt, method: d.method, date: d.date, note: d.note, status: 'Verified', source: 'staff' });
      if (autoConfirm(d.bookingId)) toast('Reservation fee received — booking confirmed.');
      toast('Payment recorded.'); refresh();
    }
  });
}
function expenseModal() {
  const bks = DB.all('bookings');
  openModal({
    title: 'Add expense', submitText: 'Save expense',
    body: `<div class="form-grid">
      ${field('bookingId', 'Event', { options: [['', 'General / not tied to an event']].concat(bks.map((b) => [b.id, `${b.ref} · ${b.title}`])), span: 2 })}
      ${field('category', 'Category', { options: EXP_CATS })}
      ${field('amount', 'Amount (₱)', { type: 'number', required: true, attrs: 'min="1" step="0.01"' })}
      ${field('description', 'Description', { required: true, span: 2 })}
      ${field('date', 'Date', { type: 'date', value: todayStr(), required: true })}
    </div>`,
    onSubmit: (d) => { DB.insert('expenses', { bookingId: d.bookingId, category: d.category, description: d.description, amount: +d.amount, date: d.date }); toast('Expense saved.'); refresh(); }
  });
}

/* ===== Staff ===== */
VIEWS.staff = () => {
  const w = canW('staff'); const users = DB.all('users'); const asg = DB.all('assignments');
  const events = DB.all('bookings').filter((b) => b.status !== 'Cancelled' && b.status !== 'Completed').sort((a, b) => a.date.localeCompare(b.date));
  return head('Staff Assignment & Management', 'Assign employees to specific events and monitor their responsibilities.', w ? btn('asg-new', '＋ Assign staff') : '') +
    `<div class="grid-2 wide-left">
      <section class="panel"><h3>Assignments by event</h3>${events.length ? `<div class="list">${events.map((b) => {
        const mine = asg.filter((a) => a.bookingId === b.id);
        return `<div class="list-item" style="align-items:flex-start;flex-direction:column;gap:.5rem"><div style="display:flex;width:100%;justify-content:space-between;gap:.5rem"><div class="grow"><b>${esc(b.title)}</b><small>${fmtDate(b.date)} · ${esc(b.venue)}</small></div>${badge(b.status)}</div>
          ${mine.length ? mine.map((a) => { const u = DB.get('users', a.userId) || {}; return `<div class="reminder" style="width:100%;justify-content:space-between;align-items:center"><span><b>${esc(u.name)}</b> <small>${esc(u.role)}</small><br>${esc(a.task)}</span>${w ? rowBtn('asg-del', a.id, '✕', 'Remove') : ''}</div>`; }).join('') : '<small class="hint">No staff assigned.</small>'}</div>`;
      }).join('')}</div>` : empty('No active events.')}</section>
      <section class="panel"><h3>Team directory</h3><div class="table-wrap"><table><thead><tr><th>Employee</th><th class="num">Events</th></tr></thead><tbody>
        ${users.map((u) => { const n = asg.filter((a) => a.userId === u.id && ((DB.get('bookings', a.bookingId) || {}).status || '') !== 'Completed' && ((DB.get('bookings', a.bookingId) || {}).status || '') !== 'Cancelled').length; return `<tr><td><b>${esc(u.name)}</b><small>${esc(u.role)}</small></td><td class="num">${n}</td></tr>`; }).join('')}</tbody></table></div></section></div>`;
};
function assignModal() {
  const events = DB.all('bookings').filter((b) => b.status !== 'Cancelled' && b.status !== 'Completed');
  if (!events.length) { toast('No active events to assign.', 'warn'); return; }
  openModal({
    title: 'Assign staff to event', submitText: 'Assign',
    body: `<div class="form-grid">
      ${field('bookingId', 'Event', { options: events.map((b) => [b.id, `${b.ref} · ${b.title} (${fmtDate(b.date)})`]), required: true, span: 2 })}
      ${field('userId', 'Employee', { options: DB.all('users').map((u) => [u.id, `${u.name} — ${u.role}`]), required: true, span: 2 })}
      ${field('task', 'Responsibility', { required: true, span: 2, placeholder: 'e.g. Sound and lighting, guest registration…' })}
    </div>`,
    onSubmit: (d) => {
      const b = DB.get('bookings', d.bookingId);
      const clash = DB.all('assignments').find((a) => a.userId === d.userId && a.bookingId !== d.bookingId && (DB.get('bookings', a.bookingId) || {}).date === b.date && (DB.get('bookings', a.bookingId) || {}).status !== 'Cancelled');
      if (clash) { toast('That employee is already assigned to another event on this date.', 'err'); return false; }
      if (DB.all('assignments').some((a) => a.userId === d.userId && a.bookingId === d.bookingId && a.task.toLowerCase() === d.task.trim().toLowerCase())) { toast('Already assigned.', 'warn'); return false; }
      DB.insert('assignments', { bookingId: d.bookingId, userId: d.userId, task: d.task.trim() }); toast('Staff assigned.'); refresh();
    }
  });
}

/* ===== Equipment ===== */
VIEWS.equipment = () => {
  const w = canW('equipment'); const items = DB.all('equipment'); const al = DB.all('allocations');
  const upcoming = (a) => { const b = DB.get('bookings', a.bookingId); return b && b.status !== 'Cancelled' && b.status !== 'Completed' && b.date >= todayStr(); };
  const condCls = { Excellent: 'b-ok', Good: 'b-info', 'Needs Repair': 'b-bad' };
  const actions = w ? btn('eq-new', '＋ Add item') + btn('alloc-new', 'Allocate to event', 'ghost') : '';
  const allocs = al.filter(upcoming).sort((a, b) => DB.get('bookings', a.bookingId).date.localeCompare(DB.get('bookings', b.bookingId).date));
  return head('Equipment & Inventory', 'Sound systems, microphones, projectors, decorations, and other materials.', actions) +
    `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Category</th><th class="num">Total</th><th class="num">Reserved (upcoming)</th><th>Condition</th><th></th></tr></thead><tbody>
    ${items.map((e) => { const r = al.filter((a) => a.equipmentId === e.id && upcoming(a)).reduce((s, a) => s + Number(a.qty), 0); return `<tr><td><b>${esc(e.name)}</b>${e.notes ? `<small>${esc(e.notes)}</small>` : ''}</td><td>${esc(e.category)}</td><td class="num">${esc(e.quantity)}</td><td class="num">${r}</td>
      <td><span class="badge ${condCls[e.condition] || 'b-muted'}">${esc(e.condition)}</span></td><td class="actions">${w ? rowBtn('eq-edit', e.id, '✎', 'Edit') + rowBtn('eq-del', e.id, '🗑', 'Delete') : ''}</td></tr>`; }).join('')}</tbody></table></div>
    <section class="panel"><h3>Equipment reserved for upcoming events</h3>${allocs.length ? `<div class="table-wrap"><table><thead><tr><th>Event date</th><th>Event</th><th>Item</th><th class="num">Qty</th><th></th></tr></thead><tbody>
      ${allocs.map((a) => { const b = DB.get('bookings', a.bookingId); const e = DB.get('equipment', a.equipmentId) || {}; return `<tr><td>${fmtDate(b.date)}</td><td>${esc(b.title)}<small>${esc(b.ref)}</small></td><td>${esc(e.name)}</td><td class="num">${esc(a.qty)}</td><td class="actions">${w ? rowBtn('alloc-del', a.id, '🗑', 'Remove') : ''}</td></tr>`; }).join('')}</tbody></table></div>` : empty('Nothing reserved yet.', '🎛️')}</section>`;
};
function equipmentModal(e) {
  const isNew = !e; e = e || { condition: 'Good', quantity: 1, category: 'Audio' };
  openModal({
    title: isNew ? 'Add equipment' : 'Edit equipment',
    body: `<div class="form-grid">
      ${field('name', 'Item name', { value: e.name, required: true, span: 2 })}
      ${field('category', 'Category', { options: ['Audio', 'Video', 'Lighting', 'Furniture', 'Decoration', 'Power', 'Other'], value: e.category })}
      ${field('quantity', 'Total quantity', { type: 'number', value: e.quantity, required: true, attrs: 'min="0"' })}
      ${field('condition', 'Condition', { options: ['Excellent', 'Good', 'Needs Repair'], value: e.condition, span: 2 })}
      ${field('notes', 'Notes', { value: e.notes, span: 2 })}
    </div>`,
    onSubmit: (d) => {
      const rec = { name: d.name.trim(), category: d.category, quantity: +d.quantity, condition: d.condition, notes: d.notes };
      if (isNew) DB.insert('equipment', rec); else DB.update('equipment', e.id, rec);
      toast('Saved.'); refresh();
    }
  });
}
function allocModal() {
  const events = DB.all('bookings').filter((b) => b.status !== 'Cancelled' && b.status !== 'Completed');
  if (!events.length) { toast('No active events.', 'warn'); return; }
  openModal({
    title: 'Allocate equipment to event', submitText: 'Reserve',
    body: `<div class="form-grid">
      ${field('bookingId', 'Event', { options: events.map((b) => [b.id, `${b.ref} · ${b.title} (${fmtDate(b.date)})`]), required: true, span: 2 })}
      ${field('equipmentId', 'Item', { options: DB.all('equipment').map((e) => [e.id, `${e.name} (total ${e.quantity})`]), required: true, span: 2 })}
      ${field('qty', 'Quantity', { type: 'number', value: 1, required: true, attrs: 'min="1"' })}
    </div><p class="hint" id="free-hint" style="margin-top:.8rem"></p>`,
    onOpen: (f) => {
      const upd = () => { const b = DB.get('bookings', f.elements.bookingId.value); if (!b) return; $('#free-hint').textContent = `Available on ${fmtDate(b.date)}: ${freeOn(f.elements.equipmentId.value, b.date, b.id)}`; };
      f.elements.bookingId.addEventListener('change', upd); f.elements.equipmentId.addEventListener('change', upd); upd();
    },
    onSubmit: (d) => {
      const b = DB.get('bookings', d.bookingId); const exist = DB.all('allocations').find((a) => a.bookingId === d.bookingId && a.equipmentId === d.equipmentId);
      const want = (exist ? Number(exist.qty) : 0) + +d.qty; const free = freeOn(d.equipmentId, b.date, b.id);
      if (want > free) { toast(`Only ${free} available on ${fmtDate(b.date)}.`, 'err'); return false; }
      if (exist) DB.update('allocations', exist.id, { qty: want }); else DB.insert('allocations', { bookingId: d.bookingId, equipmentId: d.equipmentId, qty: +d.qty });
      toast('Equipment reserved.'); refresh();
    }
  });
}

/* ===== Clients ===== */
LISTS.clients = () => {
  const q = (state.f.clq || '').toLowerCase(); const w = canW('clients');
  const rows = DB.all('clients').filter((c) => !q || [c.name, c.email, c.phone, c.preferences].join(' ').toLowerCase().includes(q));
  if (!rows.length) return empty('No clients found.', '📇');
  return `<div class="table-wrap"><table><thead><tr><th>Client</th><th>Contact</th><th>Event preferences</th><th class="num">Bookings</th><th></th></tr></thead><tbody>
    ${rows.map((c) => `<tr><td><b>${esc(c.name)}</b><small>${esc(c.address || '')}</small></td><td>${esc(c.phone)}<small>${esc(c.email)}</small></td><td style="max-width:280px">${esc(c.preferences || '—')}</td>
      <td class="num">${DB.all('bookings').filter((b) => b.clientId === c.id).length}</td><td class="actions">${rowBtn('cl-view', c.id, '👁', 'History')}${w ? rowBtn('cl-edit', c.id, '✎', 'Edit') + rowBtn('cl-del', c.id, '🗑', 'Delete') : ''}</td></tr>`).join('')}</tbody></table></div>`;
};
VIEWS.clients = () => {
  const inq = DB.all('inquiries').sort((a, b) => b.date.localeCompare(a.date)); const w = canW('clients');
  return head('Client Information', 'Client details, contact information, event preferences, and booking history.', w ? btn('cl-new', '＋ Add client') : '') +
    `<div class="toolbar"><input type="search" placeholder="Search clients…" data-filter="clq" value="${esc(state.f.clq || '')}"></div><div id="list">${LISTS.clients()}</div>
    <section class="panel"><h3>Website inquiries</h3>${inq.length ? `<div class="list">${inq.map((i) => `<div class="list-item" style="align-items:flex-start"><div class="grow"><b>${esc(i.subject || 'General question')}</b> ${i.status === 'New' ? '<span class="badge b-warn">New</span>' : ''}<small>${esc(i.name)} · ${esc(i.email)} · ${fmtDate(i.date)}</small><p style="margin-top:.3rem;font-size:.9rem">${esc(i.message)}</p></div>
      ${w ? `<span>${i.status === 'New' ? rowBtn('inq-read', i.id, '✔', 'Mark as answered') : ''}${rowBtn('inq-del', i.id, '🗑', 'Delete')}</span>` : ''}</div>`).join('')}</div>` : empty('No inquiries yet.', '💬')}</section>`;
};
function clientModal(c) {
  const isNew = !c; c = c || {};
  openModal({
    title: isNew ? 'Add client' : 'Edit client',
    body: `<div class="form-grid">
      ${field('name', 'Name / organization', { value: c.name, required: true, span: 2 })}
      ${field('email', 'Email', { type: 'email', value: c.email, required: true })}
      ${field('phone', 'Phone', { type: 'tel', value: c.phone, required: true })}
      ${field('address', 'Address', { value: c.address, span: 2 })}
      ${field('preferences', 'Event preferences', { type: 'textarea', value: c.preferences, span: 2 })}
    </div>`,
    onSubmit: (d) => {
      const dup = DB.all('clients').find((x) => x.id !== (c.id || '') && x.email.toLowerCase() === d.email.trim().toLowerCase());
      if (dup) { toast('A client with that email already exists.', 'err'); return false; }
      const rec = { name: d.name.trim(), email: d.email.trim(), phone: d.phone.trim(), address: d.address, preferences: d.preferences };
      if (isNew) DB.insert('clients', Object.assign(rec, { createdAt: new Date().toISOString() })); else DB.update('clients', c.id, rec);
      toast('Client saved.'); refresh();
    }
  });
}
function clientView(id) {
  const c = DB.get('clients', id); if (!c) return;
  const bks = DB.all('bookings').filter((b) => b.clientId === id).sort((a, b) => b.date.localeCompare(a.date));
  openModal({
    title: c.name, wide: true,
    body: `<div class="kv"><div><small>Email</small><b>${esc(c.email)}</b></div><div><small>Phone</small><b>${esc(c.phone)}</b></div><div><small>Address</small><b>${esc(c.address || '—')}</b></div></div>
      <div class="section-title">Event preferences</div><p>${esc(c.preferences || '—')}</p>
      <div class="section-title">Booking history</div>
      ${bks.length ? `<div class="table-wrap"><table><thead><tr><th>Ref</th><th>Event</th><th>Date</th><th>Status</th></tr></thead><tbody>${bks.map((b) => `<tr><td>${esc(b.ref)}</td><td>${esc(b.title)}</td><td>${fmtDate(b.date)}</td><td>${badge(b.status)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">No bookings yet.</p>'}`
  });
}

/* ===== Reports ===== */
VIEWS.reports = () => {
  const bks = DB.all('bookings'); const act = bks.filter((b) => b.status !== 'Cancelled');
  const bars = (pairs) => { const max = Math.max(1, ...pairs.map((p) => p[1])); return pairs.map(([l, v]) => `<div class="bar-row"><span>${esc(l)}</span><div class="bar"><i style="width:${(v / max) * 100}%"></i></div><b>${v}</b></div>`).join(''); };
  const types = {}; bks.forEach((b) => { types[b.eventType] = (types[b.eventType] || 0) + 1; });
  const up = act.filter((b) => b.date >= todayStr() && b.status !== 'Completed').sort((a, b) => a.date.localeCompare(b.date));
  let money = '';
  if (seesMoney()) {
    const months = []; const now = new Date();
    for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push({ key: iso(d).slice(0, 7), label: d.toLocaleDateString('en-US', { month: 'short' }), r: 0, e: 0 }); }
    DB.all('payments').filter(countsAsPaid).forEach((p) => { const m = months.find((x) => x.key === p.date.slice(0, 7)); if (m) m.r += Number(p.amount); });
    DB.all('expenses').forEach((p) => { const m = months.find((x) => x.key === p.date.slice(0, 7)); if (m) m.e += Number(p.amount); });
    const max = Math.max(1, ...months.map((m) => Math.max(m.r, m.e)));
    const rev = DB.all('payments').filter(countsAsPaid).reduce((s, p) => s + Number(p.amount), 0); const exp = DB.all('expenses').reduce((s, e) => s + Number(e.amount), 0);
    const due = act.filter((b) => balanceFor(b) > 0 && b.total > 0).sort((a, b) => a.date.localeCompare(b.date));
    money = `<div class="stats"><div class="stat"><div class="ico">💰</div><div><b>${peso(rev)}</b><small>Total payments</small></div></div><div class="stat"><div class="ico">📉</div><div><b>${peso(exp)}</b><small>Total expenses</small></div></div><div class="stat"><div class="ico">📈</div><div><b>${peso(rev - exp)}</b><small>Net income</small></div></div></div>
      <section class="panel"><h3>Payments vs. expenses (last 6 months)</h3><div class="key"><span class="r">Payments</span><span class="e">Expenses</span></div>
      <div class="month-chart">${months.map((m) => `<div class="mcol"><div class="mbars"><i class="r" style="height:${(m.r / max) * 100}%" title="${peso(m.r)}"></i><i class="e" style="height:${(m.e / max) * 100}%" title="${peso(m.e)}"></i></div>${m.label}</div>`).join('')}</div></section>
      <section class="panel"><h3>Pending transactions (unpaid balances)</h3>${due.length ? `<div class="table-wrap"><table><thead><tr><th>Booking</th><th>Client</th><th>Event date</th><th class="num">Contract</th><th class="num">Paid</th><th class="num">Balance</th></tr></thead><tbody>${due.map((b) => `<tr><td><b>${esc(b.ref)}</b><small>${esc(b.title)}</small></td><td>${esc(clientName(b.clientId))}</td><td>${fmtDate(b.date)}</td><td class="num">${peso(b.total)}</td><td class="num">${peso(paidFor(b.id))}</td><td class="num"><b>${peso(balanceFor(b))}</b></td></tr>`).join('')}</tbody></table></div>` : empty('All balances are settled.', '✅')}</section>`;
  }
  return head('Reports', `Generated ${new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}.`, `${btn('rep-csv', '⬇ Export CSV', 'ghost')}${btn('rep-print', '🖨 Print / PDF')}`) +
    `<div class="grid-2"><section class="panel"><h3>Bookings by status</h3>${bars(STATUSES.map((s) => [s, bks.filter((b) => b.status === s).length]))}</section>
     <section class="panel"><h3>Bookings by event type</h3>${bars(Object.entries(types))}</section></div>${money}
     <section class="panel"><h3>Upcoming events &amp; reminders</h3>${up.length ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Event</th><th>Venue</th><th class="num">Guests</th><th>Status</th><th>In</th></tr></thead><tbody>${up.map((b) => `<tr><td>${fmtDate(b.date)}</td><td>${esc(b.title)}<small>${esc(b.ref)}</small></td><td>${esc(b.venue)}</td><td class="num">${esc(b.guests)}</td><td>${badge(b.status)}</td><td>${daysUntil(b.date)} days</td></tr>`).join('')}</tbody></table></div>` : empty('No upcoming events.')}</section>`;
};

/* ===== Users & settings ===== */
VIEWS.users = () => {
  const users = DB.all('users');
  const labels = { dashboard: 'Dashboard', bookings: 'Bookings', calendar: 'Calendar', packages: 'Packages', payments: 'Payments', staff: 'Staff', equipment: 'Equipment', clients: 'Clients', reports: 'Reports', users: 'Users' };
  return head('Users & Settings', 'User roles, access levels, and data tools.', btn('user-new', '＋ Add user')) +
    `<section class="panel"><h3>User accounts</h3><div class="table-wrap"><table><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Contact</th><th></th></tr></thead><tbody>
      ${users.map((u) => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.username)}</td><td>${esc(u.role)}</td><td>${esc(u.email)}<small>${esc(u.phone)}</small></td><td class="actions">${rowBtn('user-edit', u.id, '✎', 'Edit')}${u.id !== state.user.id ? rowBtn('user-del', u.id, '🗑', 'Delete') : ''}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="panel"><h3>User roles and access levels</h3><div class="table-wrap"><table><thead><tr><th>User role</th><th>Access and responsibilities</th><th>Modules</th></tr></thead><tbody>
      ${Object.entries(ROLES).map(([n, r]) => `<tr><td><b>${esc(n)}</b></td><td>${esc(r.desc)}</td><td><div class="chips">${r.access.map((a) => `<span>${labels[a]}${r.write.includes(a) ? ' ✎' : ''}</span>`).join('')}</div></td></tr>`).join('')}</tbody></table></div><p class="hint" style="margin-top:.6rem">✎ = can add, edit, and delete in that module. Other modules are view-only.</p></section>
    <section class="panel"><h3>Data tools</h3><p class="hint" style="margin-bottom:1rem">All data is stored in this browser (localStorage). Export a backup regularly, and use it to move data to another computer.</p>
      <div class="quick">${btn('data-export', '⬇ Export backup (JSON)', 'ghost')}${btn('data-import', '⬆ Import backup', 'ghost')}${btn('data-reset', '↺ Reset to demo data', 'danger')}${btn('settings-edit', '⚙ Booking & payment settings', 'ghost')}</div></section>`;
};
function userModal(u) {
  const isNew = !u; u = u || {};
  openModal({
    title: isNew ? 'Add user' : 'Edit user',
    body: `<div class="form-grid">
      ${field('name', 'Full name', { value: u.name, required: true, span: 2 })}
      ${field('username', 'Username', { value: u.username, required: true })}
      ${field('password', isNew ? 'Password' : 'New password (blank = keep)', { type: 'password', required: isNew, attrs: 'minlength="6" autocomplete="new-password"' })}
      ${field('role', 'Role', { options: Object.keys(ROLES), value: u.role, required: true, span: 2 })}
      ${field('email', 'Email', { type: 'email', value: u.email })}
      ${field('phone', 'Phone', { value: u.phone })}
    </div>`,
    onSubmit: (d) => {
      if (DB.all('users').some((x) => x.id !== (u.id || '') && x.username.toLowerCase() === d.username.trim().toLowerCase())) { toast('Username already taken.', 'err'); return false; }
      const rec = { name: d.name.trim(), username: d.username.trim(), role: d.role, email: d.email, phone: d.phone };
      if (d.password) rec.password = d.password;
      if (isNew) DB.insert('users', rec); else { DB.update('users', u.id, rec); if (u.id === state.user.id) state.user = DB.get('users', u.id); }
      toast('User saved.'); if (isNew) refresh(); else renderPortal();
    }
  });
}

/* ---------------------------- login / logout (full-page gate) ---------------------------- */
function showGate() {
  document.body.classList.remove('in-portal'); $('#portal').innerHTML = ''; $('#gate').hidden = false;
  const demos = DB.all('users');
  $('#demo-accounts').innerHTML = demos.map((u) => `<button type="button" data-user="${esc(u.username)}">${esc(u.role.split(' / ')[0])}</button>`).join('');
}
function doLogin(username, password) {
  const u = DB.all('users').find((x) => x.username.toLowerCase() === username.trim().toLowerCase() && x.password === password);
  if (!u) { toast('Incorrect username or password.', 'err'); return; }
  state.user = u; state.view = 'dashboard'; sessionStorage.setItem('elivent_session', u.id);
  $('#gate').hidden = true; showPortal(); toast(`Welcome, ${u.name.split(' ')[0]}!`);
}
function logout() {
  sessionStorage.removeItem('elivent_session'); state.user = null; showGate(); window.scrollTo(0, 0);
}
function openSettings() {
  const st = DB.settings();
  openModal({
    title: 'Booking & payment settings', submitText: 'Save',
    body: `<p class="hint" style="margin-bottom:1rem">Payment details are shown to customers; capacity and notice decide which dates they can request.</p><div class="form-grid">
      ${field('gcashName', 'GCash account name', { value: st.gcashName })}${field('gcashNumber', 'GCash number', { value: st.gcashNumber })}
      ${field('mayaName', 'Maya account name', { value: st.mayaName })}${field('mayaNumber', 'Maya number', { value: st.mayaNumber })}
      ${field('bankName', 'Bank', { value: st.bankName })}${field('bankAccountNo', 'Bank account number', { value: st.bankAccountNo })}
      ${field('bankAccountName', 'Bank account name', { value: st.bankAccountName, span: 2 })}
      ${field('holdHours', 'Hours to hold a date while the fee is unpaid', { type: 'number', value: st.holdHours, attrs: 'min="1" max="168"' })}
      ${field('depositPercent', 'Reservation fee (% of package price)', { type: 'number', value: st.depositPercent, attrs: 'min="1" max="100"' })}
      ${field('dailyCapacity', 'Events we can handle per day', { type: 'number', value: st.dailyCapacity, attrs: 'min="1" max="20"' })}
      ${field('minAdvanceDays', 'Minimum days notice for new requests', { type: 'number', value: st.minAdvanceDays, attrs: 'min="0" max="60"' })}
    </div>`,
    onSubmit: (d) => { DB.saveSettings(Object.assign({}, d, { depositPercent: +d.depositPercent || 50, holdHours: Math.max(1, +d.holdHours || 24), dailyCapacity: Math.max(1, +d.dailyCapacity || 2), minAdvanceDays: Math.max(0, +d.minAdvanceDays || 0) })); toast('Payment details saved.'); }
  });
}

/* ---------------------------- actions (click) ---------------------------- */
const confirmDel = (msg) => window.confirm(msg);
const ACTIONS = {
  logout,
  'side-toggle': () => $('#sidebar').classList.toggle('open'),
  nav: (el) => { state.view = el.dataset.view; renderPortal(); window.scrollTo(0, 0); },
  bell: () => { const r = getReminders(); openModal({ title: 'Reminders & notifications', body: r.length ? `<div class="list">${r.map((x) => `<div class="reminder ${x.level}"><span>${x.icon}</span><span>${esc(x.text)}</span></div>`).join('')}</div>` : empty('Nothing needs your attention.', '✅') }); },

  'book-new': () => canW('bookings') && bookingModal(),
  'book-edit': (el) => canW('bookings') && bookingModal(DB.get('bookings', el.dataset.id)),
  'book-view': (el) => bookingView(el.dataset.id),
  'book-del': (el) => {
    if (!canW('bookings') || !confirmDel('Delete this booking and its payments, assignments and reservations?')) return;
    const id = el.dataset.id; DB.remove('bookings', id);
    ['payments', 'expenses', 'assignments', 'allocations'].forEach((t) => DB.removeWhere(t, (r) => r.bookingId === id));
    toast('Booking deleted.'); refresh();
  },
  'cal-prev': () => { const c = state.cal; c.m--; if (c.m < 0) { c.m = 11; c.y--; } refresh(); },
  'cal-next': () => { const c = state.cal; c.m++; if (c.m > 11) { c.m = 0; c.y++; } refresh(); },
  'block-new': () => canW('bookings') && openModal({
    title: 'Block a date', submitText: 'Block date',
    body: `<p class="hint" style="margin-bottom:1rem">Customers will not be able to request a blocked date on the website.</p><div class="form-grid">
      ${field('date', 'Date', { type: 'date', required: true, attrs: `min="${todayStr()}"` })}
      ${field('reason', 'Reason (shown on the calendar)', { placeholder: 'e.g. Holiday, Fully committed, Maintenance' })}</div>`,
    onSubmit: (d) => {
      if (DB.all('blocked').some((x) => x.date === d.date)) { toast('That date is already blocked.', 'warn'); return false; }
      DB.insert('blocked', { date: d.date, reason: d.reason.trim() || 'Not available' }); toast('Date blocked.'); refresh();
    }
  }),
  'block-del': (el) => { if (canW('bookings')) { DB.remove('blocked', el.dataset.id); toast('Date is open again.'); refresh(); } },
  'cal-today': () => { state.cal = { y: new Date().getFullYear(), m: new Date().getMonth() }; refresh(); },

  'pkg-tab': (el) => { state.pkgTab = el.dataset.tab; refresh(); },
  'pkg-new': () => canW('packages') && packageModal(),
  'pkg-edit': (el) => canW('packages') && packageModal(DB.get('packages', el.dataset.id)),
  'pkg-del': (el) => { if (canW('packages') && confirmDel('Delete this item?')) { DB.remove('packages', el.dataset.id); toast('Deleted.'); refresh(); } },

  'pay-tab': (el) => { state.payTab = el.dataset.tab; refresh(); },
  'pay-new': () => canW('payments') && paymentModal(),
  'pay-verify': (el) => { if (canW('payments')) { DB.update('payments', el.dataset.id, { status: 'Verified' }); toast('Payment verified and added to the balance.'); refresh(); } },
  'pay-reject': (el) => { if (canW('payments') && confirmDel('Reject this payment? The customer will see it as not received.')) { DB.update('payments', el.dataset.id, { status: 'Rejected' }); toast('Payment rejected.', 'warn'); refresh(); } },
  'settings-edit': () => canW('users') && openSettings(),
  'pay-del': (el) => { if (canW('payments') && confirmDel('Delete this payment record?')) { DB.remove('payments', el.dataset.id); toast('Deleted.'); refresh(); } },
  'exp-new': () => canW('payments') && expenseModal(),
  'exp-del': (el) => { if (canW('payments') && confirmDel('Delete this expense?')) { DB.remove('expenses', el.dataset.id); toast('Deleted.'); refresh(); } },

  'asg-new': () => canW('staff') && assignModal(),
  'asg-del': (el) => { if (canW('staff')) { DB.remove('assignments', el.dataset.id); toast('Assignment removed.'); refresh(); } },

  'eq-new': () => canW('equipment') && equipmentModal(),
  'eq-edit': (el) => canW('equipment') && equipmentModal(DB.get('equipment', el.dataset.id)),
  'eq-del': (el) => { if (canW('equipment') && confirmDel('Delete this equipment item and its reservations?')) { DB.remove('equipment', el.dataset.id); DB.removeWhere('allocations', (a) => a.equipmentId === el.dataset.id); toast('Deleted.'); refresh(); } },
  'alloc-new': () => canW('equipment') && allocModal(),
  'alloc-del': (el) => { if (canW('equipment')) { DB.remove('allocations', el.dataset.id); toast('Reservation removed.'); refresh(); } },

  'cl-new': () => canW('clients') && clientModal(),
  'cl-edit': (el) => canW('clients') && clientModal(DB.get('clients', el.dataset.id)),
  'cl-view': (el) => clientView(el.dataset.id),
  'cl-del': (el) => {
    if (!canW('clients')) return;
    if (DB.all('bookings').some((b) => b.clientId === el.dataset.id)) { toast('This client has bookings and cannot be deleted.', 'err'); return; }
    if (confirmDel('Delete this client?')) { DB.remove('clients', el.dataset.id); toast('Deleted.'); refresh(); }
  },
  'inq-read': (el) => { DB.update('inquiries', el.dataset.id, { status: 'Answered' }); refresh(); },
  'inq-del': (el) => { DB.remove('inquiries', el.dataset.id); refresh(); },

  'rep-print': () => window.print(),
  'rep-csv': () => {
    const rows = [['Ref', 'Event', 'Type', 'Client', 'Date', 'Venue', 'Guests', 'Status']];
    if (seesMoney()) rows[0].push('Contract', 'Paid', 'Balance', 'Expenses');
    DB.all('bookings').forEach((b) => {
      const r = [b.ref, b.title, b.eventType, clientName(b.clientId), b.date, b.venue, b.guests, b.status];
      if (seesMoney()) r.push(b.total, paidFor(b.id), balanceFor(b), spentFor(b.id));
      rows.push(r);
    });
    download(`elivent-report-${todayStr()}.csv`, rows.map((r) => r.map(csvCell).join(',')).join('\n'));
  },

  'user-new': () => canW('users') && userModal(),
  'user-edit': (el) => canW('users') && userModal(DB.get('users', el.dataset.id)),
  'user-del': (el) => {
    if (!canW('users') || !confirmDel('Delete this user account?')) return;
    DB.remove('users', el.dataset.id); DB.removeWhere('assignments', (a) => a.userId === el.dataset.id); toast('User deleted.'); refresh();
  },
  'data-export': () => download(`elivent-backup-${todayStr()}.json`, DB.exportJSON(), 'application/json'),
  'data-import': () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => { try { DB.importJSON(rd.result); const u = DB.get('users', state.user.id); if (!u) { logout(); } else { state.user = u; renderPortal(); } toast('Backup imported.'); } catch (e) { toast(e.message || 'Import failed.', 'err'); } };
      rd.readAsText(f);
    };
    inp.click();
  },
  'data-reset': () => {
    if (!confirmDel('Reset ALL data back to the demo data? This cannot be undone.')) return;
    DB.reset(); ensureUsers(); const u = DB.all('users').find((x) => x.username === 'owner'); state.user = u; sessionStorage.setItem('elivent_session', u.id); renderPortal(); toast('Demo data restored.');
  }
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]'); if (!el) return;
  const fn = ACTIONS[el.dataset.action]; if (fn) { e.preventDefault(); fn(el); }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.change === 'status' && state.user && canW('bookings')) {
    const b = DB.get('bookings', el.dataset.id);
    if (el.value !== 'Cancelled') {
      const c = findConflict(b.date, b.venue, b.id);
      if (c) { toast(`Conflict with ${c.ref} at the same venue and date.`, 'err'); refreshList(); return; }
    }
    DB.update('bookings', b.id, { status: el.value }); toast(`Status set to ${el.value}.`); updateBell();
  }
});
document.addEventListener('input', (e) => {
  const k = e.target.dataset && e.target.dataset.filter; if (!k) return;
  state.f[k] = e.target.value; refreshList();
});

/* ---------------------------- start ---------------------------- */
DB.init(); ensureUsers(); expireHolds();
setInterval(() => { if (expireHolds() && state.user && $('#content')) refresh(); }, 60000);
document.addEventListener('submit', (e) => {
  if (e.target.id === 'login-form') { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries()); doLogin(d.username, d.password); }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('#demo-accounts button'); if (!b) return;
  const f = $('#login-form'); f.elements.username.value = b.dataset.user; f.elements.password.value = 'elivent123';
});
(() => {
  const id = sessionStorage.getItem('elivent_session'); const u = id && DB.get('users', id);
  if (u) { state.user = u; $('#gate').hidden = true; showPortal(); } else showGate();
})();
