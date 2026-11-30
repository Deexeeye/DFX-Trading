import type { CandleBar } from "@/components/dfx/backtest-live/types";
import { getSuperchartSymbolInfo, type SuperchartTimeframe } from "@/components/dfx/superchart/types";

export interface StreamHandlers {
  onCandleUpdate: (bar: CandleBar) => void;
  onStatusChange: (status: "connected" | "connecting" | "disconnected" | "rest-polling") => void;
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
 * Connects a live market-data WebSocket stream when supported by a public or configured WS feed.
 * Uses exponential backoff reconnect and exposes clean cleanup on unmount or Replay Activation.
 */
export function connectMarketStream(
  symbol: string,
  timeframe: SuperchartTimeframe,
  handlers: StreamHandlers,
): () => void {
  const info = getSuperchartSymbolInfo(symbol);
  const binancePair = info.providers.binance?.toLowerCase();
  const wsTf = BINANCE_WS_TF[timeframe];

  if (!binancePair || !wsTf || typeof WebSocket === "undefined") {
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
        if (attempts < 5) {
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
