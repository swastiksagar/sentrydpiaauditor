import { createFileRoute } from "@tanstack/react-router";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, x-api-key",
  "access-control-allow-methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...CORS },
  });
}

export const Route = createFileRoute("/api/public/v1/assessments")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const { resolveApiKey } = await import("@/lib/api-keys.server");
        const key = await resolveApiKey(request.headers.get("x-api-key"));
        if (!key) return json({ error: "Invalid or revoked API key." }, 401);

        if (key.allowedOrigin) {
          const origin = request.headers.get("origin");
          if (origin && origin !== key.allowedOrigin) {
            return json({ error: "This key is not allowed from that origin." }, 403);
          }
        }

        let payload: { url?: string; text?: string; label?: string; controls?: boolean };
        try {
          payload = (await request.json()) as typeof payload;
        } catch {
          return json({ error: "Send a JSON body." }, 400);
        }

        const url = typeof payload.url === "string" ? payload.url.slice(0, 2000) : undefined;
        const text = typeof payload.text === "string" ? payload.text.slice(0, 160000) : undefined;
        if (!url && !text) return json({ error: "Provide either `url` or `text`." }, 400);

        try {
          const { generateAndStore } = await import("@/lib/dpia-engine.server");
          const result = await generateAndStore({
            ownerId: key.ownerId,
            ...(url ? { url } : {}),
            ...(text ? { text } : {}),
            ...(typeof payload.label === "string" ? { label: payload.label.slice(0, 300) } : {}),
            controls: payload.controls === true,
          });
          return json({ assessment: result });
        } catch (error) {
          return json({ error: (error as Error).message }, 422);
        }
      },
    },
  },
});
