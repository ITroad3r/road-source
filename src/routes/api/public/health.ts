import { createFileRoute } from "@tanstack/react-router";

// Liveness probe for load balancers and container health checks. Returns no data about the app.
export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () => Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } }),
    },
  },
});
