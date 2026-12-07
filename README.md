# Cityray Perú Wiki

Borrador comunitario con siete consultas revisadas. Revisar con moderadores antes de publicar.

## Cloudflare Pages

En **Workers & Pages → Create → Pages → Connect to Git**, conectar el repositorio
`CFerrerCava/Cityray-wiki` mediante la integración de GitHub y configurar:

| Ajuste | Valor |
| --- | --- |
| Proyecto | `cityray-peru-wiki` |
| Rama de producción | `main` |
| Framework preset | None |
| Build command | Dejar vacío |
| Build output directory | `/` |
| Root directory | Raíz del repositorio |
| Plan | Free |

Con la integración activa, cada push a `main` desencadena un despliegue de producción.
Cloudflare muestra la URL asignada y el commit en la ficha del despliegue.

## Ampliar la wiki

Agregar entradas a `knowledge.json` con los campos de texto `categoria`, `pregunta`,
`respuesta` y `estado`. La web carga este archivo y genera el filtro de categorías.
Actualizar `wiki.md` si se quiere mantener sincronizada su versión de lectura.
Utilizar resúmenes anonimizados y mantener fuera del repositorio los mensajes
originales, identificadores y referencias al historial privado.

Para probar en local, ejecutar `python3 -m http.server 3000` desde la raíz y
abrir `http://localhost:3000/`.
