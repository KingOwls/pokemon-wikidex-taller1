'use strict';

const PAGE_SIZE = 24;

const state = {
  items: [],
  filteredItems: [],
  loading: false,
  page: 1,
  view: localStorage.getItem('pokemon-view') || 'grid',
};

const elements = {
  search: document.querySelector('#searchInput'),
  generation: document.querySelector('#generationFilter'),
  type: document.querySelector('#typeFilter'),
  sort: document.querySelector('#sortFilter'),
  refresh: document.querySelector('#refreshButton'),
  heroRefresh: document.querySelector('#heroRefreshButton'),
  clearFilters: document.querySelector('#clearFiltersButton'),
  emptyReset: document.querySelector('#emptyResetButton'),
  status: document.querySelector('#statusText'),
  lastUpdate: document.querySelector('#lastUpdate'),
  apiStatus: document.querySelector('#apiStatus'),
  error: document.querySelector('#errorBox'),
  cards: document.querySelector('#cardsContainer'),
  loading: document.querySelector('#loadingState'),
  empty: document.querySelector('#emptyState'),
  pagination: document.querySelector('#pagination'),
  previousPage: document.querySelector('#previousPageButton'),
  nextPage: document.querySelector('#nextPageButton'),
  pageIndicator: document.querySelector('#pageIndicator'),
  totalMetric: document.querySelector('#totalMetric'),
  visibleMetric: document.querySelector('#visibleMetric'),
  generationMetric: document.querySelector('#generationMetric'),
  typeMetric: document.querySelector('#typeMetric'),
  gridView: document.querySelector('#gridViewButton'),
  listView: document.querySelector('#listViewButton'),
  theme: document.querySelector('#themeButton'),
  dialog: document.querySelector('#detailsDialog'),
  dialogContent: document.querySelector('#dialogContent'),
  closeDialog: document.querySelector('#closeDialogButton'),
};

const typeSymbols = {
  agua: '◒', fuego: '✦', planta: '❧', electrico: 'ϟ', veneno: '☣',
  psiquico: '◉', hielo: '❄', dragon: '◆', siniestro: '◐', hada: '✧',
  lucha: '拳', tierra: '⌁', roca: '⬟', bicho: '⌘', fantasma: '◌',
  acero: '⬢', volador: '≋', normal: '●',
};

function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function typeKey(type) {
  return normalize(type).replace(/\s+/g, '-');
}

function formatNumber(value) {
  return new Intl.NumberFormat('es-CO').format(value);
}

function setConnectionStatus(status, text) {
  elements.apiStatus.className = `connection-pill connection-pill--${status}`;
  elements.apiStatus.lastChild.textContent = ` ${text}`;
}

function setLoading(isLoading) {
  state.loading = isLoading;
  [elements.refresh, elements.heroRefresh].forEach((button) => {
    button.disabled = isLoading;
  });
  elements.refresh.classList.toggle('is-loading', isLoading);
  elements.refresh.querySelector('span:last-child').textContent = isLoading ? 'Consultando...' : 'Actualizar datos';
  elements.heroRefresh.textContent = isLoading ? 'Sincronizando...' : 'Sincronizar ahora';
  elements.loading.hidden = !isLoading;
  elements.cards.hidden = isLoading;
}

function showError(message = '') {
  elements.error.hidden = !message;
  elements.error.textContent = message;
}

function populateFilters() {
  const selectedGeneration = elements.generation.value;
  const selectedType = elements.type.value;
  const generations = [...new Set(state.items.map((item) => item.generation))].sort((a, b) => a - b);
  const types = [...new Set(state.items.flatMap((item) => item.types || []))]
    .sort((a, b) => a.localeCompare(b, 'es'));

  elements.generation.replaceChildren(new Option('Todas', ''));
  generations.forEach((generation) => {
    elements.generation.append(new Option(`Generación ${generation}`, String(generation)));
  });

  elements.type.replaceChildren(new Option('Todos', ''));
  types.forEach((type) => elements.type.append(new Option(type, type)));

  elements.generation.value = generations.includes(Number(selectedGeneration)) ? selectedGeneration : '';
  elements.type.value = types.includes(selectedType) ? selectedType : '';
}

function createTypeBadge(type) {
  const badge = document.createElement('span');
  badge.className = 'type-badge';
  badge.dataset.type = typeKey(type);

  const symbol = document.createElement('span');
  symbol.setAttribute('aria-hidden', 'true');
  symbol.textContent = typeSymbols[typeKey(type)] || '●';

  const text = document.createElement('span');
  text.textContent = type;
  badge.append(symbol, text);
  return badge;
}

function createCard(item, index) {
  const article = document.createElement('article');
  article.className = 'pokemon-card';
  article.style.setProperty('--delay', `${Math.min(index * 25, 300)}ms`);
  article.tabIndex = 0;
  article.dataset.primaryType = typeKey(item.types?.[0] || 'normal');
  article.setAttribute('aria-label', `Abrir detalles de ${item.name}`);

  const top = document.createElement('div');
  top.className = 'pokemon-card__top';

  const number = document.createElement('span');
  number.className = 'pokemon-card__number';
  number.textContent = `#${String(item.pokedex_number).padStart(4, '0')}`;

  const generation = document.createElement('span');
  generation.className = 'pokemon-card__generation';
  generation.textContent = `Gen ${item.generation}`;
  top.append(number, generation);

  const emblem = document.createElement('div');
  emblem.className = 'pokemon-card__emblem';
  const emblemBall = document.createElement('span');
  emblemBall.className = 'pokemon-card__ball';
  const initials = document.createElement('strong');
  initials.textContent = item.name.slice(0, 2).toUpperCase();
  emblem.append(emblemBall, initials);

  const content = document.createElement('div');
  content.className = 'pokemon-card__content';

  const title = document.createElement('h3');
  title.textContent = item.name;

  const japanese = document.createElement('p');
  japanese.className = 'pokemon-card__japanese';
  japanese.textContent = item.japanese_name || 'Nombre japonés no disponible';

  const badges = document.createElement('div');
  badges.className = 'type-list';
  (item.types || []).forEach((type) => badges.append(createTypeBadge(type)));
  content.append(title, japanese, badges);

  const footer = document.createElement('div');
  footer.className = 'pokemon-card__footer';
  const source = document.createElement('span');
  source.textContent = item.source_site || 'WikiDex';
  const action = document.createElement('span');
  action.className = 'pokemon-card__action';
  action.textContent = 'Ver ficha →';
  footer.append(source, action);

  article.append(top, emblem, content, footer);
  article.addEventListener('click', () => openDetails(item));
  article.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openDetails(item);
    }
  });
  return article;
}

function sortItems(items) {
  const sorted = [...items];
  switch (elements.sort.value) {
    case 'number-desc':
      return sorted.sort((a, b) => b.pokedex_number - a.pokedex_number);
    case 'name-asc':
      return sorted.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    case 'name-desc':
      return sorted.sort((a, b) => b.name.localeCompare(a.name, 'es'));
    case 'generation-asc':
      return sorted.sort((a, b) => a.generation - b.generation || a.pokedex_number - b.pokedex_number);
    default:
      return sorted.sort((a, b) => a.pokedex_number - b.pokedex_number);
  }
}

function getFilteredItems() {
  const search = normalize(elements.search.value);
  const generation = elements.generation.value;
  const type = normalize(elements.type.value);

  const filtered = state.items.filter((item) => {
    const matchesName = !search
      || normalize(item.name).includes(search)
      || normalize(item.japanese_name).includes(search)
      || String(item.pokedex_number).includes(search.replace('#', ''));
    const matchesGeneration = !generation || String(item.generation) === generation;
    const matchesType = !type || (item.types || []).some((itemType) => normalize(itemType) === type);
    return matchesName && matchesGeneration && matchesType;
  });

  return sortItems(filtered);
}

function updateMetrics() {
  const generations = new Set(state.items.map((item) => item.generation));
  const types = new Set(state.items.flatMap((item) => item.types || []));
  elements.totalMetric.textContent = formatNumber(state.items.length);
  elements.visibleMetric.textContent = formatNumber(state.filteredItems.length);
  elements.generationMetric.textContent = formatNumber(generations.size);
  elements.typeMetric.textContent = formatNumber(types.size);
}

function render() {
  state.filteredItems = getFilteredItems();
  const totalPages = Math.max(1, Math.ceil(state.filteredItems.length / PAGE_SIZE));
  state.page = Math.min(state.page, totalPages);

  const start = (state.page - 1) * PAGE_SIZE;
  const pageItems = state.filteredItems.slice(start, start + PAGE_SIZE);
  const fragment = document.createDocumentFragment();
  pageItems.forEach((item, index) => fragment.append(createCard(item, index)));
  elements.cards.replaceChildren(fragment);
  elements.cards.dataset.view = state.view;
  elements.cards.hidden = state.loading;

  const firstVisible = state.filteredItems.length ? start + 1 : 0;
  const lastVisible = Math.min(start + PAGE_SIZE, state.filteredItems.length);
  elements.status.textContent = state.loading
    ? 'Consultando la API...'
    : `${firstVisible}-${lastVisible} de ${state.filteredItems.length} resultados`;

  elements.empty.hidden = state.filteredItems.length !== 0 || state.loading;
  elements.pagination.hidden = state.filteredItems.length <= PAGE_SIZE || state.loading;
  elements.pageIndicator.textContent = `Página ${state.page} de ${totalPages}`;
  elements.previousPage.disabled = state.page <= 1;
  elements.nextPage.disabled = state.page >= totalPages;
  updateMetrics();
}

function resetFilters() {
  elements.search.value = '';
  elements.generation.value = '';
  elements.type.value = '';
  elements.sort.value = 'number-asc';
  state.page = 1;
  render();
}

function openDetails(item) {
  const wrapper = document.createElement('div');
  wrapper.className = 'details-dialog__body';
  wrapper.dataset.primaryType = typeKey(item.types?.[0] || 'normal');

  const visual = document.createElement('div');
  visual.className = 'details-dialog__visual';
  const number = document.createElement('span');
  number.textContent = `#${String(item.pokedex_number).padStart(4, '0')}`;
  const ball = document.createElement('div');
  ball.className = 'details-dialog__ball';
  ball.innerHTML = '<span></span>';
  visual.append(number, ball);

  const info = document.createElement('div');
  info.className = 'details-dialog__info';
  const kicker = document.createElement('p');
  kicker.className = 'section-kicker';
  kicker.textContent = `Generación ${item.generation}`;
  const title = document.createElement('h2');
  title.textContent = item.name;
  const japanese = document.createElement('p');
  japanese.className = 'details-dialog__japanese';
  japanese.textContent = item.japanese_name || 'Nombre japonés no disponible';
  const badges = document.createElement('div');
  badges.className = 'type-list';
  (item.types || []).forEach((type) => badges.append(createTypeBadge(type)));

  const metadata = document.createElement('dl');
  metadata.className = 'details-dialog__metadata';
  const created = item.created_at ? new Date(item.created_at).toLocaleString('es-CO') : 'No disponible';
  metadata.innerHTML = `<div><dt>Fuente</dt><dd></dd></div><div><dt>Guardado</dt><dd></dd></div>`;
  metadata.querySelectorAll('dd')[0].textContent = item.source_site || 'WikiDex';
  metadata.querySelectorAll('dd')[1].textContent = created;

  const link = document.createElement('a');
  link.className = 'primary-link details-dialog__link';
  link.href = item.source_url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Abrir artículo en WikiDex ↗';
  info.append(kicker, title, japanese, badges, metadata, link);

  wrapper.append(visual, info);
  elements.dialogContent.replaceChildren(wrapper);
  elements.dialog.showModal();
}

async function loadItems() {
  setLoading(true);
  showError();
  setConnectionStatus('loading', 'Conectando');
  elements.status.textContent = 'Consultando la API...';
  elements.empty.hidden = true;

  try {
    const baseUrl = window.APP_CONFIG?.API_BASE_URL || '';
    const response = await fetch(`${baseUrl}/api/items`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `La API respondió ${response.status}.`);
    if (!Array.isArray(body.items)) throw new Error('La respuesta de la API no tiene el formato esperado.');

    state.items = body.items;
    state.page = 1;
    populateFilters();
    elements.lastUpdate.textContent = `Última sincronización: ${new Date().toLocaleString('es-CO')}`;
    setConnectionStatus('online', 'API disponible');
  } catch (error) {
    state.items = [];
    setConnectionStatus('offline', 'Sin conexión');
    showError(`${error.message} Verifica que la API esté encendida y que Supabase tenga la tabla creada.`);
  } finally {
    setLoading(false);
    render();
  }
}

function setView(view) {
  state.view = view;
  localStorage.setItem('pokemon-view', view);
  elements.gridView.classList.toggle('is-active', view === 'grid');
  elements.listView.classList.toggle('is-active', view === 'list');
  elements.gridView.setAttribute('aria-pressed', String(view === 'grid'));
  elements.listView.setAttribute('aria-pressed', String(view === 'list'));
  render();
}

function initializeTheme() {
  const savedTheme = localStorage.getItem('pokemon-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = savedTheme || (prefersDark ? 'dark' : 'light');
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('pokemon-theme', next);
}

[elements.search, elements.generation, elements.type, elements.sort].forEach((control) => {
  control.addEventListener(control === elements.search ? 'input' : 'change', () => {
    state.page = 1;
    render();
  });
});

[elements.refresh, elements.heroRefresh].forEach((button) => button.addEventListener('click', loadItems));
[elements.clearFilters, elements.emptyReset].forEach((button) => button.addEventListener('click', resetFilters));
elements.previousPage.addEventListener('click', () => { state.page -= 1; render(); document.querySelector('#explorer').scrollIntoView(); });
elements.nextPage.addEventListener('click', () => { state.page += 1; render(); document.querySelector('#explorer').scrollIntoView(); });
elements.gridView.addEventListener('click', () => setView('grid'));
elements.listView.addEventListener('click', () => setView('list'));
elements.theme.addEventListener('click', toggleTheme);
elements.closeDialog.addEventListener('click', () => elements.dialog.close());
elements.dialog.addEventListener('click', (event) => {
  const rect = elements.dialog.getBoundingClientRect();
  const outside = event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  if (outside) elements.dialog.close();
});

initializeTheme();
setView(state.view === 'list' ? 'list' : 'grid');
loadItems();
