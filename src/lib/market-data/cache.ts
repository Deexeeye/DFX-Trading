import type { CandleBar, Timeframe } from "@/components/dfx/backtest-live/types";
import { getActiveRollingWindow } from "./rolling-retention";

const DB_NAME = "dfx_backtest_live_candles_v2";
const DB_VERSION = 1;
const STORE_NAME = "chunks";

export interface CachedCandleChunk {
  /** Key: `${symbol}::${timeframe}::${year}` */
  key: string;
  symbol: string;
  timeframe: Timeframe;
  year: number;
  candles: CandleBar[];
  source: string;
  updatedAt: number;
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("by_symbol_tf", ["symbol", "timeframe"], { unique: false });
          store.createIndex("by_year", "year", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCandlesToYearlyCache(
  symbol: string,
  timeframe: Timeframe,
  candles: CandleBar[],
  source: string,
): Promise<void> {
  if (candles.length === 0) return;
  const db = await openCacheDb();
  if (!db) return;

  // Group candles by UTC calendar year so yearly pruning is O(1) per year chunk
  const byYear = new Map<number, CandleBar[]>();
  for (const bar of candles) {
    const year = new Date(bar.time * 1000).getUTCFullYear();
    const list = byYear.get(year) ?? [];
    list.push(bar);
    byYear.set(year, list);
  }

  for (const [year, yearBars] of byYear.entries()) {
    const key = `${symbol}::${timeframe}::${year}`;
    const existing = await readChunk(db, key);
    const mergedMap = new Map<number, CandleBar>();
    // Never mix candles across different market-data providers
    if (existing && existing.source === source) {
      for (const c of existing.candles) mergedMap.set(c.time, c);
    }
    for (const c of yearBars) mergedMap.set(c.time, c);
    const merged = Array.from(mergedMap.values()).sort((a, b) => a.time - b.time);

    await writeChunk(db, {
      key,
      symbol,
      timeframe,
      year,
      candles: merged,
      source,
      updatedAt: Date.now(),
    });
  }
}

export async function loadCachedCandles(
  symbol: string,
  timeframe: Timeframe,
): Promise<{ candles: CandleBar[]; source: string | null; yearsLoaded: number[] }> {
  const db = await openCacheDb();
  if (!db) return { candles: [], source: null, yearsLoaded: [] };

  const chunks = await readChunksForSymbolTf(db, symbol, timeframe);
  if (chunks.length === 0) return { candles: [], source: null, yearsLoaded: [] };

  const map = new Map<number, CandleBar>();
  const yearsLoaded: number[] = [];
  let source: string | null = null;

  for (const chunk of chunks.sort((a, b) => a.year - b.year)) {
    yearsLoaded.push(chunk.year);
    source = chunk.source;
    for (const bar of chunk.candles) {
      map.set(bar.time, bar);
    }
  }

  const candles = Array.from(map.values()).sort((a, b) => a.time - b.time);
  return { candles, source, yearsLoaded };
}

/**
 * Automatic Yearly Data Maintenance (Section 4):
 * Removes cached year chunks older than `rollingWindow.startYear` (e.g., removes 2000 once 2027 begins)
 * while strictly protecting the active chart symbol/timeframe or an ongoing replay session.
 */
export async function runRollingYearlyCleanup(protectedSessions: {
  activeSymbol?: string;
  activeTimeframe?: Timeframe;
  replayActive?: boolean;
}): Promise<{ prunedChunks: number; windowStartYear: number; windowEndYear: number }> {
  const win = getActiveRollingWindow();
  const db = await openCacheDb();
  if (!db) return { prunedChunks: 0, windowStartYear: win.startYear, windowEndYear: win.endYear };

  // Never delete if a replay session is currently active across historical years
  if (protectedSessions.replayActive) {
    return { prunedChunks: 0, windowStartYear: win.startYear, windowEndYear: win.endYear };
  }

  const allKeys = await getAllChunksMeta(db);
  let prunedChunks = 0;

  for (const item of allKeys) {
    if (item.year < win.startYear) {
      const isActiveSeries =
        item.symbol === protectedSessions.activeSymbol &&
        item.timeframe === protectedSessions.activeTimeframe;
      if (!isActiveSeries) {
        await deleteChunk(db, item.key);
        prunedChunks++;
      }
    }
  }

  return { prunedChunks, windowStartYear: win.startYear, windowEndYear: win.endYear };
}

function readChunk(db: IDBDatabase, key: string): Promise<CachedCandleChunk | null> {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve((req.result as CachedCandleChunk) ?? null);
    req.onerror = () => resolve(null);
  });
}

function writeChunk(db: IDBDatabase, chunk: CachedCandleChunk): Promise<void> {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(chunk);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

function deleteChunk(db: IDBDatabase, key: string): Promise<void> {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

function readChunksForSymbolTf(db: IDBDatabase, symbol: string, timeframe: Timeframe): Promise<CachedCandleChunk[]> {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const idx = tx.objectStore(STORE_NAME).index("by_symbol_tf");
    const req = idx.getAll([symbol, timeframe]);
    req.onsuccess = () => resolve((req.result as CachedCandleChunk[]) ?? []);
    req.onerror = () => resolve([]);
  });
}

function getAllChunksMeta(db: IDBDatabase): Promise<CachedCandleChunk[]> {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as CachedCandleChunk[]) ?? []);
    req.onerror = () => resolve([]);
  });
}
