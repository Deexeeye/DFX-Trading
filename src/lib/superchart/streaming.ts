import * as signalR from "@microsoft/signalr";
import type { CandleBar, DataProviderId } from "@/components/dfx/backtest-live/types";
import {
  getSuperchartSymbolInfo,
  normalizeCanonicalSymbol,
  type SuperchartTimeframe,
} from "@/components/dfx/superchart/types";
import {
  aggregateCandlesToTimeframe,
  BINANCE_NATIVE_INTERVALS,
  getCandleBucketStart,
  selectOptimalSourceInterval,
  type SessionAlignmentMode,
} from "./timeframes";

export interface LiveQuoteTick {
  symbol: string;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  spreadPips: number;
  timeMs: number;
  tradeable: boolean;
  marketState?: "open" | "closed";
  stale?: boolean;
  quoteAgeSeconds?: number;
  dayDiffPercent?: number | null;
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
  "6h": "6h",
  "8h": "8h",
  "12h": "12h",
  "1D": "1d",
  "1W": "1w",
  "1M": "1M",
};

/**
 * Merges a live price tick into the existing ascending candle array without duplicates,
 * preserving OANDA 17:00 NY session boundaries and calendar boundaries (including 31-day months / DST).
 */
export function mergeLiveTickIntoCandles(
  prev: CandleBar[],
  tick: { mid: number; timeMs: number; source?: string },
  timeframe: SuperchartTimeframe,
  alignment: SessionAlignmentMode = "utc",
): CandleBar[] {
  const tickSec = Math.floor(tick.timeMs / 1000);
  if (!Number.isFinite(tickSec) || !Number.isFinite(tick.mid)) return prev;

  const price = tick.mid;
  const tracksTickVolume = Boolean(
    tick.source && (tick.source.startsWith("OANDA") || tick.source.startsWith("BiQuote")),
  );
  const bucketSec = getCandleBucketStart(tickSec, timeframe, alignment);

  if (prev.length === 0) {
    return [
      {
        time: bucketSec,
        open: price,
        high: price,
        low: price,
        close: price,
        ...(tracksTickVolume ? { volume: 1 } : {}),
      },
    ];
  }

  const last = prev[prev.length - 1]!;
  if (bucketSec < last.time) {
    // Out-of-order stale tick: ignore so chart timestamps remain monotonic
    return prev;
  }

  const hasVolume = last.volume !== undefined || tracksTickVolume;
  if (bucketSec === last.time) {
    const updatedLast: CandleBar = {
      ...last,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
      close: price,
      ...(hasVolume ? { volume: (last.volume ?? 0) + 1 } : {}),
    };
    return prev.slice(0, -1).concat(updatedLast);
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

function connectBiQuoteStream(
  biquoteSymbol: string,
  canonicalSymbol: string,
  pipSize: number,
  handlers: StreamHandlers,
): () => void {
  if (typeof window === "undefined") {
    handlers.onStatusChange("disconnected");
    return () => {};
  }

  let closed = false;
  let marketClosed = false;
  let lastTickReceivedMs = Date.now();
  let staleTimer: ReturnType<typeof setInterval> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let attempts = 0;

  const conn = new signalR.HubConnectionBuilder()
    .withUrl("https://biquote.io/hubs/tick")
    .withAutomaticReconnect([0, 1500, 4000, 8000, 15000])
    .configureLogging(signalR.LogLevel.Warning)
    .build();

  // Handler bodies must not return a value (SignalR treats non-void returns as ack responses)
  conn.on("ReceiveTick", (t: any) => {
    if (closed || !t) return;
    lastTickReceivedMs = Date.now();
    const bid = Number(t.bid);
    const ask = Number(t.ask);
    const midRaw = Number(t.mid);
    const mid =
      Number.isFinite(midRaw) && midRaw > 0
        ? midRaw
        : Number.isFinite(bid) && Number.isFinite(ask)
          ? (bid + ask) / 2
          : NaN;
    if (!Number.isFinite(mid)) return;

    const effBid = Number.isFinite(bid) && bid > 0 ? bid : mid;
    const effAsk = Number.isFinite(ask) && ask > 0 ? ask : mid;
    const spreadRaw = Number(t.spread);
    const spread = Number.isFinite(spreadRaw) && spreadRaw >= 0 ? spreadRaw : Math.max(0, effAsk - effBid);
    const spreadPips = pipSize > 0 ? spread / pipSize : spread;
    // Always parse ISO 8601 `timestamp` — never MetaTrader `time` string
    const parsedMs = Date.parse(String(t.timestamp || ""));
    const timeMs = Number.isFinite(parsedMs) ? parsedMs : Date.now();
    const dayDiff = Number(t.dayDiffPercent);
    const isStale = marketClosed || Date.now() - timeMs > 5 * 60 * 1000;

    handlers.onStatusChange("connected");
    handlers.onTickUpdate?.({
      symbol: canonicalSymbol,
      bid: effBid,
      ask: effAsk,
      mid,
      spread,
      spreadPips,
      timeMs,
      tradeable: !marketClosed,
      marketState: marketClosed ? "closed" : "open",
      stale: isStale,
      quoteAgeSeconds: Math.max(0, Math.round((Date.now() - timeMs) / 1000)),
      dayDiffPercent: Number.isFinite(dayDiff) ? dayDiff : null,
      source: "BiQuote SignalR",
    });
  });

  conn.on("ReceiveSubscriptionState", (states: any) => {
    if (closed || !Array.isArray(states)) return;
    const match = states.find(
      (s: any) => String(s?.symbol || "").toUpperCase() === biquoteSymbol.toUpperCase(),
    );
    if (!match) return;
    if (match.state === "unknown") {
      handlers.onStatusChange("error");
      handlers.onErrorMessage?.(`BiQuote reported '${biquoteSymbol}' as unknown.`);
      return;
    }
    marketClosed = match.state === "closed";
    handlers.onStatusChange("connected");
  });

  conn.onreconnecting(() => {
    if (!closed) handlers.onStatusChange("reconnecting");
  });

  conn.onreconnected(() => {
    if (closed) return;
    attempts = 0;
    lastTickReceivedMs = Date.now();
    handlers.onStatusChange("connected");
    void conn.invoke("Subscribe", [biquoteSymbol]).catch(() => {});
  });

  conn.onclose(() => {
    if (closed) return;
    handlers.onStatusChange("disconnected");
    if (attempts < 6) {
      const delayMs = Math.min(15000, 1500 * Math.pow(2, attempts));
      attempts++;
      retryTimer = setTimeout(() => {
        if (!closed) void start();
      }, delayMs);
    }
  });

  const start = async () => {
    if (closed) return;
    handlers.onStatusChange("connecting");
    try {
      await conn.start();
      if (closed) return;
      attempts = 0;
      lastTickReceivedMs = Date.now();
      handlers.onStatusChange("connected");
      await conn.invoke("Subscribe", [biquoteSymbol]);
    } catch (err) {
      if (closed) return;
      handlers.onStatusChange("error");
      handlers.onErrorMessage?.(
        err instanceof Error ? `BiQuote SignalR error: ${err.message}` : "Failed to connect to BiQuote SignalR stream.",
      );
      if (attempts < 6) {
        const delayMs = Math.min(15000, 1500 * Math.pow(2, attempts));
        attempts++;
        retryTimer = setTimeout(() => {
          if (!closed) void start();
        }, delayMs);
      }
    }
  };

  staleTimer = setInterval(() => {
    if (closed || marketClosed) return;
    if (conn.state === signalR.HubConnectionState.Connected && Date.now() - lastTickReceivedMs > 45000) {
      handlers.onStatusChange("reconnecting");
      void conn.invoke("GetLatestTick", biquoteSymbol).catch(() => {});
    }
  }, 10000);

  void start();

  return () => {
    closed = true;
    if (staleTimer) clearInterval(staleTimer);
    if (retryTimer) clearTimeout(retryTimer);
    if (conn.state === signalR.HubConnectionState.Connected) {
      void conn.invoke("Unsubscribe", [biquoteSymbol]).catch(() => {});
    }
    void conn.stop().catch(() => {});
  };
}

function connectBinanceAggregatedStream(
  binancePair: string,
  targetTf: SuperchartTimeframe,
  handlers: StreamHandlers,
): () => void {
  if (typeof WebSocket === "undefined") {
    handlers.onStatusChange("rest-polling");
    return () => {};
  }

  const resolved = selectOptimalSourceInterval(targetTf, BINANCE_NATIVE_INTERVALS);
  if (!resolved.supported) {
    handlers.onStatusChange("disconnected");
    return () => {};
  }

  const sourceWsTf = resolved.source.apiValue;
  const seedLimit = Math.min(500, Math.max(8, resolved.multiplier * 2 + 4));
  const subBarsByTime = new Map<number, CandleBar>();

  const seedActiveBucket = async () => {
    try {
      const url = `https://data-api.binance.vision/api/v3/klines?symbol=${encodeURIComponent(binancePair.toUpperCase())}&interval=${encodeURIComponent(sourceWsTf)}&limit=${seedLimit}`;
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) return;
      const rows = (await r.json()) as any[];
      for (const row of rows) {
        const t = Math.floor(Number(row[0]) / 1000);
        if (!Number.isFinite(t)) continue;
        subBarsByTime.set(t, {
          time: t,
          open: Number(row[1]),
          high: Number(row[2]),
          low: Number(row[3]),
          close: Number(row[4]),
          volume: Number(row[5]),
        });
      }
      const agg = aggregateCandlesToTimeframe(Array.from(subBarsByTime.values()), targetTf, "utc");
      if (agg.length > 0) {
        handlers.onCandleUpdate(agg[agg.length - 1]!);
      }
    } catch {
      // keep streaming from live sub-bars
    }
  };

  let closed = false;
  let ws: WebSocket | null = null;
  let attempts = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    if (closed) return;
    handlers.onStatusChange("connecting");
    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/${binancePair}@kline_${sourceWsTf}`);
      ws.onopen = () => {
        attempts = 0;
        handlers.onStatusChange("connected");
        void seedActiveBucket();
      };
      ws.onmessage = (evt) => {
        if (closed) return;
        try {
          const msg = JSON.parse(evt.data) as any;
          const k = msg?.k;
          if (!k) return;
          const subBar: CandleBar = {
            time: Math.floor(Number(k.t) / 1000),
            open: Number(k.o),
            high: Number(k.h),
            low: Number(k.l),
            close: Number(k.c),
            volume: Number(k.v),
          };
          subBarsByTime.set(subBar.time, subBar);
          if (subBarsByTime.size > seedLimit * 3) {
            const keys = Array.from(subBarsByTime.keys()).sort((a, b) => a - b);
            for (const oldKey of keys.slice(0, keys.length - seedLimit * 2)) {
              subBarsByTime.delete(oldKey);
            }
          }
          const targetBucket = getCandleBucketStart(subBar.time, targetTf, "utc");
          const bucketBars = Array.from(subBarsByTime.values()).filter(
            (b) => getCandleBucketStart(b.time, targetTf, "utc") === targetBucket,
          );
          const agg = aggregateCandlesToTimeframe(bucketBars, targetTf, "utc");
          if (agg.length > 0) {
            handlers.onCandleUpdate(agg[agg.length - 1]!);
          }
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

/**
 * Connects a live market-data WebSocket stream:
 * - Crypto pairs stream directly from Binance Spot WebSocket (native or exact sub-bar aggregation).
 * - DXY (and BiQuote-routed symbols) stream via BiQuote SignalR (/hubs/tick), never OANDA.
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

  if (preferred !== "oanda" && preferred !== "biquote" && binancePair) {
    if (wsTf) return connectBinanceStream(binancePair, wsTf, handlers);
    return connectBinanceAggregatedStream(binancePair, timeframe, handlers);
  }

  // DXY uses BiQuote SignalR live streaming (never OANDA)
  if (preferred === "biquote" || canonical === "DXY" || canonical === "TVCDXY" || (preferred === "auto" && Boolean(info.providers.biquote))) {
    const bqSym = info.providers.biquote || canonical;
    return connectBiQuoteStream(bqSym, canonical, info.pipSize, handlers);
  }

  return connectOandaBackendStream(symbol, handlers);
}
