import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { fetchOandaHistoricalCandles } from "@/lib/market-data/oanda.server";

export const Route = createFileRoute("/api/oanda/candles")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const symbol = url.searchParams.get("symbol") || "EURUSD";
        const timeframe = url.searchParams.get("timeframe") || "15m";
        const startDate = url.searchParams.get("startDate") || undefined;
        const endDate = url.searchParams.get("endDate") || undefined;
        const limitRaw = url.searchParams.get("limit");
        const limit = limitRaw ? Number(limitRaw) : 1500;

        const res = await fetchOandaHistoricalCandles({
          symbol,
          timeframe,
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
          ...(Number.isFinite(limit) && limit > 0 ? { limit } : {}),
        });

        return json(res, { status: res.ok ? 200 : res.requiresConfiguration ? 503 : 400 });
      },
    },
  },
});
