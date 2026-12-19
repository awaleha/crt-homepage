export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/status-live") {
      return new Response("not found\n", { status: 404 });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("method not allowed\n", {
        status: 405,
        headers: { allow: "GET, HEAD" },
      });
    }

    let body;
    try {
      body = await env.STATUS.get("status");
    } catch {
      return new Response("kv unavailable\n", { status: 503 });
    }
    if (body === null) {
      return new Response("no snapshot\n", { status: 404 });
    }

    return new Response(request.method === "HEAD" ? null : body, {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=30",
      },
    });
  },
};
