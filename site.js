'use strict';
/* =====================================================================
   ELIVENT — customer website logic (no staff code or accounts here)
   Uses shared helpers from common.js and the local database in db.js.
   ===================================================================== */

/* DEMO_MODE = true  → online payments are only RECORDED (nothing is charged) and staff verify them.
   Before going live, connect a real payment gateway (e.g. PayMongo, Maya Business, Xendit) for GCash / Maya / cards. */
const DEMO_MODE = true;

/* ---------------------------- meet our staff ---------------------------- */
/* photo: put the image file in images/staff/ using the file name below (square photos look best). */
const STAFF = [
  { name: 'Zyra Bacani', role: 'Event Coordinator', icon: '', photo: 'pictures/pic7.jpg', bio: 'Manages client bookings, event details, and event preparation.' },
  { name: 'Kier Simon Trinidad', role: 'Owner / General Manager', icon: '', photo: 'pictures/pic5.jpg', bio: 'Oversees the company, its records and reports, and sets the direction for every event we deliver.' },
  { name: 'Anna Mie Ramirez', role: 'Operations Manager', icon: '', photo: 'pictures/pic8.jpg', bio: 'Manages daily operations, staff assignments, and event schedules.' },
  { name: 'Charles Agapay', role: 'Logistics Officer', icon: '🚚', photo: 'pictures/pic4.jpg', bio: 'Monitors equipment, supplies, transportation, and inventory.' },
  { name: 'Rasheed Guinto', role: 'Venue and Client Relations Officer', icon: '🏛️', photo: 'pictures/pic9.jpg', bio: 'Manages venue information and client communication.' },
  { name: 'RJ Cadalin', role: 'Technical and Production Officer', icon: '🎛️', photo: 'pictures/pic4.jpg', bio: 'Monitors sound systems, lighting, microphones, and technical equipment.' },
  { name: 'San Joseph Rivera', role: 'Marketing Manager', icon: '📣', photo: 'pictures/pic7.jpg', bio: 'Manages promotional activities and marketing information.' },
  { name: 'Angelo Bonto', role: 'Marketing and Promotions Officer', icon: '📱', photo: 'pictures/pic3.jpg', bio: 'Updates advertisements, promotions, and social media content.' },
  { name: 'Gianne Rose Ong', role: 'Finance Manager', icon: '💼', photo: 'pictures/pic1.jpg', bio: 'Monitors payments, budgets, expenses, and financial reports.' },
  { name: 'Angelecaa Ibarraa', role: 'Accounting and Administrative Officer', icon: '🧾', photo: 'pictures/pic6.jpg', bio: 'Records financial transactions and manages administrative documents.' }
];

function renderStaff() {
  $('#staff-grid').innerHTML = STAFF.map((s, i) => {
    const initials = s.name ? s.name.split(' ').map((w) => w[0]).slice(0, 2).join('') : s.icon;
    const first = s.name ? s.name.split(' ')[0] : '';
    return `<article class="staff-card">
      <div class="photo"><span class="init">${esc(initials)}</span><img src="${esc(s.photo)}" alt="${esc(s.name || s.role)}" loading="lazy" onerror="this.remove()"></div>
      <div class="info">
        ${s.name ? `<h3>${esc(s.name)}</h3><span class="role">${esc(s.role)}</span>` : `<h3 style="font-size:1.25rem">${esc(s.role)}</h3>`}
        <p>${esc(s.bio)}</p>
        <button class="btn ghost sm" data-action="connect" data-i="${i}">${first ? `Connect with ${esc(first)}` : 'Connect with us'}</button>
      </div></article>`;
  }).join('');
}

/* ---------------------------- packages ---------------------------- */
function renderPublicPackages() {
  const list = DB.all('packages').filter((p) => p.active !== 'No');
  $('#public-packages').innerHTML = list.filter((p) => p.type === 'package').map((p) => `
    <article class="card pkg">
      <span class="tag">${esc(p.category)}</span>
      <h3>${esc(p.name)}</h3>
      <div class="price"><small>from</small> ${peso(p.price)}</div>
      <p class="hint">${esc(p.description)}</p>
      <ul>${String(p.inclusions || '').split('\n').filter(Boolean).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
      <button class="btn primary" data-action="choose-package" data-id="${p.id}">Choose this package</button>
    </article>`).join('') || '<p class="empty">Packages will appear here soon.</p>';
  $('#public-addons').innerHTML = list.filter((p) => p.type !== 'package')
    .map((p) => `<div class="addon" title="${esc(p.description)}">${esc(p.name)}<b>${peso(p.price)}</b></div>`).join('');
}

/* ---------------------------- availability calendar ---------------------------- */
let picked = '';
const availView = { y: new Date().getFullYear(), m: new Date().getMonth() };

function renderAvail() {
  const { y, m } = availView; const first = new Date(y, m, 1); const days = new Date(y, m + 1, 0).getDate();
  $('#avail-title').textContent = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  let h = '';
  for (let i = 0; i < first.getDay(); i++) h += '<span class="av-cell none"></span>';
  for (let d = 1; d <= days; d++) {
    const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const st = dayStatus(ds); const ok = st.s === 'open' || st.s === 'limited';
    h += `<button type="button" class="av-cell ${st.s} ${picked === ds ? 'sel' : ''}" ${ok ? `data-action="pick-day" data-date="${ds}"` : 'disabled'} title="${esc(fmtDate(ds))} — ${esc(st.label)}" aria-label="${esc(fmtDate(ds))}, ${esc(st.label)}">${d}</button>`;
  }
  $('#avail-grid').innerHTML = h;
  $('#avail-pick').innerHTML = picked ? `Selected: <b>${esc(fmtDate(picked))}</b> — now fill in your details →` : 'No date selected yet. Tap an available day.';
  const f = $('#booking-form'); if (f) { f.elements.date.value = picked; f.elements.dateLabel.value = picked ? fmtDate(picked) : ''; }
}

/* ---------------------------- booking ---------------------------- */
function renderBookingForm() {
  const pk = DB.all('packages').filter((p) => p.active !== 'No' && p.type === 'package');
  $('#booking-form').innerHTML = `
    <div class="form-grid">
      ${field('name', 'Full name', { required: true, placeholder: 'Your name or organization' })}
      ${field('email', 'Email address', { type: 'email', required: true })}
      ${field('phone', 'Mobile number', { type: 'tel', required: true })}
      ${field('eventType', 'Type of event', { options: EVENT_TYPES, required: true })}
      <label class="field"><span>Event date *</span><input name="dateLabel" id="date-label" readonly required placeholder="Pick a date on the calendar" data-action="goto-cal"></label><input type="hidden" name="date">
      ${field('time', 'Start time', { type: 'time', value: '14:00' })}
      ${field('venue', 'Venue', { placeholder: 'Leave blank if you need venue suggestions' })}
      ${field('guests', 'Number of guests', { type: 'number', required: true, attrs: 'min="1" max="5000"' })}
      ${field('packageId', 'Package', { required: true, options: [['', 'Select a package…']].concat(pk.map((p) => [p.id, `${p.name} — ${peso(p.price)}`])) })}
      ${field('budget', 'Estimated budget (₱)', { type: 'number', attrs: 'min="0" step="1000"' })}
      ${field('theme', 'Theme and event preferences', { type: 'textarea', span: 2, placeholder: 'Colors, theme, food, entertainment, special requests…' })}
    </div>
    <div class="notice" style="margin-top:1.2rem">💳 <b>Next step: pay the reservation fee</b> (${DB.settings().depositPercent}% of your package) by GCash, Maya, card or bank transfer. It locks your date and is deducted from your total. Unpaid dates are released after ${DB.settings().holdHours} hours.</div>
    <button class="btn primary lg" type="submit">Continue to payment</button>
    <p class="hint" style="margin-top:.8rem">By continuing, you agree that ELIVENT may contact you about this booking.</p>`;
}

function submitPublicBooking(d) {
  if (!d.date || !isBookable(d.date)) {
    toast('Please pick an available date from the calendar.', 'err'); $('#avail').scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
  }
  const venue = (d.venue || '').trim() || TBD;
  if (findConflict(d.date, venue)) {
    toast('That venue is already reserved on this date. Please pick another date or venue.', 'err');
    return;
  }
  let client = DB.all('clients').find((c) => c.email.toLowerCase() === d.email.trim().toLowerCase());
  if (!client) {
    client = DB.insert('clients', { name: d.name.trim(), email: d.email.trim(), phone: d.phone.trim(), address: '', preferences: d.theme || '', createdAt: new Date().toISOString() });
  } else {
    DB.update('clients', client.id, { phone: d.phone.trim() || client.phone, preferences: d.theme || client.preferences });
  }
  const pkg = DB.get('packages', d.packageId);
  if (!pkg) { toast('Please choose a package.', 'err'); return; }
  const hold = DB.settings().holdHours || 24;
  const b = DB.insert('bookings', {
    ref: DB.nextRef(), clientId: client.id, eventType: d.eventType,
    title: `${d.eventType} — ${d.name.trim()}`, date: d.date, time: d.time, venue,
    guests: +d.guests, packageId: d.packageId || '', theme: d.theme || '',
    estimatedBudget: +d.budget || 0, total: pkg.price, status: 'Awaiting payment', holdUntil: new Date(Date.now() + hold * 3600e3).toISOString(),
    notes: '', source: 'website', createdAt: new Date().toISOString()
  });
  $('#booking-form').reset(); picked = ''; renderAvail();
  tracked = { ref: b.ref, email: client.email };
  openCheckout(b.id);
  return;
}

/* ---------------------------- track & pay ---------------------------- */
let tracked = null;   // { ref, email } of the booking currently shown

function trackBooking(ref, email) {
  const b = DB.all('bookings').find((x) => x.ref.toLowerCase() === ref.trim().toLowerCase());
  const c = b && DB.get('clients', b.clientId);
  const out = $('#track-result');
  if (!b || !c || c.email.toLowerCase() !== email.trim().toLowerCase()) {
    tracked = null;
    out.innerHTML = '<div class="track-card"><div class="empty"><span>🔎</span>We could not find a booking with those details. Please check your reference number and email.</div></div>';
    return;
  }
  tracked = { ref: b.ref, email: c.email };
  expireHolds();
  const flow = ['Reserve date', 'Confirmed', 'Completed'];
  const cancelled = b.status === 'Cancelled';
  const idx = ['Awaiting payment', 'Pending'].includes(b.status) ? 0 : flow.indexOf(b.status);
  const awaiting = b.status === 'Awaiting payment';
  const paid = paidFor(b.id), pend = pendingPayFor(b.id);
  const pkg = DB.get('packages', b.packageId);
  const left = Math.max(0, b.total - paid);
  const pays = DB.all('payments').filter((p) => p.bookingId === b.id && p.status !== 'Rejected').sort((a, b2) => b2.date.localeCompare(a.date));
  const canPay = !cancelled && b.total > 0 && b.total - paid - pend > 0.009;
  out.innerHTML = `<div class="track-card">
    <h3>${esc(b.title)}</h3><p class="hint">Reference ${esc(b.ref)} · ${badge(b.status)}</p>
    ${awaiting && b.holdUntil ? `<div class="notice" style="margin:1rem 0 0">⏳ Pay the reservation fee of <b>${peso(Math.max(0, depositFor(b) - paid))}</b> before <b>${esc(fmtDateTime(b.holdUntil))}</b> to lock <b>${esc(fmtDate(b.date))}</b>. After that the date is released.</div>` : ''}
    <div class="progress ${cancelled ? 'cancelled' : ''}">${cancelled ? '<div class="on">Cancelled</div>' : flow.map((s, i) => `<div class="${i <= idx ? 'on' : ''}">${s}</div>`).join('')}</div>
    <div class="kv">
      <div><small>Date</small><b>${fmtDate(b.date)} ${esc(fmtTime(b.time))}</b></div>
      <div><small>Venue</small><b>${esc(b.venue)}</b></div>
      <div><small>Guests</small><b>${esc(b.guests)}</b></div>
      <div><small>Package</small><b>${esc(pkg ? pkg.name : 'To be recommended')}</b></div>
    </div>
    ${b.total ? `<div class="section-title" style="font-family:Inter;font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;color:var(--ink2);margin:1.4rem 0 .4rem;font-weight:700">Payment</div>
      <div class="bar-pay"><i style="width:${Math.min(100, (paid / b.total) * 100)}%"></i></div>
      <div class="kv" style="margin-top:.6rem"><div><small>Contract amount</small><b>${peso(b.total)}</b></div><div><small>Paid</small><b>${peso(paid)}</b></div><div><small>Remaining balance</small><b>${peso(left)}</b></div>${pend ? `<div><small>Awaiting verification</small><b>${peso(pend)}</b></div>` : ''}</div>
      ${pays.length ? `<div class="table-wrap" style="margin-top:1rem;font-family:Inter;font-size:.85rem">${pays.map((p) => `<div style="display:flex;justify-content:space-between;gap:1rem;padding:.5rem 0;border-top:1px solid var(--line)"><span>${fmtDate(p.date)} · ${esc(p.method)}${p.code ? ` <small class="hint">${esc(p.code)}</small>` : ''}</span><span><b>${peso(p.amount)}</b> ${p.status === 'For verification' ? '<span class="badge b-warn">Verifying</span>' : '<span class="badge b-ok">Received</span>'}</span></div>`).join('')}</div>` : ''}
      ${canPay ? `<button class="btn primary" data-action="pay" data-id="${b.id}">💳 ${awaiting ? 'Pay reservation fee' : 'Pay now'}</button>` : (cancelled ? '' : '<p class="hint" style="margin-top:1rem">' + (left <= 0.009 ? '✅ Your booking is fully paid. Thank you!' : 'Your payment is being verified by our team.') + '</p>')}
    ` : '<p class="hint" style="margin-top:1rem">Our team will confirm your package and amount, then you can pay here.</p>'}
  </div>`;
}

/* ----- payment helpers ----- */
const luhn = (num) => { let s = 0, alt = false; for (let i = num.length - 1; i >= 0; i--) { let n = +num[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } s += n; alt = !alt; } return s % 10 === 0; };
const cardBrand = (n) => (/^4/.test(n) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'Amex' : /^35/.test(n) ? 'JCB' : 'Card');
const BANKS = ['BDO', 'BPI', 'UnionBank', 'Metrobank', 'Landbank', 'Security Bank', 'RCBC', 'PNB'];
const rnd = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');

/* ---------------------------- TEST-MODE CHECKOUT ----------------------------
   A simulated hosted checkout (e-wallets, cards, bank virtual account). Nothing is charged:
   the outcome is decided here in the browser so you can demo and test the whole flow.
   To go live, replace `finishPayment()` with a call to your server, which creates a real invoice/charge
   with your payment provider's SECRET key and tells this page the result (never put secret keys in this file). */
function openCheckout(bookingId) {
  const b = DB.get('bookings', bookingId); if (!b) return;
  const st = DB.settings(); const paid = paidFor(b.id);
  const max = Math.max(0, Math.round((b.total - paid) * 100) / 100);
  if (max <= 0) { toast('Nothing left to pay on this booking.', 'warn'); return; }
  const depositTarget = Math.ceil((b.total * (st.depositPercent || 50)) / 100);
  const deposit = Math.min(max, Math.max(0, depositTarget - paid));
  const reserving = b.status === 'Awaiting payment';
  const hasDeposit = deposit > 0 && deposit < max;
  const S = { reserving, b, max, deposit, hasDeposit, pct: st.depositPercent || 50, preset: hasDeposit ? 'deposit' : 'full', amount: hasDeposit ? deposit : max, view: 'channels', ch: '', bank: '', va: '', invoice: 'INV-' + rnd(8), err: '', res: null };
  const root = $('#modal-root');

  const amountErr = () => (!(S.amount > 0) ? 'Enter an amount.' : S.amount > S.max + 0.001 ? `The most you can pay is ${peso(S.max)}.` : '');
  const go = (v, extra) => { Object.assign(S, { view: v, err: '' }, extra || {}); render(); };
  const processing = (fn, ms = 1300) => { go('processing'); setTimeout(fn, ms); };

  function finishPayment(ok, method, note, reason) {
    if (!ok) { S.res = { ok: false, reason }; go('result'); return; }
    const code = 'PAY-' + rnd(6);
    DB.insert('payments', { bookingId: b.id, amount: S.amount, method, date: todayStr(), note, status: 'Verified', code, source: 'online', test: true, invoice: S.invoice });
    const confirmed = autoConfirm(b.id);
    S.res = { ok: true, code, method, note, at: new Date(), confirmed }; go('result');
    if (tracked) trackBooking(tracked.ref, tracked.email);
  }

  const side = () => `<aside class="xc-side">
      <div class="xc-merchant"><span class="xc-logo">E</span><div><b>ELIVENT</b><small>Events &amp; Coordination</small></div></div>
      <small class="xc-label">Amount due</small>
      <div class="xc-amount">${peso(S.amount || 0)}</div>
      ${S.view === 'channels' ? `<label class="xc-field"><small>Pay</small><select data-x="preset">${S.hasDeposit ? `<option value="deposit" ${S.preset === 'deposit' ? 'selected' : ''}>Down payment (${S.pct}%) — ${peso(S.deposit)}</option>` : ''}<option value="full" ${S.preset === 'full' ? 'selected' : ''}>Full balance — ${peso(S.max)}</option>${S.reserving ? '' : `<option value="custom" ${S.preset === 'custom' ? 'selected' : ''}>Other amount</option>`}</select></label>
        ${S.reserving ? '' : `<label class="xc-field"><small>Amount (₱)</small><input data-x="amount" type="number" min="1" max="${S.max}" step="0.01" value="${S.amount || ''}"></label>`}` : ''}
      <dl class="xc-lines"><dt>Invoice</dt><dd>${esc(S.invoice)}</dd><dt>Booking</dt><dd>${esc(b.ref)}</dd><dt>Event</dt><dd>${esc(b.title)}</dd><dt>Contract total</dt><dd>${peso(b.total)}</dd><dt>Already paid</dt><dd>${peso(paid)}</dd><dt>Remaining</dt><dd>${peso(S.max)}</dd></dl>
      <small class="xc-secure">🔒 Test checkout · card details are never saved</small></aside>`;

  const back = (to = 'channels') => `<button type="button" class="xc-back" data-x="go:${to}">‹ Back</button>`;
  const err = () => (S.err ? `<div class="xc-err" role="alert">${esc(S.err)}</div>` : '');

  const views = {
    channels: () => `<h3>${S.reserving ? 'Pay your reservation fee' : 'Select payment method'}</h3>
      ${S.reserving ? `<div class="xc-hint" style="background:#fff7e0;border-color:#e6c870;color:#5d4500">🔒 This fee <b>locks ${esc(fmtDate(b.date))}</b> for you and is deducted from your total. Unpaid dates are released ${b.holdUntil ? 'after ' + esc(fmtDateTime(b.holdUntil)) : 'automatically'}.</div>` : ''}
      <div class="xc-group"><small>E-WALLET</small>
        <button type="button" class="xc-opt" data-x="wallet:GCash"><span class="xc-ic g">G</span><b>GCash</b><i>›</i></button>
        <button type="button" class="xc-opt" data-x="wallet:Maya"><span class="xc-ic m">M</span><b>Maya</b><i>›</i></button></div>
      <div class="xc-group"><small>CREDIT / DEBIT CARD</small>
        <button type="button" class="xc-opt" data-x="go:card"><span class="xc-ic c">💳</span><b>Visa · Mastercard · JCB</b><i>›</i></button></div>
      <div class="xc-group"><small>BANK TRANSFER (VIRTUAL ACCOUNT)</small>
        <div class="xc-banks">${BANKS.map((k) => `<button type="button" class="xc-bank" data-x="va:${esc(k)}">${esc(k)}</button>`).join('')}</div></div>
      ${err()}`,
    wallet: () => `${back()}<h3>Pay with ${esc(S.ch)}</h3>
      <p class="xc-note">Enter the mobile number registered to your ${esc(S.ch)} account. You will approve the payment in the ${esc(S.ch)} app.</p>
      <label class="xc-field"><small>${esc(S.ch)} mobile number</small><input data-x="mobile" type="tel" placeholder="09XX XXX XXXX" autocomplete="tel" value="${esc(S.mobile || '')}"></label>
      ${err()}<button type="button" class="xc-pay" data-x="wallet-pay">Pay ${peso(S.amount)}</button>`,
    auth: () => `<h3>${esc(S.ch)} <small class="xc-tag">TEST</small></h3>
      <div class="xc-phone"><div class="xc-phone-top ${S.ch === 'GCash' ? 'g' : 'm'}">${esc(S.ch)}</div>
        <p>Authorize payment to <b>ELIVENT</b></p><div class="xc-amount sm">${peso(S.amount)}</div><small>${esc(S.mobile)}</small>
        <button type="button" class="xc-pay" data-x="auth-ok">Approve payment</button>
        <button type="button" class="xc-ghost" data-x="auth-no">Decline</button></div>
      <p class="xc-note">Test mode: choose the outcome you want to simulate.</p>`,
    card: () => `${back()}<h3>Pay with card</h3>
      <div class="xc-grid">
        <label class="xc-field span"><small>Card number</small><input data-x="cnum" inputmode="numeric" autocomplete="cc-number" maxlength="23" placeholder="1234 5678 9012 3456"></label>
        <label class="xc-field"><small>Expiry (MM/YY)</small><input data-x="cexp" inputmode="numeric" autocomplete="cc-exp" maxlength="5" placeholder="MM/YY"></label>
        <label class="xc-field"><small>CVV</small><input data-x="ccvv" type="password" inputmode="numeric" autocomplete="cc-csc" maxlength="4" placeholder="•••"></label>
        <label class="xc-field span"><small>Name on card</small><input data-x="cname" autocomplete="cc-name"></label>
      </div>
      <div class="xc-hint"><b>Test cards</b><br>Success: <code>4111 1111 1111 1111</code> · Declined: <code>4000 0000 0000 0002</code><br>Any future expiry and any 3-digit CVV.</div>
      ${err()}<button type="button" class="xc-pay" data-x="card-pay">Pay ${peso(S.amount)}</button>`,
    va: () => `${back()}<h3>${esc(S.bank)} virtual account</h3>
      <p class="xc-note">Transfer the exact amount to this virtual account using online banking or an ATM.</p>
      <div class="xc-va"><small>Virtual account number</small><b>${esc(S.va.replace(/(.{4})/g, '$1 ').trim())}</b><button type="button" class="xc-copy" data-x="copy">Copy</button></div>
      <dl class="xc-lines"><dt>Account name</dt><dd>ELIVENT</dd><dt>Amount</dt><dd>${peso(S.amount)}</dd><dt>Expires</dt><dd>in 24 hours</dd></dl>
      <div class="xc-hint"><b>Test mode</b><br>No real transfer is needed. Tap the button to simulate your bank sending the money.</div>
      <button type="button" class="xc-pay" data-x="va-pay">Simulate payment</button>`,
    processing: () => `<div class="xc-center"><div class="xc-spin"></div><h3>Processing payment…</h3><p class="xc-note">Please don't close this window.</p></div>`,
    result: () => (S.res.ok
      ? `<div class="xc-center"><div class="xc-check">✓</div><h3>Payment successful</h3>
          <p class="xc-note">${S.res.confirmed ? `🎉 <b>Your date, ${esc(fmtDate(b.date))}, is reserved and your booking is Confirmed.</b> Keep your reference number <b>${esc(b.ref)}</b>.` : 'Thank you! Your payment was received.'}${DEMO_MODE ? ' (test payment)' : ''}</p>
          <dl class="xc-lines wide"><dt>Receipt no.</dt><dd>${esc(S.res.code)}</dd><dt>Invoice</dt><dd>${esc(S.invoice)}</dd><dt>Method</dt><dd>${esc(S.res.method)}</dd><dt>Amount</dt><dd>${peso(S.amount)}</dd><dt>Date</dt><dd>${S.res.at.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })}</dd></dl>
          <button type="button" class="xc-pay" data-x="done">Done</button></div>`
      : `<div class="xc-center"><div class="xc-check bad">✕</div><h3>Payment failed</h3><p class="xc-note">${esc(S.res.reason)}</p>
          <button type="button" class="xc-pay" data-x="go:channels">Try another method</button></div>`)
  };

  function render() {
    root.innerHTML = `<div class="modal-backdrop"><div class="xc" role="dialog" aria-modal="true" aria-label="Checkout">
      ${DEMO_MODE ? '<div class="xc-test"><b>TEST MODE</b> — simulated checkout. No real money is charged.</div>' : ''}
      <button type="button" class="xc-close" data-x="close" aria-label="Close">✕</button>
      <div class="xc-cols">${side()}<section class="xc-main">${views[S.view]()}</section></div></div></div>`;
    const f = $('.xc-main input'); if (f && S.view !== 'channels') f.focus({ preventScroll: true });
  }

  root.onclick = (e) => {
    if (e.target.classList.contains('modal-backdrop')) return;     // clicking outside does not close a payment
    const el = e.target.closest('[data-x]'); if (!el) return;
    const [k, v] = el.dataset.x.split(':');
    if (k === 'close') {
      if (S.view === 'processing') return; closeModal();
      const nb = DB.get('bookings', b.id);
      if (nb && nb.status === 'Awaiting payment') toast(`Your date is held until ${fmtDateTime(nb.holdUntil)}. Reference ${nb.ref} — pay under Track & pay.`, 'warn');
    }
    else if (k === 'done') closeModal();
    else if (k === 'go') { if (v === 'card') { const m = amountErr(); if (m) { S.err = m; render(); return; } } go(v); }
    else if (k === 'wallet' || k === 'va' || k === 'card') {
      const m = amountErr(); if (m) { S.err = m; render(); return; }
      if (k === 'wallet') go('wallet', { ch: v });
      else if (k === 'va') go('va', { bank: v, ch: 'Bank Transfer', va: '88' + rnd(2) + rnd(10) });
    }
    else if (k === 'wallet-pay') {
      const mob = (S.mobile || '').replace(/[\s-]/g, '');
      if (!/^(09|\+639)\d{9}$/.test(mob)) { S.err = 'Enter a valid mobile number (09XX XXX XXXX).'; render(); const i = $('[data-x=mobile]'); if (i) i.value = S.mobile || ''; return; }
      processing(() => go('auth'), 900);
    }
    else if (k === 'auth-ok') processing(() => finishPayment(true, S.ch, `${S.ch} ${S.mobile}`));
    else if (k === 'auth-no') processing(() => finishPayment(false, '', '', `The payment was declined in the ${S.ch} app.`), 700);
    else if (k === 'va-pay') processing(() => finishPayment(true, 'Bank Transfer', `${S.bank} virtual account ${S.va}`));
    else if (k === 'copy') { try { navigator.clipboard.writeText(S.va); toast('Account number copied.'); } catch (x) { toast(S.va); } }
    else if (k === 'card-pay') {
      const q = (n) => $(`[data-x=${n}]`).value;
      const num = q('cnum').replace(/\s/g, ''); const m = /^(\d{2})\/(\d{2})$/.exec(q('cexp'));
      const now = new Date(); const mm = m ? +m[1] : 0; const yy = m ? 2000 + +m[2] : 0;
      let e2 = '';
      if (num.length < 13 || !luhn(num)) e2 = 'That card number does not look valid.';
      else if (!m || mm < 1 || mm > 12 || yy < now.getFullYear() || (yy === now.getFullYear() && mm < now.getMonth() + 1)) e2 = 'Check the card expiry date.';
      else if (!/^\d{3,4}$/.test(q('ccvv'))) e2 = 'Enter the 3 or 4 digit CVV.';
      else if (!q('cname').trim()) e2 = 'Enter the name on the card.';
      if (e2) { S.err = e2; const keep = { n: q('cnum'), e: q('cexp'), v: q('ccvv'), c: q('cname') }; render(); $('[data-x=cnum]').value = keep.n; $('[data-x=cexp]').value = keep.e; $('[data-x=ccvv]').value = keep.v; $('[data-x=cname]').value = keep.c; return; }
      const note = `${cardBrand(num)} •••• ${num.slice(-4)} (${q('cname').trim()})`;     // only brand + last 4 are kept
      processing(() => finishPayment(num !== '4000000000000002', 'Credit / Debit Card', note, 'The card was declined by the issuer (test card).'), 1500);
    }
  };
  root.onchange = (e) => {
    if (e.target.dataset.x === 'preset') {
      S.preset = e.target.value; if (S.preset === 'deposit') S.amount = S.deposit; else if (S.preset === 'full') S.amount = S.max; else S.amount = 0;
      render(); if (S.preset === 'custom') $('[data-x=amount]').focus();
    }
  };
  root.oninput = (e) => {
    const x = e.target.dataset.x;
    if (x === 'amount') { S.amount = Math.round((+e.target.value || 0) * 100) / 100; S.preset = 'custom'; $('.xc-amount').textContent = peso(S.amount); $('[data-x=preset]').value = 'custom'; }
    else if (x === 'mobile') S.mobile = e.target.value;
    else if (x === 'cnum') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
    else if (x === 'cexp') { let v = e.target.value.replace(/\D/g, '').slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2); e.target.value = v; }
  };
  render();
}

/* ---------------------------- events ---------------------------- */
const ACTIONS = {
  'menu-toggle': () => $('#site-nav').classList.toggle('open'),
  'choose-package': (el) => { const s = $('#booking-form [name=packageId]'); if (s) s.value = el.dataset.id; $('#book').scrollIntoView({ behavior: 'smooth' }); },
  pay: (el) => openCheckout(el.dataset.id),
  'cal-prev': () => { availView.m--; if (availView.m < 0) { availView.m = 11; availView.y--; } renderAvail(); },
  'cal-next': () => { availView.m++; if (availView.m > 11) { availView.m = 0; availView.y++; } renderAvail(); },
  'pick-day': (el) => { picked = el.dataset.date; renderAvail(); const f = $('#booking-form'); if (window.innerWidth < 980) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'goto-cal': () => { if (!picked) $('#avail').scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  connect: (el) => {
    const s = STAFF[+el.dataset.i]; const f = $('#inquiry-form');
    f.elements.subject.value = `Message for ${s.name || 'the ' + s.role} (${s.role})`;
    $('#contact').scrollIntoView({ behavior: 'smooth' }); setTimeout(() => f.elements.name.focus({ preventScroll: true }), 600);
  }
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]'); if (!el) return;
  const fn = ACTIONS[el.dataset.action]; if (fn) { e.preventDefault(); fn(el); }
});
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.id === 'booking-form') { e.preventDefault(); submitPublicBooking(Object.fromEntries(new FormData(f).entries())); }
  else if (f.id === 'track-form') { e.preventDefault(); const d = Object.fromEntries(new FormData(f).entries()); trackBooking(d.ref, d.email); }
  else if (f.id === 'inquiry-form') {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f).entries());
    DB.insert('inquiries', { name: d.name.trim(), email: d.email.trim(), subject: d.subject, message: d.message.trim(), date: todayStr(), status: 'New' });
    f.reset(); openModal({ title: 'Message sent', body: '<div class="success-box"><div class="big">💌</div><p>Thank you! Our team will reply to your email soon.</p></div>' });
  }
});

/* ---------------------------- start ---------------------------- */
DB.init();
expireHolds(); renderPublicPackages(); renderBookingForm(); renderStaff(); renderAvail();
setInterval(() => { if (expireHolds()) renderAvail(); }, 60000);
$('#year').textContent = new Date().getFullYear();
$$('#site-nav a').forEach((a) => a.addEventListener('click', () => $('#site-nav').classList.remove('open')));
