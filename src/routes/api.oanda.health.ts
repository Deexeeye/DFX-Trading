import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { getOandaAccountStatus } from "@/lib/market-data/oanda.server";

export const Route = createFileRoute("/api/oanda/health")({
  server: {
    handlers: {
      GET: async () => {
        const status = await getOandaAccountStatus();
        const httpCode = status.ok ? 200 : status.code === "MISSING_CREDENTIALS" ? 503 : status.code === "UNAUTHORIZED" ? 401 : status.code === "INVALID_ACCOUNT" ? 404 : 502;
        return json(status, { status: httpCode });
      },
    },
  },
});
