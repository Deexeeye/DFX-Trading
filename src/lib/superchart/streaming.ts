import type { CandleBar, DataProviderId } from "@/components/dfx/backtest-live/types";
import {
  getSuperchartSymbolInfo,
  normalizeCanonicalSymbol,
  tfSeconds,
  type SuperchartTimeframe,
} from "@/components/dfx/superchart/types";

export interface LiveQuoteTick {
  symbol: string;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  spreadPips: number;
  timeMs: number;
  tradeable: boolean;
  source: string;
}

export type StreamConnectionStatus =
  | "connected"
  | "connecting"
  | "reconnecting"
  | "error"
  | "disconnected"
  | "rest-polling";

export interface StreamHandlers {
  onCandleUpdate: (bar: CandleBar) => void;
  onTickUpdate?: (tick: LiveQuoteTick) => void;
  onStatusChange: (status: StreamConnectionStatus) => void;
  onErrorMessage?: (message: string) => void;
  preferredProvider?: DataProviderId;
  pollExternalQuote?: () => Promise<{ last: number; timeMs?: number } | null>;
}

const BINANCE_WS_TF: Partial<Record<SuperchartTimeframe, string>> = {
  "1s": "1s",
  "1m": "1m",
  "3m": "3m",
  "5m": "5m",
  "15m": "15m",
  "30m": "30m",
  "1h": "1h",
  "2h": "2h",
  "4h": "4h",
  "1D": "1d",
  "1W": "1w",
  "1M": "1M",
};

/**
 * Merges a live price tick into the existing ascending candle array without duplicates
 * and without shifting OANDA daily/session bar open timestamps.
 */
export function mergeLiveTickIntoCandles(
  prev: CandleBar[],
  tick: { mid: number; timeMs: number; source?: string },
  timeframe: SuperchartTimeframe,
): CandleBar[] {
  const secPerBar = Math.max(1, tfSeconds(timeframe));
  const tickSec = Math.floor(tick.timeMs / 1000);
  if (!Number.isFinite(tickSec) || !Number.isFinite(tick.mid)) return prev;

  const price = tick.mid;
  const isOandaTick = Boolean(tick.source && tick.source.startsWith("OANDA"));
  if (prev.length === 0) {
    const startSec = Math.floor(tickSec / secPerBar) * secPerBar;
    return [
      {
        time: startSec,
        open: price,
        high: price,
        low: price,
        close: price,
        ...(isOandaTick ? { volume: 1 } : {}),
      },
    ];
  }

  const last = prev[prev.length - 1]!;
  if (tickSec < last.time) {
    // Out-of-order stale tick: ignore so chart timestamps remain monotonic
    return prev;
  }

  const hasVolume = last.volume !== undefined || isOandaTick;
  if (tickSec < last.time + secPerBar) {
    const updatedLast: CandleBar = {
      ...last,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
      close: price,
      ...(hasVolume ? { volume: (last.volume ?? 0) + 1 } : {}),
    };
    return prev.slice(0, -1).concat(updatedLast);
  }

  const bucketSec =
    timeframe === "1D" || timeframe === "1W" || timeframe === "1M"
      ? last.time + Math.floor((tickSec - last.time) / secPerBar) * secPerBar
      : Math.floor(tickSec / secPerBar) * secPerBar;

  if (bucketSec === last.time) {
    return prev.slice(0, -1).concat({
      ...last,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
      close: price,
      ...(hasVolume ? { volume: (last.volume ?? 0) + 1 } : {}),
    });
  }

  const nextBar: CandleBar = {
    time: bucketSec,
    open: price,
    high: price,
    low: price,
    close: price,
    ...(hasVolume ? { volume: 1 } : {}),
  };
  return [...prev, nextBar];
}

function connectBinanceStream(
  binancePair: string,
  wsTf: string,
  handlers: StreamHandlers,
): () => void {
  if (typeof WebSocket === "undefined") {
    handlers.onStatusChange("rest-polling");
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let attempts = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    if (closed) return;
    handlers.onStatusChange("connecting");
    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/${binancePair}@kline_${wsTf}`);
      ws.onopen = () => {
        attempts = 0;
        handlers.onStatusChange("connected");
      };
      ws.onmessage = (evt) => {
        if (closed) return;
        try {
          const msg = JSON.parse(evt.data) as any;
          const k = msg?.k;
          if (!k) return;
          handlers.onCandleUpdate({
            time: Math.floor(Number(k.t) / 1000),
            open: Number(k.o),
            high: Number(k.h),
            low: Number(k.l),
            close: Number(k.c),
            volume: Number(k.v),
          });
        } catch {
          // ignore malformed WS frame
        }
      };
      ws.onclose = () => {
        if (closed) return;
        handlers.onStatusChange("disconnected");
        if (attempts < 8) {
          const delay = Math.min(15000, 1000 * Math.pow(2, attempts));
          attempts++;
          timer = setTimeout(connect, delay);
        }
      };
      ws.onerror = () => {
        ws?.close();
      };
    } catch {
      handlers.onStatusChange("disconnected");
    }
  };

  connect();

  return () => {
    closed = true;
    if (timer) clearTimeout(timer);
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      ws.close();
    }
  };
}

function connectOandaBackendStream(symbol: string, handlers: StreamHandlers): () => void {
  if (typeof window === "undefined") {
    handlers.onStatusChange("disconnected");
    return () => {};
  }

  const canonical = normalizeCanonicalSymbol(symbol);
  let closed = false;
  let fatalStop = false;
  let ws: WebSocket | null = null;
  let es: EventSource | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let attempts = 0;
  let wsEverOpened = false;

  const cleanupTransport = () => {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
      } catch {
        // ignore
      }
      ws = null;
    }
    if (es) {
      try {
        es.close();
      } catch {
        // ignore
      }
      es = null;
    }
  };

  const handlePayload = (payload: any, transportSource: string) => {
    if (closed || !payload) return;
    if (payload.type === "tick" || payload.kind === "tick") {
      attempts = 0;
      handlers.onStatusChange("connected");
      handlers.onTickUpdate?.({
        symbol: String(payload.symbol || canonical),
        bid: Number(payload.bid),
        ask: Number(payload.ask),
        mid: Number(payload.mid),
        spread: Number(payload.spread),
        spreadPips: Number(payload.spreadPips),
        timeMs: Number(payload.timeMs || Date.now()),
        tradeable: payload.tradeable !== false,
        source: transportSource,
      });
    } else if (payload.type === "heartbeat") {
      attempts = 0;
      handlers.onStatusChange("connected");
    } else if (payload.type === "status") {
      if (payload.status === "connected") {
        attempts = 0;
        handlers.onStatusChange("connected");
      } else if (payload.status === "connecting") {
        handlers.onStatusChange("connecting");
      } else if (payload.status === "reconnecting") {
        handlers.onStatusChange("reconnecting");
        if (payload.message) handlers.onErrorMessage?.(String(payload.message));
      } else if (payload.status === "error") {
        if (payload.fatal) fatalStop = true;
        handlers.onStatusChange("error");
        if (payload.message) handlers.onErrorMessage?.(String(payload.message));
      }
    }
  };

  const scheduleRetry = (useSse: boolean) => {
    if (closed || fatalStop || attempts >= 8) {
      handlers.onStatusChange(fatalStop ? "error" : "disconnected");
      return;
    }
    const delayMs = Math.min(15000, 1000 * Math.pow(2, attempts));
    attempts++;
    handlers.onStatusChange("reconnecting");
    reconnectTimer = setTimeout(() => {
      if (closed || fatalStop) return;
      if (useSse) connectSse();
      else connectWs();
    }, delayMs);
  };

  const connectSse = () => {
    if (closed || fatalStop || typeof EventSource === "undefined") {
      handlers.onStatusChange(fatalStop ? "error" : "rest-polling");
      return;
    }
    cleanupTransport();
    handlers.onStatusChange("connecting");
    try {
      es = new EventSource(`/api/oanda/stream?symbols=${encodeURIComponent(canonical)}`);
      es.addEventListener("status", (evt) => {
        try {
          handlePayload({ type: "status", ...JSON.parse((evt as MessageEvent).data) }, "OANDA SSE");
        } catch {
          // ignore
        }
      });
      es.addEventListener("tick", (evt) => {
        try {
          handlePayload(JSON.parse((evt as MessageEvent).data), "OANDA SSE");
        } catch {
          // ignore
        }
      });
      es.addEventListener("heartbeat", () => {
        attempts = 0;
        handlers.onStatusChange("connected");
      });
      es.addEventListener("error", (evt) => {
        const raw = (evt as MessageEvent).data;
        if (typeof raw === "string") {
          try {
            const parsed = JSON.parse(raw);
            if (parsed?.fatal) fatalStop = true;
            if (parsed?.message) handlers.onErrorMessage?.(String(parsed.message));
          } catch {
            // ignore generic EventSource error event
          }
        }
        cleanupTransport();
        if (fatalStop) {
          handlers.onStatusChange("error");
          return;
        }
        scheduleRetry(false); // retry primary WS upgrade on reconnect cycle
      });
    } catch {
      scheduleRetry(true);
    }
  };

  const connectWs = () => {
    if (closed || fatalStop || typeof WebSocket === "undefined") {
      connectSse();
      return;
    }
    cleanupTransport();
    handlers.onStatusChange("connecting");

    const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${wsProto}//${window.location.host}/ws/oanda?symbols=${encodeURIComponent(canonical)}`;

    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        if (closed) return;
        wsEverOpened = true;
        attempts = 0;
        pingTimer = setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping" }));
          }
        }, 20000);
      };
      ws.onmessage = (evt) => {
        if (closed) return;
        try {
          const msg = JSON.parse(String(evt.data));
          handlePayload(msg, "OANDA WS");
        } catch {
          // ignore
        }
      };
      ws.onclose = () => {
        if (closed) return;
        cleanupTransport();
        if (fatalStop) {
          handlers.onStatusChange("error");
          return;
        }
        // If edge server (e.g. Vercel serverless) doesn't accept WS upgrades, seamlessly fall back to SSE
        if (!wsEverOpened) {
          connectSse();
          return;
        }
        handlers.onStatusChange("disconnected");
        scheduleRetry(false);
      };
      ws.onerror = () => {
        // onclose handles fallback/reconnect cleanly
      };
    } catch {
      connectSse();
    }
  };

  connectWs();

  return () => {
    closed = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    cleanupTransport();
  };
}

/**
 * Connects a live market-data WebSocket stream:
 * - Crypto pairs stream directly from Binance Spot WebSocket when available.
 * - OANDA Forex/Metals stream securely from our backend WebSocket bridge (/ws/oanda)
 *   with automatic reconnect and SSE fallback (/api/oanda/stream) for serverless hosts.
 */
export function connectMarketStream(
  symbol: string,
  timeframe: SuperchartTimeframe,
  handlers: StreamHandlers,
): () => void {
  const canonical = normalizeCanonicalSymbol(symbol);
  const info = getSuperchartSymbolInfo(canonical);
  const preferred = handlers.preferredProvider ?? "auto";
  const binancePair = info.providers.binance?.toLowerCase();
  const wsTf = BINANCE_WS_TF[timeframe];

  if (preferred !== "oanda" && binancePair && wsTf) {
    return connectBinanceStream(binancePair, wsTf, handlers);
  }

  // DXY must NEVER be requested from OANDA
  if (canonical === "DXY" || canonical === "TVCDXY") {
    let closed = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    if (handlers.pollExternalQuote) {
      const runPoll = async () => {
        if (closed) return;
        try {
          const q = await handlers.pollExternalQuote?.();
          if (closed) return;
          if (q && Number.isFinite(q.last)) {
            handlers.onStatusChange("rest-polling");
            handlers.onTickUpdate?.({
              symbol: "DXY",
              bid: q.last,
              ask: q.last,
              mid: q.last,
              spread: 0,
              spreadPips: 0,
              timeMs: q.timeMs ?? Date.now(),
              tradeable: true,
              source: "DXY REST",
            });
          } else {
            handlers.onStatusChange("error");
            handlers.onErrorMessage?.(
              "DXY requires an authorized index API key (TWELVE_DATA_API_KEY or EODHD_API_KEY); DXY is not requested from OANDA.",
            );
          }
        } catch {
          if (!closed) handlers.onStatusChange("error");
        }
      };
      handlers.onStatusChange("connecting");
      void runPoll();
      timer = setInterval(runPoll, 30000);
    } else {
      handlers.onStatusChange("error");
      handlers.onErrorMessage?.(
        "DXY requires an authorized index provider (Twelve Data / EODHD / Polygon); DXY is not requested from OANDA.",
      );
    }
    return () => {
      closed = true;
      if (timer) clearInterval(timer);
    };
  }

  return connectOandaBackendStream(symbol, handlers);
}
