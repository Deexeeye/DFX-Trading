import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { fetchOandaDetailedPricing, getOandaCredentials } from "@/lib/market-data/oanda.server";
import { normalizeCanonicalSymbol } from "@/components/dfx/superchart/types";

export const Route = createFileRoute("/api/oanda/pricing")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const creds = await getOandaCredentials();
        if (!creds) {
          return json(
            {
              ok: false,
              environment: "practice",
              quotes: [],
              unavailableSymbols: [],
              error: "OANDA_API_TOKEN and OANDA_ACCOUNT_ID must be configured in server environment variables.",
            },
            { status: 503 },
          );
        }

        const url = new URL(request.url);
        const raw =
          url.searchParams.get("symbols") ||
          url.searchParams.get("instruments") ||
          url.searchParams.get("symbol") ||
          "EURUSD,GBPUSD,USDCHF,USDJPY,AUDUSD,USDCAD,NZDUSD";
        const symbols = raw
          .split(",")
          .map((s) => normalizeCanonicalSymbol(s))
          .filter(Boolean);

        const res = await fetchOandaDetailedPricing(symbols);
        return json(res, { status: res.ok ? 200 : 502 });
      },
    },
  },
});
