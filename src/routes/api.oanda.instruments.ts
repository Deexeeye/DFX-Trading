import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { discoverOandaInstruments, getOandaCredentials, maskAccountId } from "@/lib/market-data/oanda.server";

export const Route = createFileRoute("/api/oanda/instruments")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const creds = await getOandaCredentials();
        if (!creds) {
          return json(
            {
              ok: false,
              instruments: [],
              error: "OANDA_API_TOKEN and OANDA_ACCOUNT_ID must be configured in server environment variables.",
            },
            { status: 503 },
          );
        }

        try {
          const url = new URL(request.url);
          const refresh = url.searchParams.get("refresh") === "1";
          const instruments = await discoverOandaInstruments(refresh);
          return json({
            ok: true,
            environment: creds.environment,
            accountIdMasked: maskAccountId(creds.accountId),
            count: instruments.length,
            instruments,
          });
        } catch (err) {
          return json(
            {
              ok: false,
              instruments: [],
              error: err instanceof Error ? err.message : "Failed to fetch OANDA instruments.",
            },
            { status: 502 },
          );
        }
      },
    },
  },
});
