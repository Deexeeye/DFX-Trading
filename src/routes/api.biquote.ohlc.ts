import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { fetchBiQuoteHistoricalCandles } from "@/lib/market-data/biquote.server";

export const Route = createFileRoute("/api/biquote/ohlc")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const symbol = url.searchParams.get("symbol") || "DXY";
        const timeframe = url.searchParams.get("timeframe") || url.searchParams.get("interval") || "15m";
        const startDate = url.searchParams.get("startDate") || undefined;
        const endDate = url.searchParams.get("endDate") || undefined;
        const limitRaw = url.searchParams.get("limit");
        const limit = limitRaw ? Number(limitRaw) : 1000;

        const res = await fetchBiQuoteHistoricalCandles({
          symbol,
          timeframe,
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
          ...(Number.isFinite(limit) && limit > 0 ? { limit } : {}),
        });

        return json(res, { status: res.ok ? 200 : 400 });
      },
    },
  },
});
