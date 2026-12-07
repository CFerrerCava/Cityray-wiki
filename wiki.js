import { searchEntries } from './search.mjs';

const search = document.querySelector('#q');
const category = document.querySelector('#cat');
const evidence = document.querySelector('#evidence');
const status = document.querySelector('#status');
const results = document.querySelector('#results');
const form = document.querySelector('#ask-form');
const questionInput = document.querySelector('#question');
const askButton = document.querySelector('#ask-button');
const askStatus = document.querySelector('#ask-status');
const answer = document.querySelector('#answer');
const suggestions = [...document.querySelectorAll('#suggestions button')];

let entries = [];
let remoteAvailable = true;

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

function showAnswer(response, matches, generated) {
  answer.replaceChildren(node('p', response));
  if (matches.length) {
    answer.append(node('strong', 'Fichas consultadas'));
    answer.append(linkList(matches.map(entry => {
      const item = link(entry.pregunta, '#' + entry.id);
      item.addEventListener('click', () => {
        if (!document.getElementById(entry.id)) {
          search.value = category.value = evidence.value = '';
          render();
        }
        const details = document.getElementById(entry.id);
        details.open = true;
        details.scrollIntoView();
      });
      return item;
    })));
  }
  answer.hidden = false;
  askStatus.textContent = generated ? 'Respuesta generada con IA' :
    matches.length ? `Respuesta de la wiki · ${matches[0].estado}` : 'Consulta sin coincidencias';
}

async function ask(event) {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question || askButton.disabled) return;

  const matches = searchEntries(entries, question, { assistant: true, limit: 3 });
  const questionWithNoMatch = 'La wiki todavía no tiene una respuesta para esta consulta. Prueba con el síntoma, repuesto o función que te interesa.';
  if (!matches.length) {
    showAnswer(questionWithNoMatch, [], false);
    return;
  }

  askButton.disabled = true;
  answer.hidden = true;
  askStatus.textContent = 'Buscando en la wiki…';
  try {
    if (remoteAvailable) {
      const response = await fetch('./api/consulta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pregunta: question }),
        signal: AbortSignal.timeout(8000),
      });
      if ([404, 405, 501].includes(response.status)) remoteAvailable = false;
      if (response.ok) {
        const data = await response.json();
        const cited = Array.isArray(data.referencias)
          ? data.referencias.map(id => entries.find(entry => entry.id === id)).filter(Boolean)
          : [];
        if (typeof data.respuesta === 'string' && data.respuesta.trim() && cited.length) {
          showAnswer(data.respuesta, cited, data.modo === 'ia');
          return;
        }
      }
    }
  } catch {
    // Use the same ranked wiki entries when the endpoint is unavailable.
  } finally {
    askButton.disabled = false;
  }
  showAnswer(matches[0].respuesta, matches, false);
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
    form.addEventListener('submit', ask);
    for (const button of suggestions) {
      button.addEventListener('click', () => {
        questionInput.value = button.textContent;
        form.requestSubmit();
      });
    }
    for (const control of [search, category, evidence, questionInput, askButton, ...suggestions]) {
      control.disabled = false;
    }
    render();
    if (location.hash) requestAnimationFrame(() => openEntryFromHash(true));
  } catch {
    status.textContent = 'No se pudieron cargar las consultas. Vuelve a cargar la página.';
    askStatus.textContent = 'La base de conocimiento no está disponible.';
  }
}

loadWiki();
