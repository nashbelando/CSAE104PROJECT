const grid = document.querySelector('.grid');
const form = document.querySelector('form');
const filters = document.querySelectorAll('.categories button');
let active = '';

function applyFilter() {
  grid.querySelectorAll('.notice').forEach(card => {
    card.hidden = active !== '' && card.dataset.category !== active;
  });
  filters.forEach(b => b.setAttribute('aria-pressed', b.textContent === active));
}

// Click a category to filter; click it again to show all
filters.forEach(button => button.addEventListener('click', () => {
  active = active === button.textContent ? '' : button.textContent;
  applyFilter();
}));

function element(tag, text, className = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
}

// New notices appear first and last until the page is reloaded
form.addEventListener('submit', event => {
  event.preventDefault();
  const title = form.elements.title.value.trim();
  const message = form.elements.message.value.trim();
  const status = document.querySelector('#status');
  if (!title || !message) {
    status.textContent = 'Add a title and a message.';
    return;
  }
  const category = form.elements.category.value;
  const picked = form.elements.date.value;
  const date = picked ? new Date(`${picked}T00:00`) : new Date();
  const meta = element('p', date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + ' · ', 'meta');
  meta.append(element('span', category, 'tag'));
  const card = element('article', '', 'notice');
  card.dataset.category = category;
  card.append(element('h3', title), meta, element('p', message));
  grid.prepend(card);
  form.reset();
  active = '';
  applyFilter();
  status.textContent = 'Notice posted.';
});