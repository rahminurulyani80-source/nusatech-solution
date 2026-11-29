import { handleGarmentApi } from "./garment-api.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return handleGarmentApi(request, env);
    if (!env.ASSETS) return new Response("Nusatech assets are not configured.", { status: 503 });
    return env.ASSETS.fetch(request);
  }
};
