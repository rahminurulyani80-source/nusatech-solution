export default {
  async fetch(request, env) {
    if (!env.ASSETS) return new Response("Nusatech assets are not configured.", { status: 503 });
    return env.ASSETS.fetch(request);
  }
};
