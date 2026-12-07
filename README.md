# Cityray Perú Wiki

Wiki independiente con consultas anonimizadas del club de propietarios. La
búsqueda funciona con las fichas de `knowledge.json` y el asistente puede
consultarlas desde el navegador o sintetizar una respuesta mediante Workers AI.

## Revisión del chat

La exportación abarca del 16 de agosto al 7 de diciembre de 2026. El análisis
detectó 34,932 registros fechados, de los cuales 26,718 eran mensajes con texto
utilizable. Se buscaron signos de pregunta y formas como «una consulta» y «alguien
sabe» en todo el texto, lo que produjo 2,738 candidatos, incluidos comentarios
fuera de tema y repeticiones. Las fichas consolidan consultas de automóviles por
tema y aprovechan los mensajes cercanos cuando aclaran la pregunta o su respuesta.
El recuento de candidatos mide la extracción automática y puede omitir preguntas
implícitas, multimedia y mensajes borrados.

- **Fuente oficial** vincula datos de Geely Perú o de una entidad pública.
- **Experiencia comunitaria** describe lo que reportaron propietarios y añade
  una fuente pública cuando está disponible.
- **Por confirmar** señala una consulta sin evidencia concluyente o una
  discrepancia entre fuentes.

## Probar en local

Ejecuta `python3 -m http.server 3000` desde la raíz y abre
`http://localhost:3000/`. La búsqueda, los filtros, los enlaces a fichas y las
respuestas directas funcionan con el servidor estático.

## Cloudflare Workers

El proyecto existente en **Workers & Pages** se llama `cityray-wiki`.
Para desplegarlo desde la raíz del repositorio en la cuenta de Cloudflare
que contiene ese Worker, ejecuta con Node.js instalado:

```sh
node scripts/build-assets.mjs
npx wrangler login
npx wrangler deploy
```

Si el Worker ya está conectado a GitHub, configura **Settings → Builds** con
`node scripts/build-assets.mjs` como **Build command** y `npx wrangler deploy`
como **Deploy command**. Despliega desde la rama de producción configurada.
La configuración está en [wrangler.toml](wrangler.toml). El despliegue activa el
script del Worker y el [binding AI](https://developers.cloudflare.com/workers-ai/configuration/bindings/).

El asistente selecciona el modelo
[`@cf/meta/llama-3.3-70b-instruct-fp8-fast`](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/).
La función en `/api/consulta` recupera hasta tres fichas locales. Si la búsqueda
inicial no encuentra una coincidencia, Workers AI puede identificar una ficha
pertinente por el sentido de la pregunta. El asistente devuelve enlaces a las
fichas consultadas junto con la síntesis. El chat
mantiene los tres intercambios más recientes en memoria para entender preguntas
de seguimiento. Las fichas aportan los datos de la respuesta. Limpiar el chat o
recargar la página borra el contexto.

Si el binding o el modelo no están disponibles, el asistente muestra una respuesta
de la wiki o enlaza la ficha del tema si la pregunta es de seguimiento. Las fichas
de seguridad más urgentes se muestran directamente desde la wiki. Para probar el
contexto tras el despliegue, pregunta «¿Qué aceite usa la Cityray?» y luego
«¿Y cuántos litros lleva?».

## Ampliar la wiki

Cada ficha de `knowledge.json` incluye `id`, `categoria`, `pregunta`, `respuesta`,
`estado`, `palabras` y `fuentes`. Usa un identificador único y estable para los
enlaces directos. Las palabras ayudan a reconocer variantes y abreviaturas. Cada
fuente contiene `nombre` y `url`. Actualiza también `wiki.md` para mantener la
versión de lectura sincronizada. Mantén las citas privadas, nombres, placas,
teléfonos, VIN y archivos originales fuera del repositorio.
