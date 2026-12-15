// Practice accounts only: they stay in this browser.
const $ = (selector) => document.querySelector(selector);
const screens = ['#splash', '#board', '#register', '#login'];

function show(id) {
  screens.forEach((s) => $(s).classList.toggle('hidden', s !== id));
  window.scrollTo(0, 0);
}

function updateUser() {
  const name = sessionStorage.getItem('userName');
  $('#guestLinks').classList.toggle('hidden', !!name);
  $('#userArea').classList.toggle('hidden', !name);
  $('#welcomeText').textContent = name ? `Hello, ${name}` : '';
}

updateUser();
setTimeout(() => show('#board'), 1600);

function open(id) {
  return (event) => {
    event.preventDefault();
    $('#regMsg').textContent = $('#logMsg').textContent = '';
    show(id);
  };
}
$('#openLogin').addEventListener('click', open('#login'));
$('#openRegister').addEventListener('click', open('#register'));
$('#toLogin').addEventListener('click', open('#login'));
$('#toRegister').addEventListener('click', open('#register'));
document.querySelectorAll('.toBoard').forEach((a) => a.addEventListener('click', open('#board')));

async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const getUsers = () => JSON.parse(localStorage.getItem('users') || '[]');

function signIn(user, form) {
  sessionStorage.setItem('userName', user.name);
  form.reset();
  updateUser();
  show('#board');
}

$('#regForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  const email = data.email.trim().toLowerCase();
  const users = getUsers();
  let problem = '';
  if (!data.name.trim()) problem = 'Enter your name.';
  else if (data.password.length < 8) problem = 'The password needs at least 8 characters.';
  else if (data.password !== data.confirm) problem = 'The two passwords do not match.';
  else if (users.some((u) => u.email === email)) problem = 'That email is already registered.';
  $('#regMsg').textContent = problem;
  if (problem) return;
  const user = { name: data.name.trim(), email, hash: await hash(data.password) };
  localStorage.setItem('users', JSON.stringify([...users, user]));
  signIn(user, form);
});

$('#logForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const email = form.elements.email.value.trim().toLowerCase();
  const passwordHash = await hash(form.elements.password.value);
  const user = getUsers().find((u) => u.email === email && u.hash === passwordHash);
  if (!user) {
    $('#logMsg').textContent = 'The email or password is not right.';
    return;
  }
  $('#logMsg').textContent = '';
  signIn(user, form);
});

$('#logout').addEventListener('click', () => {
  sessionStorage.removeItem('userName');
  updateUser();
});

$('#themeToggle').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('#themeToggle').textContent = dark ? 'Light' : 'Dark';
});

$('#searchInput').addEventListener('input', (event) => {
  const text = event.target.value.trim().toLowerCase();
  let count = 0;
  document.querySelectorAll('.notice').forEach((card) => {
    const match = card.textContent.toLowerCase().includes(text);
    card.classList.toggle('hidden', !match);
    if (match) count++;
  });
  $('#searchCount').textContent = text ? `${count} found` : '';
  $('#noResults').classList.toggle('hidden', count > 0);
});

// Account menu (Log in / Create account)
const accountBtn = $('#accountBtn');
if (accountBtn) {
  const setMenu = (isOpen) => {
    $('#accountMenu').classList.toggle('hidden', !isOpen);
    accountBtn.setAttribute('aria-expanded', isOpen);
  };
  accountBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    setMenu($('#accountMenu').classList.contains('hidden'));
  });
  document.addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setMenu(false); });
}