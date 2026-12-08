'use strict';
/* =====================================================================
   ELIVENT — website + staff portal logic
   Uses DB (db.js) as the local database.
   ===================================================================== */

/* ---------------------------- helpers ---------------------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const peso = (n) => '₱' + (Number(n) || 0).toLocaleString('en-PH', { maximumFractionDigits: 2 });
const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
const todayStr = () => iso(new Date());
const daysUntil = (ds) => Math.round((new Date(ds + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 864e5);
const fmtTime = (t) => { if (!t) return ''; const [h, m] = t.split(':'); const hh = +h; return `${((hh + 11) % 12) + 1}:${m} ${hh >= 12 ? 'PM' : 'AM'}`; };

const EVENT_TYPES = ['Wedding', 'Birthday', 'Anniversary', 'Corporate Event', 'School Event', 'Private Party', 'Public Celebration / Festival', 'Other'];
const STATUSES = ['Awaiting payment', 'Pending', 'Confirmed', 'Completed', 'Cancelled'];
const PAY_METHODS = ['Cash', 'GCash', 'Maya', 'Bank Transfer', 'Credit / Debit Card', 'Check'];
const EXP_CATS = ['Venue', 'Catering', 'Decoration', 'Equipment', 'Transportation', 'Staff', 'Marketing', 'Others'];
const TBD = 'To be decided';

function toast(msg, kind = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind; t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2800);
  setTimeout(() => t.remove(), 3300);
}

/* form field builder */
function field(name, label, o = {}) {
  const { type = 'text', value = '', options = null, required = false, placeholder = '', span = 1, attrs = '' } = o;
  let input;
  if (options) {
    input = `<select name="${name}" ${required ? 'required' : ''} ${attrs}>` + options.map((x) => {
      const [v, l] = Array.isArray(x) ? x : [x, x];
      return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`;
    }).join('') + '</select>';
  } else if (type === 'textarea') {
    input = `<textarea name="${name}" rows="3" placeholder="${esc(placeholder)}" ${required ? 'required' : ''} ${attrs}>${esc(value)}</textarea>`;
  } else {
    input = `<input type="${type}" name="${name}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${required ? 'required' : ''} ${attrs}>`;
  }
  return `<label class="field ${span === 2 ? 'span2' : ''}"><span>${esc(label)}${required ? ' *' : ''}</span>${input}</label>`;
}

/* modal */
function closeModal() { $('#modal-root').innerHTML = ''; }
function openModal({ title, body, wide = false, submitText = 'Save', onSubmit = null, onOpen = null }) {
  const footer = onSubmit
    ? `<footer><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary" type="submit">${esc(submitText)}</button></footer>`
    : `<footer><button type="button" class="btn ghost" data-close>Close</button></footer>`;
  $('#modal-root').innerHTML = `<div class="modal-backdrop"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
    <header><h3>${esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="Close">✕</button></header>
    <form class="modal-body">${body}${footer}</form></div></div>`;
  const root = $('#modal-root'); const form = $('form', root);
  root.querySelector('.modal-backdrop').addEventListener('mousedown', (e) => { if (e.target.classList.contains('modal-backdrop')) closeModal(); });
  $$('[data-close]', root).forEach((b) => b.addEventListener('click', closeModal));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!onSubmit) return closeModal();
    const data = Object.fromEntries(new FormData(form).entries());
    if (onSubmit(data, form) !== false) closeModal();
  });
  if (onOpen) onOpen(form);
  const first = $('input:not([type=hidden]),select,textarea', form); if (first) first.focus();
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

/* ---------------------------- shared data helpers ---------------------------- */
/* a payment counts as received unless it is still waiting for staff to verify it (or was rejected) */
const countsAsPaid = (p) => !p.status || p.status === 'Verified';
const paidFor = (id) => DB.all('payments').filter((p) => p.bookingId === id && countsAsPaid(p)).reduce((s, p) => s + Number(p.amount), 0);
const pendingPayFor = (id) => DB.all('payments').filter((p) => p.bookingId === id && p.status === 'For verification').reduce((s, p) => s + Number(p.amount), 0);
const spentFor = (id) => DB.all('expenses').filter((e) => e.bookingId === id).reduce((s, e) => s + Number(e.amount), 0);
const balanceFor = (b) => Math.max(0, Number(b.total || 0) - paidFor(b.id));
const clientName = (id) => (DB.get('clients', id) || {}).name || 'Unknown client';
const stClass = (s) => 'st-' + String(s).toLowerCase().replace(/\s+/g, '-');
const badge = (s) => `<span class="badge ${stClass(s)}">${esc(s)}</span>`;

function findConflict(date, venue, ignoreId) {
  if (!venue || venue.trim().toLowerCase() === TBD.toLowerCase()) return null;
  return DB.all('bookings').find((b) => b.id !== ignoreId && b.status !== 'Cancelled' && b.date === date &&
    (b.venue || '').trim().toLowerCase() === venue.trim().toLowerCase()) || null;
}
function freeOn(equipmentId, date, ignoreBookingId) {
  const eq = DB.get('equipment', equipmentId); if (!eq) return 0;
  const used = DB.all('allocations').filter((a) => a.equipmentId === equipmentId).filter((a) => {
    const b = DB.get('bookings', a.bookingId);
    return b && b.status !== 'Cancelled' && b.date === date && b.id !== ignoreBookingId;
  }).reduce((s, a) => s + Number(a.qty), 0);
  return Number(eq.quantity) - used;
}
function download(name, text, type = 'text/csv') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
const csvCell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';


/* ---------------------------- availability ----------------------------
   A day can take up to `dailyCapacity` events. Staff can also block days (holidays, company closed…).
   Customers may only request days whose status is 'open' or 'limited'. */
function dayStatus(ds) {
  const st = DB.settings(); const cap = Math.max(1, +st.dailyCapacity || 2);
  const count = DB.all('bookings').filter((b) => b.date === ds && b.status !== 'Cancelled').length;
  const blk = DB.all('blocked').find((x) => x.date === ds);
  const lead = daysUntil(ds);
  if (lead < 0) return { s: 'past', count, label: 'Past date' };
  if (blk) return { s: 'blocked', count, label: blk.reason || 'Not available' };
  if (lead < (+st.minAdvanceDays || 0)) return { s: 'soon', count, label: `Needs ${st.minAdvanceDays}+ days notice` };
  if (count >= cap) return { s: 'full', count, label: 'Fully booked' };
  if (count > 0) return { s: 'limited', count, label: `${cap - count} slot left` };
  return { s: 'open', count, label: 'Available' };
}
const isBookable = (ds) => ['open', 'limited'].includes(dayStatus(ds).s);

/* ---------------------------- reservation fee (keeps clients committed) ----------------------------
   A website booking starts as 'Awaiting payment' and holds its date for `holdHours`.
   Paying the reservation fee (down payment) confirms it. An unpaid hold is cancelled automatically and the date opens again. */
const depositFor = (b) => Math.min(Number(b.total) || 0, Math.ceil(((Number(b.total) || 0) * (DB.settings().depositPercent || 50)) / 100));
function expireHolds() {
  const now = Date.now(); let n = 0;
  DB.all('bookings').forEach((b) => {
    if (b.status === 'Awaiting payment' && b.holdUntil && new Date(b.holdUntil).getTime() < now) {
      DB.update('bookings', b.id, { status: 'Cancelled', holdUntil: '', notes: (b.notes ? b.notes + ' | ' : '') + 'Auto-cancelled: reservation fee not paid in time.' }); n++;
    }
  });
  return n;
}
function autoConfirm(bookingId) {
  const b = DB.get('bookings', bookingId);
  if (!b || b.status !== 'Awaiting payment') return false;
  if (paidFor(bookingId) + 0.01 >= depositFor(b)) { DB.update('bookings', bookingId, { status: 'Confirmed', holdUntil: '' }); return true; }
  return false;
}
const fmtDateTime = (d) => new Date(d).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
