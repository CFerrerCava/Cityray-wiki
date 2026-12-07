const search = document.querySelector('#q');
const category = document.querySelector('#cat');
const status = document.querySelector('#status');
const results = document.querySelector('#results');

function normalize(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function render(entries) {
  const query = normalize(search.value.trim());
  const matches = entries.filter(({ categoria, pregunta, respuesta }) => {
    const text = normalize([pregunta, respuesta, categoria].join(' '));
    return (!category.value || category.value === categoria) && text.includes(query);
  });

  results.replaceChildren();
  status.textContent = matches.length ? '' : 'No hay resultados.';
  for (const entry of matches) {
    const details = document.createElement('details');
    const question = document.createElement('summary');
    const answer = document.createElement('p');
    const metadata = document.createElement('small');

    question.textContent = entry.pregunta;
    answer.textContent = entry.respuesta;
    metadata.textContent = entry.categoria + ' · ' + entry.estado;
    details.append(question, answer, metadata);
    results.append(details);
  }
}

async function loadWiki() {
  try {
    const response = await fetch('./knowledge.json');
    if (!response.ok) throw new Error('No se pudo obtener la base de conocimiento.');

    const entries = await response.json();
    const fields = ['categoria', 'pregunta', 'respuesta', 'estado'];
    if (!Array.isArray(entries) || !entries.every(entry =>
      entry && fields.every(field => typeof entry[field] === 'string' && entry[field].trim())
    )) {
      throw new Error('Formato de consultas inválido.');
    }

    for (const name of new Set(entries.map(entry => entry.categoria))) {
      category.add(new Option(name, name));
    }
    search.addEventListener('input', () => render(entries));
    category.addEventListener('change', () => render(entries));
    search.disabled = false;
    category.disabled = false;
    render(entries);
  } catch {
    status.textContent = 'No se pudieron cargar las consultas. Vuelve a cargar la página.';
  }
}

loadWiki();
