import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { fetchBiQuoteDetailedQuotes, fetchBiQuoteSymbolMeta } from "@/lib/market-data/biquote.server";
import { normalizeCanonicalSymbol } from "@/components/dfx/superchart/types";

export const Route = createFileRoute("/api/biquote/quote")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const raw =
          url.searchParams.get("symbols") ||
          url.searchParams.get("symbol") ||
          "DXY";
        const symbols = raw
          .split(",")
          .map((s) => normalizeCanonicalSymbol(s))
          .filter(Boolean);

        const includeMeta = url.searchParams.get("meta") === "1";
        const [quoteRes, meta] = await Promise.all([
          fetchBiQuoteDetailedQuotes(symbols),
          includeMeta && symbols[0] ? fetchBiQuoteSymbolMeta(symbols[0]) : Promise.resolve(null),
        ]);

        return json(
          { ...quoteRes, ...(meta ? { meta } : {}) },
          { status: quoteRes.ok ? 200 : 502 },
        );
      },
    },
  },
});
