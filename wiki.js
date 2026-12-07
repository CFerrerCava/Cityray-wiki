import { followUpFallback, recentTurnLimit, searchConversation, searchEntries } from './search.mjs';

const search = document.querySelector('#q');
const category = document.querySelector('#cat');
const evidence = document.querySelector('#evidence');
const status = document.querySelector('#status');
const results = document.querySelector('#results');
const form = document.querySelector('#ask-form');
const questionInput = document.querySelector('#question');
const askButton = document.querySelector('#ask-button');
const conversation = document.querySelector('#conversation');
const faqPage = './preguntas.html';
const clearChat = document.querySelector('#clear-chat');
const suggestions = [...document.querySelectorAll('#suggestions button')];
const themeToggle = document.querySelector('#theme-toggle');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');

let entries = [];
let remoteAvailable = true;
const recentTurns = [];

function updateThemeToggle() {
  const theme = document.documentElement.dataset.theme;
  themeToggle.setAttribute('aria-pressed', String(theme ? theme === 'dark' : systemTheme.matches));
}

themeToggle.addEventListener('click', () => {
  const theme = themeToggle.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('cityray-theme', theme);
  } catch {
    // The theme remains active for the current page if browser storage is unavailable.
  }
  updateThemeToggle();
});
systemTheme.addEventListener('change', updateThemeToggle);
updateThemeToggle();
themeToggle.hidden = false;

function node(tag, label, className) {
  const item = document.createElement(tag);
  if (label) item.textContent = label;
  if (className) item.className = className;
  return item;
}

function link(label, url) {
  const item = node('a', label);
  item.href = url;
  return item;
}

function linkList(links) {
  const list = node('ul', '', 'references');
  for (const item of links) {
    const row = node('li');
    row.append(item);
    list.append(row);
  }
  return list;
}

function openEntryFromHash(scroll = false) {
  const entry = document.getElementById(location.hash.slice(1));
  if (entry?.matches('details')) {
    entry.open = true;
    if (scroll) entry.scrollIntoView();
  }
}

function render() {
  const shown = entries.filter(entry =>
    (!category.value || entry.categoria === category.value) &&
    (!evidence.value || entry.estado === evidence.value)
  );
  const matches = searchEntries(shown, search.value);

  status.textContent = matches.length
    ? `${matches.length} de ${entries.length} preguntas`
    : 'No hay coincidencias con esta búsqueda y estos filtros.';

  const cards = matches.map(entry => {
    const details = node('details');
    details.id = entry.id;
    const content = node('div', '', 'details-content');
    const meta = node('div', '', 'meta');
    const style = { 'Fuente oficial': 'official', 'Por confirmar': 'pending' };
    meta.append(node('span', entry.estado, `badge ${style[entry.estado] ?? ''}`),
      node('span', entry.categoria), link('Enlace directo', '#' + entry.id));
    content.append(meta, node('p', entry.respuesta));
    if (entry.fuentes?.length) {
      content.append(linkList(entry.fuentes.map(source => link(source.nombre, source.url))));
    }
    details.append(node('summary', entry.pregunta), content);
    return details;
  });
  results.replaceChildren(...cards);
  openEntryFromHash();
}

function showAnswer(answer, question, response, matches, generated, unavailable = false) {
  const atEnd = conversation.scrollHeight - conversation.clientHeight - conversation.scrollTop < 8;
  const title = generated ? 'Respuesta generada con IA' :
    matches.length ? `Respuesta de la wiki · ${matches[0].estado}` :
    unavailable ? 'Asistente no disponible' : 'Consulta sin coincidencias';
  answer.replaceChildren(node('p', title, 'message-label'), node('p', response, 'message-text'));
  if (matches.length) {
    answer.append(node('strong', 'Fichas consultadas'));
    answer.append(linkList(matches.map(entry => link(entry.pregunta, faqPage + '#' + entry.id))));
  }
  answer.classList.remove('is-pending');
  if (atEnd) {
    const answerTop = answer.getBoundingClientRect().top - conversation.getBoundingClientRect().top;
    conversation.scrollTop += Math.max(0, answerTop - 12);
  }
  recentTurns.push({
    pregunta: question,
    respuesta: matches.length ? response.slice(0, 500) : '',
    ficha: matches[0]?.id,
  });
  if (recentTurns.length > recentTurnLimit) recentTurns.shift();
}

async function ask(event) {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question || askButton.disabled) return;

  const userMessage = node('div', '', 'message message-user');
  userMessage.append(node('p', 'Tú', 'message-label'), node('p', question, 'message-text'));
  const answer = node('div', '', 'message message-wiki is-pending');
  answer.append(node('p', 'Buscando en la wiki…', 'message-label'));
  conversation.append(userMessage, answer);
  conversation.scrollTop = conversation.scrollHeight;

  questionInput.value = '';
  questionInput.focus({ preventScroll: true });
  clearChat.hidden = false;
  for (const control of [askButton, clearChat, ...suggestions]) control.disabled = true;
  try {
    let response;
    if (remoteAvailable) {
      response = await fetch('./api/consulta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pregunta: question, historial: recentTurns }),
        signal: AbortSignal.timeout(25_000),
      }).catch(() => null);
    }
    if (response) {
      if ([404, 405, 501].includes(response.status)) remoteAvailable = false;
      if (response.ok) {
        const data = await response.json().catch(() => null);
        const cited = Array.isArray(data?.referencias)
          ? data.referencias.map(id => entries.find(entry => entry.id === id)).filter(Boolean)
          : [];
        if (typeof data?.respuesta === 'string' && data.respuesta.trim() && cited.length) {
          showAnswer(answer, question, data.respuesta, cited, data.modo === 'ia');
          return;
        }
      }
    }
    const { matches, followUp } = searchConversation(entries, question, recentTurns);
    const unavailable = remoteAvailable && !response?.ok;
    const fallback = unavailable
      ? 'La búsqueda del asistente no está disponible en este momento. Vuelve a intentarlo.'
      : 'La wiki todavía no tiene una respuesta para esta consulta. Prueba con el síntoma, repuesto o función que te interesa.';
    const text = matches.length && followUp ? followUpFallback : matches[0]?.respuesta ?? fallback;
    showAnswer(answer, question, text, matches, false, unavailable);
  } finally {
    for (const control of [askButton, clearChat, ...suggestions]) control.disabled = false;
  }
}

function initFaq() {
  for (const name of new Set(entries.map(entry => entry.categoria))) {
    category.add(new Option(name, name));
  }
  for (const name of new Set(entries.map(entry => entry.estado))) {
    evidence.add(new Option(name, name));
  }
  search.addEventListener('input', render);
  category.addEventListener('change', render);
  evidence.addEventListener('change', render);
  window.addEventListener('hashchange', () => openEntryFromHash(true));
  for (const control of [search, category, evidence]) control.disabled = false;
  render();
  if (location.hash) requestAnimationFrame(() => openEntryFromHash(true));
}

function redirectOldFaqLink() {
  const hash = location.hash;
  if (hash === '#preguntas' || entries.some(entry => '#' + entry.id === hash)) {
    location.replace(faqPage + hash);
  }
}

function initChat() {
  const greeting = conversation.firstElementChild;
  clearChat.addEventListener('click', () => {
    recentTurns.length = 0;
    conversation.replaceChildren(greeting);
    questionInput.value = '';
    questionInput.focus({ preventScroll: true });
    clearChat.hidden = true;
  });
  form.addEventListener('submit', ask);
  for (const button of suggestions) {
    button.addEventListener('click', () => {
      questionInput.value = button.textContent;
      form.requestSubmit();
    });
  }
  for (const control of [questionInput, askButton, ...suggestions]) control.disabled = false;
}

async function loadWiki() {
  try {
    const response = await fetch('./knowledge.json');
    if (!response.ok) throw new Error('Base de conocimiento inaccesible');
    const data = await response.json();
    const fields = ['id', 'categoria', 'pregunta', 'respuesta', 'estado'];
    if (!Array.isArray(data) || !data.every(entry =>
      entry && fields.every(field => typeof entry[field] === 'string' && entry[field].trim())
    )) throw new Error('Formato de consultas inválido');

    entries = data;
    if (results) {
      initFaq();
    } else {
      redirectOldFaqLink();
      window.addEventListener('hashchange', redirectOldFaqLink);
      initChat();
    }
  } catch {
    if (status) status.textContent = 'No se pudieron cargar las consultas. Vuelve a cargar la página.';
    if (conversation) conversation.append(node('p', 'La base de conocimiento no está disponible.', 'message message-wiki'));
  }
}

loadWiki();
