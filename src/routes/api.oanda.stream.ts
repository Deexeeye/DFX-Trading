import { createFileRoute } from "@tanstack/react-router";
import { openOandaPricingStream } from "@/lib/market-data/oanda.server";
import { normalizeCanonicalSymbol } from "@/components/dfx/superchart/types";

export const Route = createFileRoute("/api/oanda/stream")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const rawSyms = url.searchParams.get("symbols") || url.searchParams.get("symbol") || "EURUSD";
        const symbols = rawSyms
          .split(",")
          .map((s) => normalizeCanonicalSymbol(s))
          .filter(Boolean);

        const controller = new AbortController();
        request.signal.addEventListener("abort", () => controller.abort());

        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          start(streamController) {
            const sendEvent = (eventName: string, data: unknown) => {
              if (controller.signal.aborted) return;
              try {
                streamController.enqueue(
                  encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`),
                );
              } catch {
                controller.abort();
              }
            };

            sendEvent("status", { status: "connecting", symbols });

            openOandaPricingStream({
              symbols,
              signal: controller.signal,
              onEvent: (ev) => {
                if (ev.kind === "heartbeat") {
                  sendEvent("heartbeat", { timeMs: ev.timeMs });
                } else {
                  sendEvent("tick", ev);
                }
              },
              onError: (err) => {
                sendEvent("error", { message: err.message });
                try {
                  streamController.close();
                } catch {
                  // ignore close race
                }
              },
            }).then(() => {
              try {
                streamController.close();
              } catch {
                // ignore
              }
            });
          },
          cancel() {
            controller.abort();
          },
        });

        return new Response(stream, {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
          },
        });
      },
    },
  },
});
