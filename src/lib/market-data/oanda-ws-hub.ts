import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket, WebSocketServer } from "ws";
import { openOandaPricingStream, type OandaStreamEvent } from "./oanda.server";
import { normalizeCanonicalSymbol } from "@/components/dfx/superchart/types";

type ClientState = {
  ws: WebSocket;
  symbols: Set<string>;
};

const attachedServers = new WeakSet<object>();

export function attachOandaWsServer(httpServer: {
  on: (event: "upgrade", listener: (req: IncomingMessage, socket: Duplex, head: Buffer) => void) => unknown;
}) {
  if (attachedServers.has(httpServer)) return;
  attachedServers.add(httpServer);

  const wss = new WebSocketServer({ noServer: true });
  const clients = new Set<ClientState>();

  let upstreamAbort: AbortController | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let syncDebounce: ReturnType<typeof setTimeout> | null = null;
  let watchdogTimer: ReturnType<typeof setInterval> | null = null;
  let lastUpstreamActivityMs = Date.now();
  let activeKey = "";
  let reconnectAttempts = 0;

  const broadcast = (payload: Record<string, unknown>, targetSymbol?: string) => {
    const raw = JSON.stringify(payload);
    for (const c of clients) {
      if (c.ws.readyState !== WebSocket.OPEN) continue;
      if (targetSymbol && !c.symbols.has(targetSymbol)) continue;
      c.ws.send(raw);
    }
  };

  const stopUpstream = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (watchdogTimer) {
      clearInterval(watchdogTimer);
      watchdogTimer = null;
    }
    if (upstreamAbort) {
      upstreamAbort.abort();
      upstreamAbort = null;
    }
    activeKey = "";
  };

  const collectSubscribedSymbols = (): string[] => {
    const set = new Set<string>();
    for (const c of clients) {
      if (c.ws.readyState !== WebSocket.OPEN) continue;
      for (const s of c.symbols) set.add(s);
    }
    return Array.from(set).sort();
  };

  const startUpstream = (symbols: string[]) => {
    stopUpstream();
    if (symbols.length === 0) return;

    const controller = new AbortController();
    upstreamAbort = controller;
    activeKey = symbols.join(",");
    lastUpstreamActivityMs = Date.now();

    broadcast({ type: "status", status: "connecting", symbols });

    watchdogTimer = setInterval(() => {
      if (controller.signal.aborted) return;
      if (Date.now() - lastUpstreamActivityMs > 28000) {
        controller.abort();
      }
    }, 5000);

    const scheduleReconnect = (reason: string) => {
      if (controller.signal.aborted || clients.size === 0) return;
      const desired = collectSubscribedSymbols();
      if (desired.length === 0) return;
      const delayMs = Math.min(15000, 1000 * Math.pow(2, reconnectAttempts));
      reconnectAttempts++;
      broadcast({ type: "status", status: "reconnecting", message: reason });
      reconnectTimer = setTimeout(() => {
        const latest = collectSubscribedSymbols();
        if (latest.length > 0) startUpstream(latest);
      }, delayMs);
    };

    openOandaPricingStream({
      symbols,
      signal: controller.signal,
      onOpen: () => {
        lastUpstreamActivityMs = Date.now();
        reconnectAttempts = 0;
        broadcast({ type: "status", status: "connected", symbols });
      },
      onEvent: (ev: OandaStreamEvent) => {
        lastUpstreamActivityMs = Date.now();
        if (reconnectAttempts > 0) reconnectAttempts = 0;
        if (ev.kind === "heartbeat") {
          broadcast({ type: "heartbeat", timeMs: ev.timeMs });
          return;
        }
        broadcast(
          {
            type: "tick",
            symbol: ev.symbol,
            instrument: ev.instrument,
            timeMs: ev.timeMs,
            bid: ev.bid,
            ask: ev.ask,
            mid: ev.mid,
            spread: ev.spread,
            spreadPips: ev.spreadPips,
            tradeable: ev.tradeable,
          },
          ev.symbol,
        );
      },
      onError: (err) => {
        const msg = err.message || "OANDA stream error";
        const fatal =
          msg.includes("not configured") ||
          msg.includes("authentication failed") ||
          msg.includes("not enabled on OANDA account") ||
          msg.includes("No valid OANDA instruments") ||
          msg.includes("was not found");
        broadcast({ type: "status", status: "error", fatal, message: msg });
        if (!fatal) {
          scheduleReconnect(msg);
        }
      },
    }).then(() => {
      if (!controller.signal.aborted && collectSubscribedSymbols().length > 0) {
        scheduleReconnect("OANDA upstream stream closed");
      }
    });
  };

  const syncSubscriptions = () => {
    if (syncDebounce) clearTimeout(syncDebounce);
    syncDebounce = setTimeout(() => {
      const next = collectSubscribedSymbols();
      if (next.length === 0) {
        stopUpstream();
        return;
      }
      const nextKey = next.join(",");
      if (nextKey !== activeKey || !upstreamAbort || upstreamAbort.signal.aborted) {
        startUpstream(next);
      }
    }, 60);
  };

  httpServer.on("upgrade", (req, socket, head) => {
    const rawUrl = req.url ?? "";
    const parsedUrl = new URL(rawUrl, "http://localhost");
    if (parsedUrl.pathname !== "/ws/oanda") return;

    wss.handleUpgrade(req, socket, head, (ws) => {
      const symsParam = parsedUrl.searchParams.get("symbols") || parsedUrl.searchParams.get("symbol") || "";
      const initialSyms = symsParam
        .split(",")
        .map((s) => normalizeCanonicalSymbol(s))
        .filter(Boolean);

      const client: ClientState = {
        ws,
        symbols: new Set(initialSyms),
      };
      clients.add(client);
      syncSubscriptions();

      ws.on("message", (data) => {
        try {
          const msg = JSON.parse(data.toString()) as any;
          if (msg?.type === "ping") {
            ws.send(JSON.stringify({ type: "pong", timeMs: Date.now() }));
            return;
          }
          if (msg?.type === "subscribe") {
            const list: string[] = Array.isArray(msg.symbols)
              ? msg.symbols
              : msg.symbol
                ? [String(msg.symbol)]
                : [];
            client.symbols = new Set(list.map((x) => normalizeCanonicalSymbol(String(x))).filter(Boolean));
            syncSubscriptions();
          }
        } catch {
          // ignore malformed client frame
        }
      });

      ws.on("close", () => {
        clients.delete(client);
        syncSubscriptions();
      });

      ws.on("error", () => {
        clients.delete(client);
        syncSubscriptions();
      });
    });
  });
}
