/* =====================================================================
   ELIVENT — local database (shared by the customer website and the staff page)
   NOTE: no staff accounts or passwords live in this file — see staff-seed.js
   A tiny "table" database that lives in the browser (localStorage).
   Each table is stored as a JSON array under the key  elivent_<table>.
   ===================================================================== */

const iso = (d) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

const DB = (() => {
  const PREFIX = 'elivent_';
  const VERSION = '2';
  const TABLES = ['users', 'clients', 'bookings', 'packages', 'payments', 'expenses',
                  'assignments', 'equipment', 'allocations', 'inquiries', 'blocked'];

  const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  const read = (t) => { try { return JSON.parse(localStorage.getItem(PREFIX + t)) || []; } catch (e) { return []; } };
  const write = (t, rows) => localStorage.setItem(PREFIX + t, JSON.stringify(rows));

  function seed() {
    const now = new Date();
    const d = (n) => iso(addDays(now, n));
    const stamp = now.toISOString();

    write('clients', [
      { id: 'c1', name: 'Andrea & Marco Villanueva', email: 'andrea.v@example.com', phone: '0918 222 3344', address: 'Quezon City', preferences: 'Garden-romantic theme, blush and gold, live acoustic band', createdAt: stamp },
      { id: 'c2', name: 'Rosario Garcia', email: 'rosario.g@example.com', phone: '0917 888 1200', address: 'Caloocan City', preferences: 'Family celebrations, buffet catering, balloon backdrops', createdAt: stamp },
      { id: 'c3', name: 'Pinnacle Tech Solutions', email: 'events@pinnacletech.example', phone: '02 8555 0199', address: 'Makati City', preferences: 'Corporate branding, projector and LED wall, coffee break service', createdAt: stamp },
      { id: 'c4', name: 'Westbridge University - Student Affairs', email: 'studentaffairs@westbridge.example', phone: '02 8777 4021', address: 'Manila', preferences: 'Formal stage setup, large seating capacity, program flow rehearsal', createdAt: stamp }
    ]);

    write('packages', [
      { id: 'p1', type: 'package', name: 'Dream Wedding Package', category: 'Wedding', price: 185000, active: 'Yes', description: 'Full-service wedding planning from first meeting to the last dance.', inclusions: 'Venue styling and floral design\nCatering coordination (up to 150 guests)\nProgram flow and on-the-day coordinator\nLights and sound system\nBridal car and suppliers coordination' },
      { id: 'p2', type: 'package', name: 'Intimate Wedding Package', category: 'Wedding', price: 95000, active: 'Yes', description: 'A warm, elegant celebration for smaller guest lists.', inclusions: 'Venue styling\nCatering coordination (up to 60 guests)\nCoordinator for the day\nBasic sound system' },
      { id: 'p3', type: 'package', name: 'Birthday Celebration', category: 'Birthday', price: 25000, active: 'Yes', description: 'Fun, themed birthday parties for every age.', inclusions: 'Themed decoration and balloon backdrop\nHost / emcee and games\nCake and food coordination\nBasic sound system' },
      { id: 'p4', type: 'package', name: 'Kiddie Party Deluxe', category: 'Birthday', price: 38000, active: 'Yes', description: 'A magical party with entertainers and activities for kids.', inclusions: 'Full theme styling\nMascot or entertainer\nPhoto booth\nParty favors and loot bags' },
      { id: 'p5', type: 'package', name: 'Corporate Conference', category: 'Corporate Event', price: 120000, active: 'Yes', description: 'Seamless meetings, seminars, and company gatherings.', inclusions: 'Stage and registration setup\nProjector, screen, and microphones\nCoffee break and lunch coordination\nEvent staff and ushers' },
      { id: 'p6', type: 'package', name: 'School Graduation Package', category: 'School Event', price: 75000, active: 'Yes', description: 'Stage-ready ceremonies, recognition days, and school programs.', inclusions: 'Stage design and backdrop\nSound system and wireless microphones\nProgram rehearsal and coordination\nSeating layout for guests' },
      { id: 'p7', type: 'package', name: 'Anniversary Dinner', category: 'Anniversary', price: 45000, active: 'Yes', description: 'An intimate, beautifully styled dinner to celebrate milestones.', inclusions: 'Table styling and candle lighting\nPlated dinner coordination\nLive music coordination\nPhoto and video coordination' },
      { id: 's1', type: 'service', name: 'Venue Styling and Decoration', category: 'All events', price: 30000, active: 'Yes', description: 'Design and decorate the venue based on your preferred theme.', inclusions: '' },
      { id: 's2', type: 'service', name: 'Catering Coordination', category: 'All events', price: 15000, active: 'Yes', description: 'Food and beverage arrangements with trusted caterers.', inclusions: '' },
      { id: 's3', type: 'service', name: 'Photo Booth', category: 'All events', price: 12000, active: 'Yes', description: '3-hour photo booth with props and instant prints.', inclusions: '' },
      { id: 's4', type: 'service', name: 'Event Host / Emcee', category: 'All events', price: 10000, active: 'Yes', description: 'Professional host to run your program smoothly.', inclusions: '' },
      { id: 'd1', type: 'decoration', name: 'Balloon Arch and Backdrop', category: 'All events', price: 8500, active: 'Yes', description: 'Custom colors and theme.', inclusions: '' },
      { id: 'd2', type: 'decoration', name: 'Floral Centerpieces (set of 10)', category: 'Wedding', price: 14000, active: 'Yes', description: 'Fresh and premium artificial blooms.', inclusions: '' }
    ]);

    write('bookings', [
      { id: 'b1', ref: 'ELV-1001', clientId: 'c1', eventType: 'Wedding', title: 'Villanueva Wedding', date: d(21), time: '15:00', venue: 'Grand Palm Ballroom', guests: 150, packageId: 'p1', theme: 'Garden-romantic, blush and gold', estimatedBudget: 200000, total: 185000, status: 'Confirmed', notes: 'Ceremony and reception in the same venue.', source: 'website', createdAt: stamp },
      { id: 'b2', ref: 'ELV-1002', clientId: 'c2', eventType: 'Birthday', title: "Rosario's 60th Birthday", date: d(5), time: '18:00', venue: 'Sunrise Garden Pavilion', guests: 60, packageId: 'p3', theme: 'Gold and white', estimatedBudget: 30000, total: 25000, status: 'Confirmed', notes: 'Karaoke and buffet dinner.', source: 'staff', createdAt: stamp },
      { id: 'b3', ref: 'ELV-1003', clientId: 'c3', eventType: 'Corporate Event', title: 'Pinnacle Annual Conference', date: d(12), time: '08:30', venue: 'Metro Convention Hall', guests: 200, packageId: 'p5', theme: 'Corporate blue', estimatedBudget: 150000, total: 120000, status: 'Pending', notes: 'Needs LED wall and two breakout rooms.', source: 'website', createdAt: stamp },
      { id: 'b4', ref: 'ELV-1004', clientId: 'c4', eventType: 'School Event', title: 'Westbridge Graduation Rites', date: d(40), time: '09:00', venue: 'Westbridge University Gym', guests: 400, packageId: 'p6', theme: 'Navy and gold', estimatedBudget: 90000, total: 75000, status: 'Confirmed', notes: 'Rehearsal one week before.', source: 'staff', createdAt: stamp },
      { id: 'b5', ref: 'ELV-1005', clientId: 'c2', eventType: 'Anniversary', title: 'Garcia 35th Anniversary Dinner', date: d(-20), time: '19:00', venue: 'Lakeside Terrace', guests: 40, packageId: 'p7', theme: 'Candlelit', estimatedBudget: 50000, total: 45000, status: 'Completed', notes: '', source: 'website', createdAt: stamp }
    ]);

    write('payments', [
      { id: 'pay1', status: 'Verified', bookingId: 'b1', amount: 90000, method: 'Bank Transfer', date: d(-30), note: '50% down payment' },
      { id: 'pay2', status: 'Verified', bookingId: 'b2', amount: 12500, method: 'GCash', date: d(-10), note: 'Reservation fee' },
      { id: 'pay3', status: 'Verified', bookingId: 'b4', amount: 30000, method: 'Check', date: d(-14), note: 'Initial deposit' },
      { id: 'pay4', status: 'Verified', bookingId: 'b5', amount: 45000, method: 'Cash', date: d(-25), note: 'Full payment' }
    ]);
    write('expenses', [
      { id: 'ex1', bookingId: 'b1', category: 'Venue', description: 'Venue reservation deposit', amount: 25000, date: d(-28) },
      { id: 'ex2', bookingId: 'b2', category: 'Decoration', description: 'Balloons and backdrop materials', amount: 4000, date: d(-6) },
      { id: 'ex3', bookingId: 'b5', category: 'Catering', description: 'Plated dinner for 40', amount: 18000, date: d(-21) },
      { id: 'ex4', bookingId: 'b5', category: 'Decoration', description: 'Candles and table styling', amount: 9000, date: d(-22) }
    ]);

    write('assignments', [
      { id: 'a1', bookingId: 'b1', userId: 'u_ops', task: 'Overall supervision' },
      { id: 'a2', bookingId: 'b1', userId: 'u_coord', task: 'Client coordination and program flow' },
      { id: 'a3', bookingId: 'b1', userId: 'u_tech', task: 'Sound and lighting' },
      { id: 'a4', bookingId: 'b2', userId: 'u_coord', task: 'On-site coordinator' },
      { id: 'a5', bookingId: 'b2', userId: 'u_logi', task: 'Deliver and set up equipment' }
    ]);

    write('equipment', [
      { id: 'e1', name: 'Sound System (full set)', category: 'Audio', quantity: 6, condition: 'Excellent', notes: 'Includes mixer and 2 speakers' },
      { id: 'e2', name: 'Wireless Microphone', category: 'Audio', quantity: 12, condition: 'Good', notes: '' },
      { id: 'e3', name: 'Projector', category: 'Video', quantity: 4, condition: 'Excellent', notes: '' },
      { id: 'e4', name: 'Projection Screen', category: 'Video', quantity: 4, condition: 'Good', notes: '' },
      { id: 'e5', name: 'LED Par Light', category: 'Lighting', quantity: 24, condition: 'Good', notes: '' },
      { id: 'e6', name: 'Round Table (10-seater)', category: 'Furniture', quantity: 40, condition: 'Good', notes: '' },
      { id: 'e7', name: 'Tiffany Chair', category: 'Furniture', quantity: 300, condition: 'Good', notes: '' },
      { id: 'e8', name: 'Floral Centerpiece', category: 'Decoration', quantity: 30, condition: 'Excellent', notes: '' },
      { id: 'e9', name: 'Backdrop Stand', category: 'Decoration', quantity: 8, condition: 'Needs Repair', notes: '2 units have loose joints' },
      { id: 'e10', name: 'Portable Generator', category: 'Power', quantity: 2, condition: 'Good', notes: '' }
    ]);
    write('allocations', [
      { id: 'al1', bookingId: 'b1', equipmentId: 'e1', qty: 1 },
      { id: 'al2', bookingId: 'b1', equipmentId: 'e2', qty: 4 },
      { id: 'al3', bookingId: 'b1', equipmentId: 'e7', qty: 150 },
      { id: 'al4', bookingId: 'b1', equipmentId: 'e6', qty: 15 },
      { id: 'al5', bookingId: 'b2', equipmentId: 'e2', qty: 2 },
      { id: 'al6', bookingId: 'b2', equipmentId: 'e9', qty: 2 },
      { id: 'al7', bookingId: 'b3', equipmentId: 'e3', qty: 3 },
      { id: 'al8', bookingId: 'b3', equipmentId: 'e4', qty: 3 },
      { id: 'al9', bookingId: 'b3', equipmentId: 'e2', qty: 6 }
    ]);
    write('inquiries', [
      { id: 'q1', name: 'Jenny Aquino', email: 'jenny.a@example.com', subject: 'Debut planning', message: 'Hi! Do you handle 18th birthday (debut) events with cotillion rehearsals?', date: d(-1), status: 'New' }
    ]);

    localStorage.setItem(PREFIX + 'version', VERSION);
  }

  return {
    all: (t) => read(t),
    get: (t, id) => read(t).find((r) => r.id === id) || null,
    insert(t, row) {
      const rows = read(t);
      const rec = Object.assign({ id: uid(t.slice(0, 2)) }, row);
      rows.push(rec); write(t, rows); return rec;
    },
    update(t, id, patch) {
      const rows = read(t); const i = rows.findIndex((r) => r.id === id);
      if (i < 0) return null;
      rows[i] = Object.assign({}, rows[i], patch); write(t, rows); return rows[i];
    },
    remove(t, id) { write(t, read(t).filter((r) => r.id !== id)); },
    removeWhere(t, fn) { write(t, read(t).filter((r) => !fn(r))); },
    nextRef() {
      const n = read('bookings').map((b) => parseInt(String(b.ref).replace(/\D/g, ''), 10) || 0)
        .reduce((a, b) => Math.max(a, b), 1000) + 1;
      return 'ELV-' + n;
    },
    init() {
      if (localStorage.getItem(PREFIX + 'version') !== VERSION) { TABLES.forEach((t) => localStorage.removeItem(PREFIX + t)); seed(); }
    },
    setAll: (t, rows) => write(t, rows),
    settings() {
      const def = { gcashName: 'ELIVENT Events', gcashNumber: '0917 555 0100', mayaName: 'ELIVENT Events', mayaNumber: '0918 555 0100',
        bankName: 'BDO Unibank', bankAccountName: 'ELIVENT Events and Coordination', bankAccountNo: '0012 3456 7890', depositPercent: 50, dailyCapacity: 2, minAdvanceDays: 3, holdHours: 24 };
      try { return Object.assign(def, JSON.parse(localStorage.getItem(PREFIX + 'settings')) || {}); } catch (e) { return def; }
    },
    saveSettings(o) { localStorage.setItem(PREFIX + 'settings', JSON.stringify(Object.assign(this.settings(), o))); },
    reset() { TABLES.forEach((t) => localStorage.removeItem(PREFIX + t)); localStorage.removeItem(PREFIX + 'version'); seed(); },
    exportJSON() { const o = {}; TABLES.forEach((t) => (o[t] = read(t))); return JSON.stringify(o, null, 2); },
    importJSON(text) {
      const o = JSON.parse(text);
      if (!o || !Array.isArray(o.users) || !Array.isArray(o.bookings)) throw new Error('Not an ELIVENT backup file');
      TABLES.forEach((t) => write(t, Array.isArray(o[t]) ? o[t] : []));
      localStorage.setItem(PREFIX + 'version', VERSION);
    }
  };
})();
