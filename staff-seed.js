/* =====================================================================
   ELIVENT — STAFF ONLY. Loaded by staff.html, never by the customer website.
   Holds the role/access table and the demo staff accounts.
   ===================================================================== */
/* ---------- User roles and access levels ----------
   access = modules the role can open
   write  = modules the role can add / edit / delete in
   money  = may see financial figures on dashboard and reports            */
const ROLES = {
  'Owner / General Manager': {
    desc: 'Full access to the system, company records, reports, and management settings.',
    access: ['dashboard', 'bookings', 'calendar', 'packages', 'payments', 'staff', 'equipment', 'clients', 'reports', 'users'],
    write: ['bookings', 'packages', 'payments', 'staff', 'equipment', 'clients', 'users'], money: true
  },
  'Operations Manager': {
    desc: 'Manages daily operations, staff assignments, and event schedules.',
    access: ['dashboard', 'bookings', 'calendar', 'packages', 'staff', 'equipment', 'clients', 'reports'],
    write: ['bookings', 'packages', 'staff', 'equipment', 'clients'], money: true
  },
  'Event Coordinator': {
    desc: 'Manages client bookings, event details, and event preparation.',
    access: ['dashboard', 'bookings', 'calendar', 'packages', 'clients', 'equipment'],
    write: ['bookings', 'packages', 'clients'], money: false
  },
  'Logistics Officer': {
    desc: 'Monitors equipment, supplies, transportation, and inventory.',
    access: ['dashboard', 'calendar', 'equipment'],
    write: ['equipment'], money: false
  },
  'Venue and Client Relations Officer': {
    desc: 'Manages venue information and client communication.',
    access: ['dashboard', 'bookings', 'calendar', 'clients'],
    write: ['bookings', 'clients'], money: false
  },
  'Technical and Production Officer': {
    desc: 'Monitors sound systems, lighting, microphones, and technical equipment.',
    access: ['dashboard', 'calendar', 'equipment'],
    write: ['equipment'], money: false
  },
  'Marketing Manager': {
    desc: 'Manages promotional activities and marketing information.',
    access: ['dashboard', 'packages', 'clients', 'reports'],
    write: ['packages'], money: false
  },
  'Marketing and Promotions Officer': {
    desc: 'Updates advertisements, promotions, and social media content.',
    access: ['dashboard', 'packages'],
    write: ['packages'], money: false
  },
  'Finance Manager': {
    desc: 'Monitors payments, budgets, expenses, and financial reports.',
    access: ['dashboard', 'bookings', 'payments', 'reports'],
    write: ['payments'], money: true
  },
  'Accounting and Administrative Officer': {
    desc: 'Records financial transactions and manages administrative documents.',
    access: ['dashboard', 'payments', 'reports'],
    write: ['payments'], money: true
  }
};


function ensureUsers() {
  if (DB.all('users').length) return;
  const iso0 = (n) => '0917 555 01' + String(10 + n);
    const people = [
      ['u_owner', 'Kier Trinidad', 'owner', 'Owner / General Manager'],
      ['u_ops', 'Anna Ramirez', 'ops', 'Operations Manager'],
      ['u_coord', 'Zyra Bacani', 'coordinator', 'Event Coordinator'],
      ['u_logi', 'Joshua Dela Peña', 'logistics', 'Logistics Officer'],
      ['u_venue', 'Angela Bautista', 'venue', 'Venue and Client Relations Officer'],
      ['u_tech', 'Miguel Ramos', 'technical', 'Technical and Production Officer'],
      ['u_mkt', 'Patricia Lim', 'marketing', 'Marketing Manager'],
      ['u_promo', 'Kevin Torres', 'promo', 'Marketing and Promotions Officer'],
      ['u_fin', 'Isabel Navarro', 'finance', 'Finance Manager'],
      ['u_acct', 'Carlo Mendoza', 'accounting', 'Accounting and Administrative Officer']
    ];
    DB.setAll('users', people.map(([id, name, username, role], i) => ({
      id, name, username, password: 'elivent123', role,
      email: username + '@elivent.example', phone: '0917 555 01' + String(10 + i)
    })));

}
