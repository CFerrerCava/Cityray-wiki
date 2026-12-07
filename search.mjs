const stopWords = new Set(
  'a al algo alguna alguien aqui como con cual cuales cuando cuanto deben debe de del debo donde el en es esa ese esta este esto hace hago hay hola la las le les lo los mas me mi mis muy no o para pero por porque puedo puede pueden que se ser si sin sobre son su sus tengo tiene tienen toca tu un una usa uso usar va y ya carro auto vehiculo cityray geely peru modelo consulta sabe echo echar conecto poner primer primero'.split(' ')
);
const queryFillers = new Set(['lleva', 'llevan', 'necesita', 'necesitan', 'necesito', 'requiere', 'requieren']);
const aliases = {
  caucho: 'llanta', cauchos: 'llanta', llantas: 'llanta',
  neumatico: 'llanta', neumaticos: 'llanta', ruedas: 'llanta',
  maletero: 'maletera', baul: 'maletera', cajuela: 'maletera',
  carlink: 'carlinkit', breques: 'freno', frenos: 'freno',
  prendio: 'arranca', prende: 'arranca', prender: 'arranca', arranque: 'arranca',
  hundio: 'hunde', hundido: 'hunde', sale: 'precio', cuesta: 'precio',
  cobran: 'precio', costo: 'precio',
  '10000': '10k', '20000': '20k', '1000': '1k', kilometros: 'km', kilometraje: 'km',
  polarizadas: 'polarizado', polarizar: 'polarizado',
  mantenimientos: 'mantenimiento',
  papeles: 'documentos', refrigerantes: 'refrigerante', anticongelante: 'refrigerante',
  acelero: 'acelerar', acelera: 'acelerar', frene: 'freno', frenar: 'freno',
};
const broadTerms = new Set(['precio', 'opcion', 'tipo', 'ejemplo', 'cambio', 'nuevo', 'alternativa']);
const followUpTerms = new Set([
  'cuantos', 'cuanta', 'cuantas', 'cuanto', 'cantidad', 'litro', 'litros', 'capacidad',
  'exacta', 'exacto', 'aproximadamente', 'cada', 'tiempo', 'precio', 'recomendado',
  'recomienda', 'diferencia', 'marca', 'marcas', 'version', 'versiones', 'ano',
  'esas', 'esos', 'mismo', 'misma', 'pasa', 'menos', 'calcular', 'consigo', 'comprar',
]);
export const recentTurnLimit = 3;
export const followUpFallback = 'No pude elaborar una respuesta para esta pregunta de seguimiento. Puedes revisar la ficha del tema.';

function normalize(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/\b(\d{1,3})[.,](?=\d{3}\b)/g, '$1')
    .replace(/\bwi[- ]fi\b/g, 'wifi')
    .replace(/\b(?:city[ -]?ray|cityrai|cytyray|citiray)\b/g, 'cityray')
    .replace(/\bgeelly\b/g, 'geely');
}

function terms(text) {
  return new Set((normalize(text).match(/[a-z0-9]+/g) ?? [])
    .filter(word => word.length > 1 && !stopWords.has(word))
    .map(word => Object.hasOwn(aliases, word) ? aliases[word] : word));
}

export function searchEntries(entries, query, { assistant = false, limit = entries.length } = {}) {
  const words = [...terms(query)].filter(word => !queryFillers.has(word));
  if (!words.length) return assistant ? [] : entries;
  const phrase = normalize(query.trim());

  const ranked = entries.map(entry => {
    const title = terms(entry.pregunta);
    const tags = terms(entry.palabras ?? '');
    const body = terms(entry.respuesta);
    const category = terms(entry.categoria);
    const weights = words.map(word => title.has(word) ? 6 : tags.has(word) ? 5 :
      category.has(word) ? 2 : body.has(word) ? 1 : 0);
    const count = weights.filter(Boolean).length;
    const strong = weights.some((weight, index) => weight >= 5 && !broadTerms.has(words[index]));
    const primary = title.values().next().value === words[0] ? 3 : 0;
    const score = weights.reduce((sum, weight) => sum + weight, 0) + count * 2 +
      primary + (phrase && normalize(entry.pregunta).includes(phrase) ? 6 : 0);
    return { entry, score, count, strong };
  });

  return ranked
    .filter(({ count, strong }) => assistant
      ? strong && count >= (words.length < 3 ? words.length : Math.ceil(words.length / 2))
      : count >= Math.max(1, Math.ceil(words.length * 0.55)))
    .sort((a, b) => b.score - a.score)
    .filter(({ score }, index, matches) => !assistant || score >= matches[0].score * 0.6)
    .slice(0, limit)
    .map(({ entry }) => entry);
}

export function searchConversation(entries, question, history = []) {
  const isFollowUp = text => {
    const words = [...terms(text)].filter(word => !queryFillers.has(word));
    if (!words.length) return /\bcuant[oa]s?\b/.test(normalize(text));
    return words.every(word => followUpTerms.has(word) || /^\d{4}$/.test(word));
  };
  if (!isFollowUp(question)) {
    return { matches: searchEntries(entries, question, { assistant: true, limit: 3 }), followUp: false };
  }

  for (const turn of history.slice(-recentTurnLimit).reverse()) {
    const cited = entries.find(entry => entry.id === turn.ficha);
    if (cited) return { matches: [cited], followUp: true };
    if (isFollowUp(turn.pregunta)) continue;
    const matches = searchEntries(entries, turn.pregunta, { assistant: true, limit: 1 });
    return { matches, followUp: true, topic: turn.pregunta };
  }
  return { matches: [], followUp: true };
}
