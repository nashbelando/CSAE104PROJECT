const $ = (id) => document.getElementById(id);
const screens = ['splash', 'board', 'register', 'login'];

const USERS_KEY = 'users';
const SESSION_KEY = 'session';
const NOTICES_KEY = 'campusNotices';

const getUsers = () => { try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; } catch { return []; } };
const saveUsers = (u) => localStorage.setItem(USERS_KEY, JSON.stringify(u));
const getSession = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; } };

/* ---------- Password hashing ----------
   Passwords are never saved as plain text: each account gets a random salt and
   the password is hashed with PBKDF2 (SHA-256) before it is stored.
   Everything lives in this browser only (localStorage) - fine for a school
   project; a real website must check accounts on a server. */
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256);
  return b64(bits);
}

/* ---------- Profile photo ---------- */
const PERSON_SVG = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
// photo -> picture; otherwise the first letter of the name; otherwise a person icon
function setAvatar(el, photo, initial) {
  el.textContent = '';
  if (photo) {
    const img = document.createElement('img');
    img.src = photo; img.alt = '';
    el.appendChild(img);
  } else if (initial) {
    el.textContent = initial.charAt(0).toUpperCase();
  } else {
    el.innerHTML = PERSON_SVG;
  }
}
// Crop to a centred square and shrink to 160x160 so it stays small in localStorage
function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = 160, side = Math.min(img.width, img.height);
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

function show(id) {
  if (id !== 'login') $('logMsg').textContent = '';
  if (id !== 'register') $('regMsg').textContent = '';
  screens.forEach((s) => $(s).classList.toggle('hidden', s !== id));
  window.scrollTo(0, 0);
}

function renderAuthBar() {
  const user = getSession();
  $('guestLinks').classList.toggle('hidden', !!user);
  $('userArea').classList.toggle('hidden', !user);
  $('welcomeText').textContent = user ? `Welcome, ${user.name}` : '';
  if (user) {
    const saved = getUsers().find((u) => u.email === user.email);
    setAvatar($('userAvatar'), saved && saved.photo, user.name);
  }
}
function startSession(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ name: user.name, email: user.email }));
  $('postMsg').textContent = '';
  renderAuthBar();
  show('board');
}

/* ---------- Splash -> Board ----------
   SPLASH_MS = how long the loading page stays (6000 = 6 seconds).
   If you change it, also change the 6s "fill" animation in style.css. */
const SPLASH_MS = 6000;
window.addEventListener('load', () => {
  setTimeout(() => {
    renderAuthBar();
    show('board');
  }, Math.max(0, SPLASH_MS - performance.now()));
});

/* ---------- Account menu ---------- */
function closeMenu() {
  $('accountMenu').classList.add('hidden');
  $('accountBtn').setAttribute('aria-expanded', 'false');
}
$('accountBtn').onclick = (e) => {
  e.stopPropagation();
  const open = $('accountMenu').classList.toggle('hidden') === false;
  $('accountBtn').setAttribute('aria-expanded', String(open));
};
document.addEventListener('click', (e) => { if (!e.target.closest('#accountMenu')) closeMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

/* ---------- Header links: show one part of the board at a time ----------
   Home = the welcome banner. Notices / Deadlines / Post a notice / Contact =
   only that part. setView() below hides the other parts. */
const navLinks = document.querySelectorAll('.board-header nav a[data-view]');
// the box on the page that holds each view
const boxOf = (id) => $(id)?.closest('.part, section:not(#board)');
const viewParts = {
  notices: boxOf('noticeGrid'),
  post: boxOf('noticeForm'),
  deadlines: document.querySelector('#board aside'),
  contact: document.querySelector('#board footer')
};
function setView(view) {
  $('board').dataset.view = view;
  // each link shows only its own part; Home is the welcome banner
  Object.entries(viewParts).forEach(([name, el]) =>
    el?.classList.toggle('hidden', view !== name));
  document.querySelector('#board main').classList.toggle('hidden', view !== 'notices' && view !== 'post');
  document.querySelector('#board .hero')?.classList.toggle('hidden', view !== 'home');
  navLinks.forEach((a) => {
    if (a.dataset.view === view) {
      a.setAttribute('aria-current', 'page');
      a.scrollIntoView({ inline: 'center', block: 'nearest' });   // keeps it visible in the phone nav
    } else {
      a.removeAttribute('aria-current');
    }
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
navLinks.forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); setView(a.dataset.view); }));
setView('home');                      // start on Home

/* ---------- Navigation between screens ---------- */
$('openLogin').onclick    = () => { closeMenu(); show('login'); };
$('openRegister').onclick = () => { closeMenu(); show('register'); };
$('toLogin').onclick      = () => show('login');
$('toRegister').onclick   = () => show('register');
document.querySelectorAll('.toBoard').forEach((a) => { a.onclick = () => show('board'); });
document.addEventListener('click', (e) => {
  if (e.target.closest('a[href="#"]')) e.preventDefault();
});

/* ---------- Register: photo picker ---------- */
let pendingPhoto = '';
function resetPhoto() {
  pendingPhoto = '';
  $('photo').value = '';
  setAvatar($('photoPreview'), '', '');
  $('photoLabel').textContent = 'Add photo (optional)';
  $('photoRemove').classList.add('hidden');
}
$('photo').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const msg = $('regMsg');
  if (!file.type.startsWith('image/')) { msg.textContent = 'Please choose an image file.'; resetPhoto(); return; }
  try {
    pendingPhoto = await readPhoto(file);
    setAvatar($('photoPreview'), pendingPhoto, '');
    $('photoLabel').textContent = 'Change photo';
    $('photoRemove').classList.remove('hidden');
    msg.textContent = '';
  } catch {
    msg.textContent = 'That image could not be read. Try another one.';
    resetPhoto();
  }
});
$('photoRemove').onclick = resetPhoto;
resetPhoto();

/* ---------- Register (saves the account, then logs the user in) ---------- */
$('regForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const f = new FormData(form);
  const name = (f.get('name') || '').trim();
  const email = (f.get('email') || '').trim().toLowerCase();
  const password = f.get('password');
  const msg = $('regMsg');

  if (!name) { msg.textContent = 'Please enter your name.'; return; }
  if (password.length < 8) { msg.textContent = 'Password too short (8+ characters).'; return; }
  if (password !== f.get('confirm')) { msg.textContent = 'Passwords do not match.'; return; }
  const users = getUsers();
  if (users.some((u) => u.email === email)) { msg.textContent = 'That email is already registered. Try logging in.'; return; }

  try {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const user = { name, email, salt: b64(salt), hash: await hashPassword(password, salt), photo: pendingPhoto };
    users.push(user);
    saveUsers(users);
    form.reset();
    resetPhoto();
    msg.textContent = '';
    startSession(user);
  } catch {
    msg.textContent = 'Could not save the account in this browser.';
  }
});

/* ---------- Login (checks the saved accounts) ---------- */
$('logForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const f = new FormData(form);
  const email = f.get('email').trim().toLowerCase();
  const password = f.get('password');
  const users = getUsers();
  const user = users.find((u) => u.email === email);
  let ok = false;

  try {
    if (user && user.hash) {
      ok = (await hashPassword(password, unb64(user.salt))) === user.hash;
    } else if (user && user.password === password) {
      // account from the older version (plain text): upgrade it to a hash now
      const salt = crypto.getRandomValues(new Uint8Array(16));
      user.salt = b64(salt);
      user.hash = await hashPassword(password, salt);
      delete user.password;
      saveUsers(users);
      ok = true;
    }
  } catch {
    $('logMsg').textContent = 'Could not check the account in this browser.';
    return;
  }

  if (!ok) { $('logMsg').textContent = 'Wrong email or password.'; return; }
  form.reset();
  $('logMsg').textContent = '';
  startSession(user);
});

/* ---------- Logout ---------- */
$('logout').onclick = () => {
  localStorage.removeItem(SESSION_KEY);
  renderAuthBar();
  show('board');
};

/* ---------- Theme toggle ---------- */
const root = document.documentElement;
const toggle = $('themeToggle');
function setTheme(t) {
  root.setAttribute('data-theme', t);
  toggle.textContent = t === 'dark' ? 'Light' : 'Dark';
  localStorage.setItem('theme', t);
}
const systemDark = matchMedia('(prefers-color-scheme: dark)').matches;
setTheme(localStorage.getItem('theme') || (systemDark ? 'dark' : 'light'));
toggle.onclick = () => setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');

/* ---------- Notices: load, save, render ---------- */
const defaultNotices = [
  { title: 'Library hours extended', date: '2026-10-12', category: 'Academic',
    message: 'The library stays open until 5 PM during the periodical test week.' },
  { title: 'Foundation Day program', date: '2026-10-15', category: 'Event',
    message: 'The program starts at 8 AM at the school grounds. Wear your school uniform.' },
  { title: 'Enrollment reminder', date: '2026-10-18', category: 'General',
    message: 'The last day to submit enrollment forms is Friday. Submit them to your class adviser.' },
  { title: 'Reading contest', date: '2026-10-20', category: 'Event',
    message: 'Sign up with your class adviser by Monday. Teams of three are allowed.' },
  { title: 'Wi-Fi maintenance', date: '2026-10-24', category: 'General',
    message: 'The school network will be down on Sunday morning for maintenance.' },
  { title: 'Honor roll recognition', date: '2026-10-27', category: 'Academic',
    message: 'Learners with an average of 90 or higher will be recognized at the flag ceremony.' }
];

const ICONS = {
  Academic: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
  Event: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
  General: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>'
};

function loadNotices() {
  try {
    const saved = JSON.parse(localStorage.getItem(NOTICES_KEY));
    if (Array.isArray(saved)) return saved;
  } catch { /* use defaults */ }
  return [...defaultNotices];
}
const saveNotices = () => localStorage.setItem(NOTICES_KEY, JSON.stringify(notices));
let notices = loadNotices();

function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

const grid = $('noticeGrid');
const searchInput = $('searchInput');
const categorySelect = $('filterCategory');

function renderNotices() {
  const q = searchInput.value.trim().toLowerCase();
  const cat = categorySelect.value;
  const visible = notices.filter((n) =>
    n.title.toLowerCase().includes(q) && (cat === 'all' || n.category === cat));

  grid.innerHTML = '';
  visible.forEach((n) => {
    const card = document.createElement('article');
    card.className = 'notice';

    const icon = document.createElement('span');
    icon.className = 'icon';
    icon.innerHTML = ICONS[n.category] || ICONS.General;

    const h3 = document.createElement('h3');
    h3.textContent = n.title;

    const meta = document.createElement('div');
    meta.className = 'meta';
    const date = document.createElement('span');
    date.textContent = formatDate(n.date);
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = n.category;
    meta.append(date, tag);
    if (n.auto) {
      const r = document.createElement('span');
      r.className = 'tag reminder';
      r.textContent = 'Reminder';
      meta.append(r);
    }

    const p = document.createElement('p');
    p.textContent = n.message;

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:.5rem;margin-top:.75rem';
    [['Edit', editNotice], ['Delete', deleteNotice]].forEach(([label, action]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-ghost';
      button.textContent = label;
      button.setAttribute('aria-label', `${label} notice: ${n.title}`);
      button.onclick = () => action(n);
      actions.append(button);
    });

    card.append(icon, h3, meta, p, actions);
    grid.appendChild(card);
  });

  $('noResults').classList.toggle('hidden', visible.length > 0);
  $('searchCount').textContent = (q || cat !== 'all') ? `${visible.length} of ${notices.length}` : '';
}

searchInput.addEventListener('input', renderNotices);
categorySelect.addEventListener('change', renderNotices);

/* ---------- Post, edit and delete notices (no login needed) ---------- */
let editing = null;                   // the notice being edited, or null for a new one
const noticeForm = $('noticeForm');
const submitButton = noticeForm.querySelector('button:not([type="button"])');
const formHeading = noticeForm.closest('section')?.querySelector('h2');
const cancelButton = document.createElement('button');
cancelButton.type = 'button';
cancelButton.className = 'btn-ghost hidden';
cancelButton.textContent = 'Cancel editing';
submitButton.after(cancelButton);

function stopEditing() {
  editing = null;
  noticeForm.reset();
  $('postMsg').textContent = '';
  submitButton.textContent = 'Publish notice';
  cancelButton.classList.add('hidden');
  if (formHeading) formHeading.textContent = 'Post a notice';
}
cancelButton.onclick = () => { stopEditing(); setView('notices'); };

function editNotice(notice) {
  stopEditing();
  editing = notice;
  $('title').value = notice.title;
  $('category').value = notice.category;
  $('date').value = notice.date;
  $('message').value = notice.message;
  submitButton.textContent = 'Save changes';
  cancelButton.classList.remove('hidden');
  if (formHeading) formHeading.textContent = 'Edit notice';
  setView('post');
  $('title').focus();
}

function deleteNotice(notice) {
  if (!confirm(`Delete "${notice.title}"?`)) return;
  if (editing === notice) stopEditing();
  notices.splice(notices.indexOf(notice), 1);
  saveNotices();
  renderNotices();
}

noticeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('title').value.trim();
  const message = $('message').value.trim();
  if (!title || !message) return;
  const values = { title, category: $('category').value, date: $('date').value, message };
  const wasEditing = editing !== null;

  if (wasEditing) Object.assign(editing, values);
  else notices.unshift(values);       // newest notice goes to the top
  saveNotices();

  stopEditing();
  searchInput.value = '';
  categorySelect.value = 'all';
  renderNotices();
  if (wasEditing) setView('notices'); // go back to the list you were editing from
  else $('postMsg').textContent = 'Notice posted. It is now in Latest notices.';
});

/* ---------- School events + reminders ----------
   Each event in defaultEvents() can have a date. When the day gets close, the page
     1) posts a "Reminder" notice to Latest notices (once), and
     2) shows a pop-up in the bottom-left corner.
   REMIND_DAYS_BEFORE = how many days ahead the first reminder appears.
   Reminders are created when the page is open (it checks every minute). A web page
   cannot send alerts while it is closed - for that you need a server. */
const EVENTS_KEY = 'campusEvents';
const REMINDED_KEY = 'campusReminded';
const TOAST_KEY = 'campusToastsClosed';
const REMIND_DAYS_BEFORE = 3;

const pad = (n) => String(n).padStart(2, '0');
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const startOfToday = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
const daysBetween = (a, b) => Math.round((b - a) / 86400000);
const readList = (key) => { try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : null; } catch { return null; } };

// first day of a month, this year or next (whichever is still ahead)
function nextFirstOf(month, today) {
  let d = new Date(today.getFullYear(), month - 1, 1);
  if (d < today) d = new Date(today.getFullYear() + 1, month - 1, 1);
  return toISO(d);
}
function nextDayOf(month, day, today) {
  let d = new Date(today.getFullYear(), month - 1, day);
  if (d < today) d = new Date(today.getFullYear() + 1, month - 1, day);
  return toISO(d);
}
// Starting list. Events with only a month are "monthOnly" (reminder on the 1st).
// Events with date '' show "Date not set" until someone edits them.
function defaultEvents() {
  const t = startOfToday();
  return [
    { id: 'e1', title: 'Enrollment', date: '', monthOnly: false, yearly: false },
    { id: 'e2', title: 'Nutrition Month', date: nextFirstOf(8, t), monthOnly: true, yearly: true },
    { id: 'e3', title: 'ScieMath Celebration', date: '', monthOnly: false, yearly: false },
    { id: 'e4', title: "National Reading and Children's Month", date: nextFirstOf(11, t), monthOnly: true, yearly: true },
    { id: 'e5', title: "Teachers' Day", date: nextDayOf(10, 5, t), monthOnly: false, yearly: true },
    { id: 'e6', title: 'Foundation Day', date: nextFirstOf(2, t), monthOnly: true, yearly: true },
    { id: 'e7', title: 'Alumni Homecoming', date: '', monthOnly: false, yearly: false },
    { id: 'e8', title: 'Math and Science Festival', date: '', monthOnly: false, yearly: false },
    { id: 'e9', title: 'Buwan ng Wika', date: nextFirstOf(8, t), monthOnly: true, yearly: true }
  ];
}
// The events come from the list above. To change a date or add an event, edit defaultEvents().
localStorage.removeItem(EVENTS_KEY);          // old saved copy from the earlier version (no longer used)
const events = defaultEvents();

// the date the event happens next (yearly events roll over to next year)
function occurrenceOf(ev, today) {
  if (!ev.date) return null;
  const base = fromISO(ev.date);
  if (!ev.yearly) return base;
  let o = new Date(today.getFullYear(), base.getMonth(), base.getDate());
  if (o < today) o = new Date(today.getFullYear() + 1, base.getMonth(), base.getDate());
  return o;
}
const monthYear = (d) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const longDate = (d) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const dayWord = (n) => (n === 1 ? '1 day' : `${n} days`);

function whenBadge(d) {
  if (d < 0) return ['Passed', 'past'];
  if (d === 0) return ['Today', 'today'];
  if (d === 1) return ['Tomorrow', ''];
  if (d <= 60) return [`In ${d} days`, ''];
  return [`In ${Math.round(d / 30)} months`, ''];
}

/* --- the list in Contact --- */
function renderEvents() {
  const today = startOfToday();
  const rows = events.map((ev) => {
    const occ = occurrenceOf(ev, today);
    return { ev, occ, d: occ ? daysBetween(today, occ) : null };
  });
  const rank = (r) => (r.d === null ? 1 : r.d < 0 ? 2 : 0);
  rows.sort((a, b) => rank(a) - rank(b) || (a.d ?? 0) - (b.d ?? 0));

  const list = $('eventList');
  list.innerHTML = '';
  rows.forEach(({ ev, occ, d }) => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'event-name';
    name.textContent = ev.title;

    const when = document.createElement('span');
    when.className = 'event-when' + (occ ? '' : ' unset');
    when.textContent = !occ ? 'Date not set' : ev.monthOnly ? monthYear(occ) : longDate(occ);
    li.append(name, when);

    if (occ) {
      const [text, kind] = whenBadge(d);
      const badge = document.createElement('span');
      badge.className = 'badge ' + kind;
      badge.textContent = text;
      li.appendChild(badge);
      if (kind) li.classList.add(kind);
    }

    list.appendChild(li);
  });
}

/* --- reminders: notice + pop-up --- */
function postReminderNotice(ev, occ, d) {
  const monthName = occ.toLocaleDateString('en-US', { month: 'long' });
  let title, message;
  if (d === 0) {
    title = `Today: ${ev.title}`;
    message = ev.monthOnly
      ? `${ev.title} (${monthName}) begins today.`
      : `Today is ${ev.title}. Don't forget!`;
  } else {
    title = `Coming up: ${ev.title}`;
    message = ev.monthOnly
      ? `${ev.title} (${monthName}) begins in ${dayWord(d)}, on ${longDate(occ)}.`
      : `${ev.title} is in ${dayWord(d)}, on ${longDate(occ)}.`;
  }
  notices.unshift({ title, category: 'Event', date: toISO(occ), message, auto: true });
}

function toastClosed() { return new Set(readList(TOAST_KEY) || []); }
function closeToast(el) {
  const closed = toastClosed();
  closed.add(el.dataset.key);
  localStorage.setItem(TOAST_KEY, JSON.stringify([...closed]));
  el.remove();
}
function showToast(key, kind, title, text) {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.dataset.key = key;
  el.setAttribute('role', 'status');
  const t = document.createElement('span'); t.className = 'toast-title'; t.textContent = title;
  const x = document.createElement('button'); x.type = 'button'; x.className = 'toast-close';
  x.setAttribute('aria-label', 'Dismiss reminder'); x.textContent = '\u00d7'; x.onclick = () => closeToast(el);
  const p = document.createElement('span'); p.className = 'toast-text'; p.textContent = text;
  const view = document.createElement('button'); view.type = 'button'; view.className = 'btn-ghost'; view.textContent = 'See events';
  view.onclick = () => { setView('contact'); setTimeout(() => $('events').scrollIntoView({ behavior: 'smooth' }), 60); };
  el.append(t, x, p, view);
  $('toasts').appendChild(el);
}

function checkReminders() {
  const today = startOfToday();
  const todayISO = toISO(today);
  const reminded = new Set(readList(REMINDED_KEY) || []);
  const closed = toastClosed();
  let changed = false;
  const activeKeys = new Set();

  events.forEach((ev) => {
    const occ = occurrenceOf(ev, today);
    if (!occ) return;
    const d = daysBetween(today, occ);
    if (d < 0 || d > REMIND_DAYS_BEFORE) return;
    const stage = d === 0 ? 'today' : 'soon';

    const key = `${ev.id}|${toISO(occ)}|${stage}`;
    if (!reminded.has(key)) {                    // post the notice only once
      postReminderNotice(ev, occ, d);
      reminded.add(key);
      changed = true;
    }

    const toastKey = `${key}|${todayISO}`;       // pop-up: once per day, until closed
    activeKeys.add(toastKey);
    if (!closed.has(toastKey) && !document.querySelector(`.toast[data-key="${CSS.escape(toastKey)}"]`)) {
      showToast(toastKey, stage,
        d === 0 ? `Today: ${ev.title}` : `${ev.title} is in ${dayWord(d)}`,
        d === 0 ? (ev.monthOnly ? 'This month begins today.' : "It's today. Don't forget!") : longDate(occ));
    }
  });

  document.querySelectorAll('.toast').forEach((el) => { if (!activeKeys.has(el.dataset.key)) el.remove(); });
  // forget old "closed" pop-ups from earlier days
  localStorage.setItem(TOAST_KEY, JSON.stringify([...closed].filter((k) => k.endsWith(todayISO))));
  if (changed) {
    localStorage.setItem(REMINDED_KEY, JSON.stringify([...reminded]));
    saveNotices();
    renderNotices();
  }
  renderEvents();
}

renderNotices();
checkReminders();
setInterval(checkReminders, 60000);          // also catches the date changing while the page stays open