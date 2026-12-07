import { onRequestPost } from './functions/api/consulta.js';

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/consulta') {
      return env.ASSETS.fetch(request);
    }
    if (request.method !== 'POST') {
      return Response.json({ error: 'Usa POST para enviar tu consulta.' }, {
        status: 405,
        headers: { Allow: 'POST', 'Cache-Control': 'no-store' },
      });
    }
    return onRequestPost({ request, env });
  },
};
